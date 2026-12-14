import { recordAudit } from "../../access/audit/index.ts";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { DisarmPolicy } from "./disarm-policy.ts";
import { z } from "zod";
import type { Clock } from "../../../utilities/clock/index.ts";
import {
  upsertStatement,
  type QueryLayer,
  type SqlSession,
} from "../../../utilities/query-layer/index.ts";
import type { CoreSecrets } from "../../access/secrets/index.ts";
import type {
  ArmCommand,
  ControlCommand,
  ArmOutcome,
} from "../../../connector/clients/core-link/messages/index.ts";
type ErrorCode =
  | "HUMAN_DECLINED"
  | "ACTION_DISABLED"
  | "CONFIRMATION_INVALID"
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "HOME_OFFLINE";

const CONFIRM_MS = 120_000;
const EXECUTE_MS = 60_000;
const NOTICE_TIMEOUT_MS = 2_000;
const baseClaims = z.strictObject({
  id: z.uuid(),
  client: z.string(),
  owner: z.string(),
  home: z.string(),
  issued: z.int(),
  expires: z.int(),
});
const armClaims = baseClaims.extend({
  action: z.enum(["arm_away", "arm_home", "disarm"]),
  binding: z.string().optional(),
  source: z.enum(["disarmed", "home", "away"]),
  automatic: z.literal(true).optional(),
});
const lightClaims = baseClaims.extend({
  action: z.enum(["light_on", "light_off"]),
  device: z.string(),
  source_on: z.boolean(),
  auto_off_s: z.int().positive().optional(),
});
const claims = z.union([armClaims, lightClaims]);
function signPlan(claim: z.infer<typeof claims>, key: Buffer) {
  const body = Buffer.from(JSON.stringify(claim)).toString("base64url");
  return (
    body + "." + createHmac("sha256", key).update(body).digest("base64url")
  );
}
type Claims = z.infer<typeof claims>;
export interface ControlCaller {
  client: string;
  owner: string;
}
export class ControlRefusal extends Error {
  readonly code: ErrorCode;
  readonly retryAfter: number | undefined;
  readonly commandId: string | undefined;
  constructor(
    code: ErrorCode,
    message: string,
    retryAfter?: number,
    commandId?: string,
  ) {
    super(message);
    this.commandId = commandId;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}
const invalid = () =>
  new ControlRefusal(
    "CONFIRMATION_INVALID",
    "This confirmation is invalid or has expired.",
  );
export interface ControlSession {
  readonly keyId: string | undefined;
  supportsControl(action: ControlCommand["action"]): boolean;
  sendControl(
    command: ControlCommand,
    authorized: () => Promise<boolean>,
    current: () => boolean,
    signal: AbortSignal,
  ): Promise<ArmOutcome>;
}
type NoticeStatus = "accepted" | "failed" | "unconfirmed";
interface ArmNotice {
  kind: "control.arm_advance" | "control.arm_outcome";
  location_id: string;
  summary: string;
  data: {
    command_id: string;
    action: "arm_away" | "arm_home";
    outcome?: ArmOutcome;
    advance_notice?: NoticeStatus;
  };
}
export interface ControlOptions {
  disarm?: DisarmPolicy;
  notice?: (
    notice: ArmNotice,
    signal: AbortSignal,
    acknowledged: () => void,
  ) => Promise<NoticeStatus>;
  store: QueryLayer;
  secrets: CoreSecrets;
  clock: Clock;
  publicUrl: string;
  session: () => ControlSession | undefined;
  /** Only returns a known mode for a current, owned alarm that needs no contact bypass. */
  household: (
    home: string,
    signal: AbortSignal,
    disarming?: boolean,
  ) => Promise<
    | { mode: "disarmed" | "home" | "away"; zone: string; name: string }
    | undefined
  >;
  light?: (
    id: string,
    signal: AbortSignal,
  ) => Promise<
    { home: string; name: string; zone: string; on: boolean } | undefined
  >;
  allowance: (
    client: string,
  ) => { allowed: true } | { allowed: false; retryAfterS: number };
}
function identity(c: Claims) {
  return {
    client: c.client,
    subject: c.owner,
    reference: c.id,
    location: c.home,
  };
}
async function claimCommand(
  tx: SqlSession,
  claim: Claims,
  outcome: "unknown" | "not_done",
  at: number,
  signal: AbortSignal,
  connectorKey?: string,
) {
  const count = await tx.run(
    upsertStatement(tx.dialect, {
      table: "control_command",
      key: ["command_id"],
      onConflict: "ignore",
      values: {
        command_id: claim.id,
        connector_key_id: connectorKey ?? null,
        client_id: claim.client,
        owner_id: claim.owner,
        location_id: claim.home,
        action: claim.action,
        execution_mode:
          "automatic" in claim && claim.automatic ? "automatic" : "interactive",
        outcome,
        prepared_at: claim.issued,
        updated_at: at,
      },
    }),
    signal,
  );
  if (count) {
    const automatic = "automatic" in claim && claim.automatic;
    await recordAudit(
      tx,
      {
        ...identity(claim),
        kind: "control",
        ts: at,
        action: claim.action,
        result:
          outcome === "not_done"
            ? outcome
            : automatic
              ? "automatic"
              : "claimed",
      },
      signal,
    );
    if (!automatic && outcome !== "not_done")
      await recordAudit(
        tx,
        {
          ...identity(claim),
          kind: "confirmation",
          ts: at,
          action: claim.action,
          result: "confirmed",
        },
        signal,
      );
  }
  return count;
}
export class Control {
  private readonly options: ControlOptions;
  constructor(options: ControlOptions) {
    this.options = options;
  }
  get available() {
    const session = this.options.session();
    return (
      session !== undefined &&
      ((!!this.options.disarm && session.supportsControl("disarm")) ||
        session.supportsControl("arm_away") ||
        session.supportsControl("arm_home") ||
        session.supportsControl("light_on") ||
        session.supportsControl("light_off"))
    );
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
  async prepare(
    caller: ControlCaller,
    home: string,
    action: ArmCommand["action"],
    execution: "interactive" | "automatic",
    signal: AbortSignal,
    stillAuthorized?: (needsControl?: boolean) => Promise<boolean>,
    resume?: { token: string; action: "accept" | "decline" | "cancel" },
  ) {
    const key = await this.#key(signal);
    const prior = resume && this.#verify(caller, resume.token, key);
    const disarming = action === "disarm";
    const binding = disarming
      ? await this.options.disarm?.binding(caller.owner, home, signal)
      : undefined;
    if (
      disarming &&
      (execution !== "interactive" ||
        !binding ||
        !(await stillAuthorized?.(true)))
    )
      throw new ControlRefusal(
        "ACTION_DISABLED",
        "Disarm is disabled or temporarily locked.",
      );
    if (
      prior &&
      ("device" in prior ||
        (disarming
          ? prior.binding !== binding
          : prior.action !== "arm_home" || prior.source !== "away") ||
        prior.home !== home ||
        prior.action !== action ||
        (prior.automatic === true) !== (execution === "automatic"))
    )
      throw invalid();
    const household = await this.options.household(home, signal, disarming);
    if (!this.options.session()?.supportsControl(action) || !household)
      throw new ControlRefusal(
        "ACTION_DISABLED",
        "This alarm action is unavailable for this household.",
      );
    const { mode: source, zone } = household;
    const destination = disarming
      ? "disarmed"
      : action === "arm_away"
        ? "away"
        : "home";
    const ownerRequired =
      disarming || (action === "arm_home" && source === "away");
    if (prior && (!ownerRequired || prior.source !== source)) {
      await this.options.store.run(
        {
          sql: "DELETE FROM arm_owner_decision WHERE command_id=@id",
          params: { id: prior.id },
        },
        signal,
      );
      throw invalid();
    }
    const plan = {
      action,
      location_id: home,
      source_mode: source,
      summary: disarming
        ? "Disarm " + household.name + "."
        : ownerRequired
          ? "Change " + household.name + " from Away to Home."
          : "Arm " + household.name + " in " + destination + " mode.",
      consequence: disarming
        ? "This stops alarm protection. It may not cancel an existing monitoring response."
        : (ownerRequired ? "Home mode can leave some sensors unarmed. " : "") +
          "Ring applies its configured exit delay. Opening a protected contact after the delay can trigger the alarm. Monitoring status is unknown.",
      monitoring: "unknown",
      bypass: [],
    };
    if (source === destination)
      return { zone, data: { status: "no_change", plan } };
    const now = this.options.clock.now();
    const claim: Claims = prior ?? {
      ...caller,
      ...(binding && { binding }),
      ...(execution === "automatic" && { automatic: true as const }),
      source,
      home,
      action,
      id: randomUUID(),
      issued: now,
      expires: now + CONFIRM_MS,
    };
    // An MCP accept signals intent to open the URL. The independent
    // decision is consumed atomically with the command claim in #execute.
    let approved = false;
    if (prior) {
      const row = await this.options.store.get(
        {
          sql: "SELECT decision FROM arm_owner_decision WHERE command_id=@id AND owner_id=@owner AND client_id=@client AND location_id=@home AND expires_at>@now",
          params: {
            id: prior.id,
            owner: caller.owner,
            client: caller.client,
            home,
            now,
          },
        },
        signal,
      );
      if (!row) throw invalid();
      if (resume.action !== "accept" || row.decision === "declined") {
        await this.options.store.run(
          {
            sql: "DELETE FROM arm_owner_decision WHERE command_id=@id",
            params: { id: prior.id },
          },
          signal,
        );
        throw new ControlRefusal(
          "HUMAN_DECLINED",
          "The approval request was declined or cancelled.",
        );
      }
      approved =
        row.decision === (binding ? "approved:" + binding : "approved");
    }
    if (approved || (execution === "automatic" && !ownerRequired)) {
      if (!stillAuthorized)
        throw new ControlRefusal(
          "ACTION_DISABLED",
          "Arm authorization is unavailable.",
        );
      const result = await this.#execute(claim, stillAuthorized, signal);
      const { command_id, outcome } = result.data;
      return {
        zone,
        data: {
          status: "executed" as const,
          plan,
          command_id,
          outcome,
          ...("advance_notice" in result.data && {
            advance_notice: result.data.advance_notice,
            outcome_notice: result.data.outcome_notice,
          }),
        },
      };
    }
    if (ownerRequired && !prior)
      await this.options.store.transaction(async (tx) => {
        await tx.run(
          {
            sql: "DELETE FROM arm_owner_decision WHERE expires_at<=@now",
            params: { now },
          },
          signal,
        );
        await tx.run(
          {
            sql: "INSERT INTO arm_owner_decision(command_id,owner_id,client_id,location_id,source_mode,action,expires_at,decision) VALUES(@id,@owner,@client,@home,@source,@action,@expires,@decision)",
            params: {
              id: claim.id,
              owner: claim.owner,
              client: claim.client,
              home,
              source,
              action,
              expires: claim.expires,
              decision: binding ? "pending:" + binding : "pending",
            },
          },
          signal,
        );
      }, signal);
    return {
      zone,
      data: {
        status: "awaiting_confirmation",
        plan,
        token: resume?.token ?? signPlan(claim, key),
        ...(ownerRequired && {
          confirmation_url: new URL(
            "/admin/confirm/" + claim.id,
            this.options.publicUrl,
          ).href,
        }),
        expires_at: new Date(claim.expires).toISOString(),
      },
    };
  }
  async prepareLight(
    caller: ControlCaller,
    action: "light_on" | "light_off",
    device: string,
    home: string | undefined,
    duration: number | undefined,
    authorized: boolean,
    signal: AbortSignal,
  ) {
    if (!authorized || !this.options.session()?.supportsControl(action))
      throw new ControlRefusal(
        "ACTION_DISABLED",
        "Camera light control is unavailable.",
      );
    const light = await this.options.light?.(device, signal);
    if (!light || (home !== undefined && home !== light.home))
      throw new ControlRefusal(
        "ACTION_DISABLED",
        "Camera light control is unavailable.",
      );
    const issued = this.options.clock.now();
    const plan = {
      action,
      location_id: light.home,
      device: { device_id: device, name: light.name },
      summary:
        (action === "light_on" ? "Turn on " : "Turn off ") +
        light.name +
        "'s built-in light.",
      consequence:
        duration === undefined
          ? "The light stays in the selected state until changed."
          : "The home connector will turn it off after " +
            String(duration) +
            " seconds.",
      ...(duration !== undefined && { auto_off_s: duration }),
    };
    if (light.on === (action === "light_on"))
      return {
        zone: light.zone,
        data: {
          status: "no_change",
          plan: {
            ...plan,
            consequence:
              "The light is already in this state. Its existing timer, if any, continues.",
          },
        },
      };
    const claim = {
      ...caller,
      action,
      home: light.home,
      device,
      source_on: light.on,
      auto_off_s: duration,
      issued,
      expires: issued + CONFIRM_MS,
      id: randomUUID(),
    };
    return {
      zone: light.zone,
      data: {
        status: "awaiting_confirmation",
        plan,
        token: signPlan(claim, await this.#key(signal)),
        expires_at: new Date(claim.expires).toISOString(),
      },
    };
  }
  get armCapable() {
    return (
      this.options.session()?.supportsControl("arm_home") === true &&
      this.options.session()?.supportsControl("arm_away") === true
    );
  }
  get lightCapable() {
    return this.options.session()?.supportsControl("light_on") === true;
  }
  get disarmCapable() {
    return this.options.session()?.supportsControl("disarm") === true;
  }
  get disarm() {
    return this.options.disarm;
  }
  async ownerRequest(id: string, owner: string, signal: AbortSignal) {
    const row = await this.options.store.get(
      {
        sql: "SELECT client_id,expires_at,location_id,action,source_mode,decision FROM arm_owner_decision WHERE command_id=@id AND owner_id=@owner AND expires_at>@now",
        params: { id, owner, now: this.options.clock.now() },
      },
      signal,
    );
    if (typeof row?.location_id !== "string") return undefined;
    const disarm = row.action === "disarm";
    const binding = disarm
      ? await this.disarm?.binding(owner, row.location_id, signal)
      : undefined;
    if (
      disarm
        ? !binding || row.decision !== "pending:" + binding
        : row.action !== "arm_home" || row.decision !== "pending"
    )
      return undefined;
    const household = await this.options.household(
      row.location_id,
      signal,
      disarm,
    );
    if (
      !household ||
      household.mode !== row.source_mode ||
      !this.options.session()?.supportsControl(disarm ? "disarm" : "arm_home")
    ) {
      return undefined;
    }
    return {
      home: row.location_id,
      name: household.name,
      client: String(row.client_id),
      expiresAt: Number(row.expires_at),
      ...(disarm && { disarm: true as const, binding }),
    };
  }
  async decide(
    id: string,
    owner: string,
    approve: boolean,
    signal: AbortSignal,
    pin?: string,
  ) {
    const target = await this.ownerRequest(id, owner, signal);
    if (!target) {
      await this.options.store.run(
        {
          sql: "DELETE FROM arm_owner_decision WHERE command_id=@id AND owner_id=@owner AND (decision='pending' OR (action='disarm' AND decision LIKE 'pending:%'))",
          params: { id, owner },
        },
        signal,
      );
      return false;
    }
    if (target.disarm && approve)
      return (
        this.disarm?.approve(id, owner, target.home, pin ?? "", signal) ?? false
      );
    return this.options.store.transaction(async (tx) => {
      const changed = await tx.run(
        {
          sql: "UPDATE arm_owner_decision SET decision=@decision WHERE command_id=@id AND owner_id=@owner AND decision=@pending AND expires_at>@now",
          params: {
            id,
            owner,
            now: this.options.clock.now(),
            pending: target.disarm
              ? "pending:" + (target.binding ?? "")
              : "pending",
            decision: approve ? "approved" : "declined",
          },
        },
        signal,
      );
      if (changed !== 1) return false;
      await recordAudit(
        tx,
        {
          kind: "confirmation",
          reference: id,
          subject: owner,
          client: target.client,
          location: target.home,
          action: target.disarm ? "disarm" : "arm_home",
          result: approve ? "owner_approved" : "owner_declined",
          ts: this.options.clock.now(),
        },
        signal,
      );
      return true;
    }, signal);
  }
  #verify(caller: ControlCaller, token: string, key: Buffer) {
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
    stillAuthorized: (needsControl?: boolean) => Promise<boolean>,
    signal: AbortSignal,
  ) {
    const c = this.#verify(caller, token, await this.#key(signal));
    if (c.action === "disarm") throw invalid();
    return this.#execute(c, stillAuthorized, signal);
  }

  async #notify(notice: ArmNotice): Promise<NoticeStatus> {
    const notify = this.options.notice;
    if (!notify) return "failed";
    const controller = new AbortController();
    const receipt = { acknowledged: false };
    const timeout = Promise.withResolvers<NoticeStatus>();
    const cancel = this.options.clock.schedule(NOTICE_TIMEOUT_MS, () => {
      timeout.resolve(receipt.acknowledged ? "accepted" : "unconfirmed");
      controller.abort();
    });
    try {
      return await Promise.race([
        notify(notice, controller.signal, () => {
          receipt.acknowledged = true;
        }),
        timeout.promise,
      ]);
    } catch {
      return receipt.acknowledged ? "accepted" : "failed";
    } finally {
      cancel();
    }
  }

  async #execute(
    c: Claims,
    stillAuthorized: (needsControl?: boolean) => Promise<boolean>,
    signal: AbortSignal,
  ) {
    const session = this.options.session();
    if (!session?.keyId || !session.supportsControl(c.action))
      throw new ControlRefusal(
        "ACTION_DISABLED",
        "The home cannot execute this action.",
      );
    const isLight = "device" in c;
    const light = isLight
      ? await this.options.light?.(c.device, signal)
      : undefined;
    const household = isLight
      ? undefined
      : await this.options.household(c.home, signal, c.action === "disarm");
    const disarming = c.action === "disarm";
    const armAction =
      c.action === "arm_away" || c.action === "arm_home" ? c.action : undefined;
    const automatic =
      !isLight && armAction !== undefined && c.automatic === true;
    if (automatic && !this.options.notice)
      throw new ControlRefusal(
        "ACTION_DISABLED",
        "Automatic arming is unavailable.",
      );
    const zone = isLight ? light?.zone : household?.zone;
    if (
      !zone ||
      (isLight
        ? light?.home !== c.home || light.on !== c.source_on
        : household?.mode !== c.source)
    ) {
      await this.options.store.transaction(async (tx) => {
        await claimCommand(tx, c, "not_done", this.options.clock.now(), signal);
        await tx.run(
          {
            sql: "DELETE FROM arm_owner_decision WHERE command_id=@id",
            params: { id: c.id },
          },
          signal,
        );
      }, signal);
      throw invalid();
    }
    if (!(await stillAuthorized(isLight || disarming)))
      throw new ControlRefusal(
        "ACTION_DISABLED",
        "The connection is no longer authorized.",
      );
    const { store, clock } = this.options;
    const started = clock.now();
    await store.transaction(async (tx) => {
      if (
        disarming &&
        (!c.binding ||
          c.binding !==
            (await this.disarm?.binding(c.owner, c.home, signal, tx)))
      )
        throw invalid();
      if (disarming || (c.action === "arm_home" && c.source === "away")) {
        const consumed = await tx.run(
          {
            sql: "DELETE FROM arm_owner_decision WHERE command_id=@id AND owner_id=@owner AND client_id=@client AND location_id=@home AND source_mode=@source AND action=@action AND expires_at=@expires AND expires_at>@now AND decision=@approved",
            params: {
              id: c.id,
              owner: c.owner,
              client: c.client,
              home: c.home,
              source: c.source,
              action: c.action,
              expires: c.expires,
              approved: disarming
                ? "approved:" + (c.binding ?? "")
                : "approved",
              now: clock.now(),
            },
          },
          signal,
        );
        if (consumed !== 1) throw invalid();
      }
      const claimed = await claimCommand(
        tx,
        c,
        "unknown",
        started,
        signal,
        session.keyId,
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

    const targetName = c.action === "arm_home" ? "Home" : "Away";
    const label =
      "Automatic Arm " +
      targetName +
      " for " +
      (household?.name ?? "").slice(0, 200);
    const advanceAt = clock.now();
    const advance = automatic
      ? await this.#notify({
          kind: "control.arm_advance",
          location_id: c.home,
          summary: label + " requested.",
          data: { command_id: c.id, action: armAction },
        })
      : undefined;
    if (advance)
      await store.transaction(async (tx) => {
        const writeSignal = AbortSignal.timeout(10000);
        const update = {
          sql: "UPDATE control_command SET advance_notice=@notice,advance_notice_at=@at WHERE command_id=@id",
          params: { notice: advance, id: c.id, at: advanceAt },
        };
        await tx.run(update, writeSignal);
        await recordAudit(
          tx,
          {
            ...identity(c),
            kind: "notice",
            ts: update.params.at,
            action: "advance_notice",
            result: update.params.notice,
          },
          writeSignal,
        );
      }, AbortSignal.timeout(10000));
    const deadline = started + EXECUTE_MS;
    const controller = new AbortController();
    const timeout = Promise.withResolvers<"unknown">();
    const cancel = clock.schedule(Math.max(0, deadline - clock.now()), () => {
      timeout.resolve("unknown");
      controller.abort();
    });
    let outcome: ArmOutcome = "unknown";
    const target = {
      command_id: c.id,
      location_id: c.home,
      deadline_at: new Date(Math.min(deadline, c.expires)).toISOString(),
    };
    const autoOffAt =
      isLight && c.auto_off_s !== undefined
        ? new Date(started + c.auto_off_s * 1000).toISOString()
        : undefined;
    const command: ControlCommand = isLight
      ? {
          ...target,
          action: c.action,
          device_id: c.device,
          source_on: c.source_on,
          ...(autoOffAt && { auto_off_at: autoOffAt }),
        }
      : { ...target, action: c.action, source_mode: c.source, bypass: [] };
    try {
      outcome = await Promise.race([
        timeout.promise,
        session.sendControl(
          command,
          async () => {
            if (
              disarming &&
              c.binding !==
                (await this.disarm?.binding(c.owner, c.home, signal))
            )
              return false;
            if (automatic || disarming) {
              const latest = await this.options.household(
                c.home,
                signal,
                c.action === "disarm",
              );
              if (latest?.mode !== c.source) return false;
            }
            return stillAuthorized(isLight || disarming);
          },
          () =>
            this.options.session() === session &&
            clock.now() < Math.min(deadline, c.expires),
          AbortSignal.any([signal, controller.signal]),
        ),
      ]);
    } catch (error) {
      if (!automatic) throw error;
      outcome = "unknown";
    } finally {
      cancel();
      await store.transaction(async (tx) => {
        const writeSignal = AbortSignal.timeout(10000);
        const update = {
          sql: "UPDATE control_command SET outcome=@outcome,updated_at=@at WHERE command_id=@id",
          params: { id: c.id, outcome, at: clock.now() },
        };
        await tx.run(update, writeSignal);
        await recordAudit(
          tx,
          {
            ...identity(c),
            kind: "control",
            ts: update.params.at,
            action: "outcome",
            result: update.params.outcome,
          },
          writeSignal,
        );
      }, AbortSignal.timeout(10000));
    }
    if (automatic && advance) {
      const outcomeAt = clock.now();
      const after = await this.#notify({
        kind: "control.arm_outcome",
        location_id: c.home,
        summary:
          label + " returned " + outcome + ". Advance notice: " + advance + ".",
        data: {
          command_id: c.id,
          action: armAction,
          outcome,
          advance_notice: advance,
        },
      });
      await store.transaction(async (tx) => {
        const writeSignal = AbortSignal.timeout(10000);
        const update = {
          sql: "UPDATE control_command SET outcome_notice=@notice,outcome_notice_at=@at WHERE command_id=@id",
          params: { notice: after, id: c.id, at: outcomeAt },
        };
        await tx.run(update, writeSignal);
        await recordAudit(
          tx,
          {
            ...identity(c),
            kind: "notice",
            ts: update.params.at,
            action: "outcome_notice",
            result: update.params.notice,
          },
          writeSignal,
        );
      }, AbortSignal.timeout(10000));
      return {
        zone,
        data: {
          command_id: c.id,
          action: armAction,
          outcome,
          advance_notice: advance,
          outcome_notice: after,
        },
      };
    }
    if (controller.signal.aborted)
      throw new ControlRefusal(
        "TIMEOUT",
        "The home did not confirm the outcome within 60 seconds. Check the current state before taking another action.",
        undefined,
        c.id,
      );
    if (outcome === "unknown" && this.options.session() !== session)
      throw new ControlRefusal(
        "HOME_OFFLINE",
        "The home disconnected before confirming the command. Check the current state before taking another action.",
        undefined,
        c.id,
      );
    return {
      zone,
      data: {
        command_id: c.id,
        action: c.action,
        outcome,
        ...(outcome === "done" && autoOffAt && { auto_off_at: autoOffAt }),
      },
    };
  }
}
