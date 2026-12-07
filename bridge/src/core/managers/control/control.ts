import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Clock } from "../../../utilities/clock/index.ts";
import {
  upsertStatement,
  type QueryLayer,
} from "../../../utilities/query-layer/index.ts";
import type { CoreSecrets } from "../../access/secrets/index.ts";
import type {
  ArmCommand,
  ArmOutcome,
} from "../../../connector/clients/core-link/messages/index.ts";
type ErrorCode = "ACTION_DISABLED" | "CONFIRMATION_INVALID" | "RATE_LIMITED";

const CONFIRM_MS = 120_000;
const EXECUTE_MS = 60_000;
const claims = z.strictObject({
  id: z.uuid(),
  client: z.string(),
  owner: z.string(),
  home: z.string(),
  action: z.literal("arm_away"),
  source: z.enum(["disarmed", "home"]),
  issued: z.int(),
  expires: z.int(),
});
type Claims = z.infer<typeof claims>;
export interface ControlCaller {
  client: string;
  owner: string;
}
export class ControlRefusal extends Error {
  readonly code: ErrorCode;
  readonly retryAfter: number | undefined;
  constructor(code: ErrorCode, message: string, retryAfter?: number) {
    super(message);
    this.code = code;
    this.retryAfter = retryAfter;
  }
}
const invalid = () =>
  new ControlRefusal(
    "CONFIRMATION_INVALID",
    "This confirmation is invalid or has expired.",
  );
export interface ArmSession {
  readonly armCapable: boolean;
  sendArm(
    command: ArmCommand,
    current: () => boolean,
    signal: AbortSignal,
  ): Promise<ArmOutcome>;
}
export interface ControlOptions {
  store: QueryLayer;
  secrets: CoreSecrets;
  clock: Clock;
  session: () => ArmSession | undefined;
  /** Only returns a known mode for a current, owned alarm that needs no contact bypass. */
  household: (
    home: string,
    signal: AbortSignal,
  ) => Promise<
    { mode: "disarmed" | "home" | "away"; zone: string } | undefined
  >;
  allowance: (
    client: string,
  ) => { allowed: true } | { allowed: false; retryAfterS: number };
}
export class Control {
  private readonly options: ControlOptions;
  constructor(options: ControlOptions) {
    this.options = options;
  }
  get available() {
    return this.options.session()?.armCapable === true;
  }
  async #key(signal: AbortSignal) {
    const result = await this.options.secrets.read("plan-token-key", signal);
    const value =
      result.kind === "found"
        ? Buffer.from(result.value.reveal(), "base64")
        : undefined;
    if (value?.length !== 32)
      throw new ControlRefusal(
        "ACTION_DISABLED",
        "Arm control is not configured.",
      );
    return value;
  }
  async prepare(caller: ControlCaller, home: string, signal: AbortSignal) {
    const key = await this.#key(signal);
    const household = await this.options.household(home, signal);
    if (!this.available || !household)
      throw new ControlRefusal(
        "ACTION_DISABLED",
        "Arm Away is unavailable for this household.",
      );
    const { mode: source, zone } = household;
    const plan = {
      action: "arm_away",
      location_id: home,
      source_mode: source,
      summary: "Arm this household in Away mode.",
      consequence:
        "Ring applies its configured exit delay. Opening a protected contact after the delay can trigger the alarm. Monitoring status is unknown.",
      monitoring: "unknown",
      bypass: [],
    };
    if (source === "away") return { zone, data: { status: "no_change", plan } };
    const now = this.options.clock.now();
    const claim: Claims = {
      ...caller,
      source,
      home,
      action: "arm_away",
      id: randomUUID(),
      issued: now,
      expires: now + CONFIRM_MS,
    };
    const body = Buffer.from(JSON.stringify(claim)).toString("base64url");
    const mac = createHmac("sha256", key).update(body).digest("base64url");
    return {
      zone,
      data: {
        status: "awaiting_confirmation",
        plan,
        token: body + "." + mac,
        expires_at: new Date(claim.expires).toISOString(),
      },
    };
  }
  async #verify(caller: ControlCaller, token: string, signal: AbortSignal) {
    const key = await this.#key(signal);
    const [body, mac, extra] = token.split(".");
    if (
      !body ||
      !mac ||
      !/^[A-Za-z0-9_-]{43}$/.test(mac) ||
      extra !== undefined
    )
      throw invalid();
    const actual = Buffer.from(mac, "base64url");
    const expected = createHmac("sha256", key).update(body).digest();
    if (
      mac !== actual.toString("base64url") ||
      actual.length !== expected.length ||
      !timingSafeEqual(actual, expected)
    )
      throw invalid();
    const claim = claims.parse(
      JSON.parse(Buffer.from(body, "base64url").toString("utf8")),
    );
    if (
      claim.owner !== caller.owner ||
      claim.client !== caller.client ||
      this.options.clock.now() >= claim.expires
    )
      throw invalid();
    return claim;
  }
  async confirm(
    caller: ControlCaller,
    token: string,
    stillAuthorized: () => Promise<boolean>,
    signal: AbortSignal,
  ) {
    const c = await this.#verify(caller, token, signal);
    const session = this.options.session();
    if (!session?.armCapable)
      throw new ControlRefusal(
        "ACTION_DISABLED",
        "The home cannot execute Arm Away.",
      );
    const household = await this.options.household(c.home, signal);
    if (household?.mode !== c.source) throw invalid();
    if (!(await stillAuthorized()))
      throw new ControlRefusal(
        "ACTION_DISABLED",
        "The connection is no longer authorized.",
      );
    const { store, clock } = this.options;
    const started = clock.now();
    await store.transaction(async (tx) => {
      const claimed = await tx.run(
        upsertStatement(tx.dialect, {
          table: "control_command",
          key: ["command_id"],
          onConflict: "ignore",
          values: {
            command_id: c.id,
            client_id: c.client,
            owner_id: c.owner,
            location_id: c.home,
            action: c.action,
            outcome: "unknown",
            prepared_at: c.issued,
            updated_at: started,
          },
        }),
        signal,
      );
      if (!claimed || clock.now() >= c.expires) throw invalid();
      const slot = this.options.allowance(c.client);
      if (!slot.allowed)
        throw new ControlRefusal(
          "RATE_LIMITED",
          "The hourly control limit has been reached.",
          slot.retryAfterS,
        );
    }, signal);
    const deadline = started + EXECUTE_MS;
    const controller = new AbortController();
    const cancel = clock.schedule(Math.max(0, deadline - clock.now()), () => {
      controller.abort();
    });
    let outcome: ArmOutcome = "unknown";
    try {
      outcome = await session.sendArm(
        {
          command_id: c.id,
          action: c.action,
          location_id: c.home,
          source_mode: c.source,
          bypass: [],
          deadline_at: new Date(Math.min(deadline, c.expires)).toISOString(),
        },
        () => this.options.session() === session && clock.now() < c.expires,
        AbortSignal.any([signal, controller.signal]),
      );
    } finally {
      cancel();
      await store.run(
        {
          sql: "UPDATE control_command SET outcome=@outcome,updated_at=@at WHERE command_id=@id",
          params: { id: c.id, outcome, at: clock.now() },
        },
        AbortSignal.timeout(10000),
      );
    }
    return {
      zone: household.zone,
      data: { command_id: c.id, action: c.action, outcome },
    };
  }
}
