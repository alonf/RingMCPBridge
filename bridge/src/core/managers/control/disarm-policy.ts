import { recordAudit } from "../../access/audit/index.ts";
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Clock } from "../../../utilities/clock/index.ts";
import { Secret } from "../../../utilities/security/index.ts";
import {
  upsertStatement,
  type QueryLayer,
  type SqlSession,
} from "../../../utilities/query-layer/index.ts";
import type { CoreSecrets } from "../../access/secrets/index.ts";

const COST = 131072;
const WIDTH = 8;
const PARALLELISM = 1;
const MAX_TRIES = 5;
const LOCK_MS = 15 * 60_000;
const stateKey = "control.disarm";
const noticePrefix = "control.disarm.lockout.";
type Lockout = Readonly<{ id: string; home: string; at: number }>;
const verifier = z.strictObject({
  algorithm: z.literal("scrypt"),
  cost: z.literal(COST),
  width: z.literal(WIDTH),
  parallelism: z.literal(PARALLELISM),
  revision: z.uuid(),
  salt: z.base64().length(24),
  digest: z.base64().length(44),
});
const stateSchema = z.strictObject({
  owner: z.string().min(1),
  ready: z.boolean(),
  revision: z.uuid(),
  generation: z.uuid(),
  enabled: z.array(z.string().min(1).max(400)),
  failed: z.int().min(0).max(MAX_TRIES),
  lockedUntil: z.int().nonnegative(),
});
type State = z.infer<typeof stateSchema>;
function derive(pin: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      pin,
      salt,
      32,
      { N: COST, r: WIDTH, p: PARALLELISM, maxmem: 160 * 1024 * 1024 },
      (error, key) => {
        if (error) reject(error);
        else resolve(key);
      },
    );
  });
}
async function read(db: SqlSession, signal: AbortSignal, lock = false) {
  const hint = lock && db.dialect === "tsql" ? " WITH (UPDLOCK,HOLDLOCK)" : "";
  const row = await db.get(
    {
      sql: "SELECT value FROM setting" + hint + " WHERE name=@name",
      params: { name: stateKey },
    },
    signal,
  );
  return row ? stateSchema.parse(JSON.parse(String(row.value))) : undefined;
}
async function write(
  tx: SqlSession,
  state: State,
  now: number,
  signal: AbortSignal,
) {
  await tx.run(
    upsertStatement(tx.dialect, {
      table: "setting",
      key: ["name"],
      values: {
        name: stateKey,
        value: JSON.stringify(stateSchema.parse(state)),
        updated_at: now,
      },
      onConflict: "update",
    }),
    signal,
  );
}

/** Only the hybrid core constructs this policy. The verifier lives in Secrets.
 * Neither re-enabling a household nor restarting can revive a pending decision. */
export class DisarmPolicy {
  readonly #boot = randomUUID();
  #busy = false;
  readonly #store: QueryLayer;
  readonly #secrets: CoreSecrets;
  readonly #clock: Clock;
  readonly #locked: (notice: Lockout, signal: AbortSignal) => Promise<void>;
  readonly #reportFailure: (error: unknown) => void;
  constructor(
    store: QueryLayer,
    secrets: CoreSecrets,
    clock: Clock,
    locked: (notice: Lockout, signal: AbortSignal) => Promise<void>,
    reportFailure: (error: unknown) => void,
  ) {
    this.#store = store;
    this.#secrets = secrets;
    this.#clock = clock;
    this.#locked = locked;
    this.#reportFailure = reportFailure;
  }
  async status(owner: string, signal: AbortSignal) {
    const state = await read(this.#store, signal);
    return state?.owner === owner
      ? {
          configured: state.ready,
          enabled: state.enabled,
          lockedUntil: state.lockedUntil,
        }
      : { configured: false, enabled: [], lockedUntil: 0 };
  }
  async setPin(owner: string, pin: string, signal: AbortSignal) {
    if (this.#busy || !/^\d{6,8}$/.test(pin)) return false;
    this.#busy = true;
    try {
      const salt = randomBytes(16);
      const hash = await derive(pin, salt);
      const revision = randomUUID();
      const value = new Secret(
        JSON.stringify({
          algorithm: "scrypt",
          cost: COST,
          width: WIDTH,
          parallelism: PARALLELISM,
          revision,
          salt: salt.toString("base64"),
          digest: hash.toString("base64"),
        }),
      );
      hash.fill(0);
      // Invalidate all approvals before replacing the vault secret. A failed write
      // leaves Disarm disabled until setup is retried, never using a previous hash.
      await this.#store.transaction(async (tx) => {
        const previous = await read(tx, signal, true);
        if (previous && previous.owner !== owner)
          throw new Error("Owner mismatch");
        await write(
          tx,
          {
            owner,
            revision,
            ready: false,
            generation: randomUUID(),
            enabled: [],
            failed: previous?.failed ?? 0,
            lockedUntil: previous?.lockedUntil ?? 0,
          },
          this.#clock.now(),
          signal,
        );
      }, signal);
      await this.#secrets.write("pin-hash", value, signal);
      return await this.#store.transaction(async (tx) => {
        const current = await read(tx, signal, true);
        if (current?.revision !== revision) return false;
        await recordAudit(
          tx,
          {
            kind: "configuration",
            ts: this.#clock.now(),
            action: "pin_changed",
            subject: owner,
          },
          signal,
        );
        await write(tx, { ...current, ready: true }, this.#clock.now(), signal);
        return true;
      }, signal);
    } finally {
      this.#busy = false;
    }
  }
  async #verifier(signal: AbortSignal) {
    const saved = await this.#secrets.read("pin-hash", signal);
    return saved.kind === "found"
      ? verifier.parse(JSON.parse(saved.value.reveal()))
      : undefined;
  }
  async setEnabled(
    owner: string,
    home: string,
    enabled: boolean,
    signal: AbortSignal,
  ) {
    const saved = enabled ? await this.#verifier(signal) : undefined;
    return this.#store.transaction(async (tx) => {
      const state = await read(tx, signal, true);
      if (
        owner !== state?.owner ||
        (enabled && (!state.ready || saved?.revision !== state.revision))
      )
        return false;
      state.enabled = state.enabled.filter((id) => id !== home);
      if (enabled) state.enabled.push(home);
      await recordAudit(
        tx,
        {
          kind: "configuration",
          ts: this.#clock.now(),
          action: enabled ? "enable_disarm" : "disable_disarm",
          subject: owner,
          location: home,
        },
        signal,
      );
      state.generation = randomUUID();
      await write(tx, state, this.#clock.now(), signal);
      return true;
    }, signal);
  }
  #binding(state: State | undefined, owner: string, home: string) {
    return state?.owner === owner &&
      state.ready &&
      state.enabled.includes(home) &&
      state.lockedUntil <= this.#clock.now()
      ? this.#boot + "." + state.generation
      : undefined;
  }
  async binding(
    owner: string,
    home: string,
    signal: AbortSignal,
    tx?: SqlSession,
  ) {
    return this.#binding(
      await read(tx ?? this.#store, signal, !!tx),
      owner,
      home,
    );
  }
  /** Only the serving core retries. A lost acknowledgement reuses the event ID. */
  async retryLockouts(signal: AbortSignal) {
    const rows = await this.#store.all(
      {
        sql: "SELECT name,value,updated_at FROM setting WHERE name LIKE @pattern ORDER BY updated_at",
        params: { pattern: noticePrefix + "%" },
      },
      signal,
    );
    for (const row of rows) {
      signal.throwIfAborted();
      await this.#deliverLockout(
        {
          id: String(row.name).slice(noticePrefix.length),
          home: String(row.value),
          at: Number(row.updated_at),
        },
        signal,
      ).catch(this.#reportFailure);
    }
  }
  async #deliverLockout(notice: Lockout, signal: AbortSignal) {
    await this.#locked(notice, signal);
    await this.#store.run(
      {
        sql: "DELETE FROM setting WHERE name=@name",
        params: { name: noticePrefix + notice.id },
      },
      signal,
    );
  }
  async approve(
    id: string,
    owner: string,
    home: string,
    pin: string,
    signal: AbortSignal,
  ) {
    if (!pin || pin.length > 64) return "invalid_pin" as const;
    if (this.#busy) return "busy" as const;
    this.#busy = true;
    try {
      const saved = await this.#verifier(signal);
      if (!saved) return false;
      const actual = await derive(pin, Buffer.from(saved.salt, "base64"));
      const correct = timingSafeEqual(
        actual,
        Buffer.from(saved.digest, "base64"),
      );
      actual.fill(0);
      // Finish counting a submitted attempt even if the browser goes away.
      const finish = AbortSignal.timeout(15000);
      const result = await this.#store.transaction(async (tx) => {
        const state = await read(tx, finish, true);
        const binding = this.#binding(state, owner, home);
        if (!state || !binding || saved.revision !== state.revision)
          return false;
        const now = this.#clock.now();
        const updated = await tx.run(
          {
            sql: "UPDATE arm_owner_decision SET decision=@next WHERE command_id=@id AND action='disarm' AND owner_id=@owner AND location_id=@home AND decision=@pending AND expires_at>@now",
            params: {
              id,
              owner,
              home,
              now,
              next: (correct ? "approved:" : "pending:") + binding,
              pending: "pending:" + binding,
            },
          },
          finish,
        );
        if (updated !== 1) return false;
        state.failed = correct ? 0 : (state.lockedUntil ? 0 : state.failed) + 1;
        state.lockedUntil = 0;
        const notice =
          state.failed === MAX_TRIES
            ? { id: randomUUID(), home, at: now }
            : undefined;
        if (notice) {
          state.lockedUntil = now + LOCK_MS;
          state.generation = randomUUID();
          // Keep the alert independent of later PIN changes, restarts and lease loss.
          await tx.run(
            {
              sql: "INSERT INTO setting (name,value,updated_at) VALUES (@name,@home,@now)",
              params: { name: noticePrefix + notice.id, home, now },
            },
            finish,
          );
        }
        await recordAudit(
          tx,
          {
            kind: "security",
            ts: now,
            action: "disarm_pin",
            result: correct
              ? "approved"
              : state.lockedUntil
                ? "locked"
                : "rejected",
            location: home,
            subject: owner,
            reference: id,
          },
          finish,
        );
        await write(tx, state, now, finish);
        return correct ? true : { remaining: MAX_TRIES - state.failed, notice };
      }, finish);
      if (typeof result !== "object") return result;
      if (result.notice)
        await this.#deliverLockout(
          result.notice,
          AbortSignal.timeout(15000),
        ).catch(this.#reportFailure);
      return { remaining: result.remaining };
    } finally {
      this.#busy = false;
    }
  }
}
