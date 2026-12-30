// The Outbox Store (CP-08a, T014): the home's durable queue of messages for the core, in the
// connector's own SQLite file (DS3). A message is written before it is sent, sent at least once,
// resent after 10 s without an ack, sent again oldest first after a reconnect, and cleared only on
// its ack (AC B10, OR5, FR-042, PT-30). It also keeps the home's `state_version` counter, so
// versions keep increasing across a restart.
//
// Events (T043; FR-042, SC-002) are held the same way, until the core's ack for their event id,
// with two differences: at most `EVENT_WINDOW` are sent and unacked at one time, and an unacked
// event is sent again after 10 s, then after waits that double up to 5 minutes, with jitter.
//
// Bodies hold Ring names: untrusted text that is stored as written, and never logged or quoted in
// an error (FR-033, FR-034).
import {
  camerasWithOtherRules,
  eventRulesSetting,
  type EventRule,
} from "../../../utilities/config/index.ts";
import { randomUUID } from "node:crypto";
import type { Clock } from "../../../utilities/clock/index.ts";
import {
  openSqliteQueryLayer,
  QueryLayerError,
  runMigrations,
} from "../../../utilities/query-layer/index.ts";
import type {
  QueryLayer,
  SqlParams,
  SqlRow,
  SqlSession,
  SqlStatement,
} from "../../../utilities/query-layer/index.ts";
import {
  currentBatch,
  insertEvent,
  insertReport,
  isWaiting,
  openBatch,
  type BatchReport,
  type OutboxBody,
} from "./event-rows.ts";
import { OUTBOX_MIGRATIONS } from "./outbox-migrations.ts";
import { OutboxStoreError } from "./outbox-store-error.ts";
import { notePairings } from "./pairings-in-force.ts";
import type { NamedPairing } from "./pairings-in-force.ts";
import { RecordingJournal } from "./recording-journal.ts";

export type { BatchReport, OutboxBody } from "./event-rows.ts";

/** The outbox's file in the home's data folder. */
export const OUTBOX_FILE_NAME = "outbox.db";

/** How long a sent message waits for its ack before it is sent again (connector-link.md). */
export const RESEND_AFTER_MS = 10_000;

/** The most events sent and not yet acked at one time: the send window (T043) [P]. */
export const EVENT_WINDOW = 50;
/** How many of them may be recovery events, so that a live press always finds room (K14) [P]. */
export const RECOVERY_WINDOW = 40;
/** After this the core stores an event as late, so it is no longer live (PT-25). */
const LIVE_FOR_MS = 120_000;
/** An event's first wait for its ack before it is sent again. */
export const EVENT_RESEND_FIRST_MS = 10_000;
/** The longest an event waits between two sends: the wait doubles up to this. */
export const EVENT_RESEND_MAX_MS = 300_000;
/** How far the jitter moves a wait, as a share of it, either way [P]. */
export const EVENT_RESEND_JITTER = 0.2;

/** The state messages that go through the outbox; `takeDue` hands these out. */
export type OutboxKind =
  "inventory" | "device_state" | "catchup_done" | "control_receipt";

/** An event waiting for its ack. Its `eventId` is the link's `message_id` for it. */
export interface OutboxEvent {
  readonly eventId: string;
  readonly body: OutboxBody;
}

/** The events waiting for their ack, as the heartbeat reports them. */
export interface EventBacklog {
  readonly count: number;
  /** How long the oldest of them has waited since it was written; `null` when none waits. */
  readonly oldestAgeMs: number | null;
}

/** A message to write. */
export interface OutboxDraft {
  readonly kind: OutboxKind;
  readonly body: OutboxBody;
}

/** A message waiting for its ack. `messageId` is the link's `message_id`. */
export interface OutboxItem {
  readonly messageId: string;
  readonly kind: OutboxKind;
  readonly body: OutboxBody;
}

/** Hands out `state_version` values while a message is composed: each call returns the next. */
export interface StateVersions {
  next(): number;
}

/** Where the outbox lives. */
export interface OutboxStoreOptions {
  /** The connector's own SQLite file; `:memory:` for one that lives only in this process. */
  readonly path: string;
  readonly clock: Clock;
  /**
   * Holds the file's lock for as long as the store is open, so a second process on the same file
   * is refused as `in_use`. The operating system lets the lock go if the process dies, so a crash
   * leaves nothing to clear (CP-10 review).
   */
  readonly exclusive?: boolean;
  /** A number from 0 up to 1 for the resend jitter; `Math.random` when left out. */
  readonly random?: () => number;
}

/** How long a camera event is remembered: longer than the 24 hours history is read back. */
const CAMERA_EVENT_SEEN_MS = 48 * 3_600_000;

/** Household rules that held before the current ones. */
export interface EarlierRules {
  readonly until: number;
  readonly rules: readonly EventRule[];
}

/** Longer than any history is read back, which is 25 hours and one recording. */
const EARLIER_RULES_KEPT_MS = 2 * 86_400_000;

/** How far back a camera's community history may be read again. */
export interface CameraReread {
  /** The hash of the household, pairing and rules for which `since` holds. */
  readonly settings: string;
  readonly since: number;
  /** The end of the last complete read by a release that keeps this. */
  readonly readTo: number;
}

/** What a complete read of one camera's community history leaves for the next. */
export interface CameraRead extends Omit<CameraReread, "readTo"> {
  /** What Ring calls every event it listed. */
  readonly ringKeys: readonly string[];
}

/** SQLite's primary result codes for a lock another connection holds: SQLITE_BUSY, SQLITE_LOCKED. */
const LOCK_HELD_CODES: ReadonlySet<number> = new Set([5, 6]);
const PRIMARY_CODE_MASK = 0xff;

const KNOWN_KINDS: ReadonlySet<string> = new Set<OutboxKind>([
  "inventory",
  "device_state",
  "catchup_done",
  "control_receipt",
]);

// A row of a kind this release does not know (a newer release wrote it, then was rolled back) stays
// in place: it is counted in the depth but never sent by this code (code N-1 on schema N, DS5).
// A marker waits for the acks of the events before it. Nothing waits for a marker: the core closes
// a batch by its ID, so a live press may overtake a marker whose ack was lost (K14).
const IS_KNOWN_KIND = `(kind IN ('inventory','device_state','control_receipt') OR (kind = 'catchup_done' AND NOT EXISTS
  (SELECT 1 FROM outbox AS older WHERE older.seq < outbox.seq AND older.kind IN ('event','catchup_done'))))`;
const IS_DUE = "(sent_at IS NULL OR sent_at <= @cutoff)";

const READ_LAST_VERSION =
  "SELECT last_version FROM state_counter WHERE counter_id = 1";
const SAVE_LAST_VERSION =
  "UPDATE state_counter SET last_version = @last_version WHERE counter_id = 1";
const INSERT_MESSAGE =
  "INSERT INTO outbox (message_id, kind, body, created_at) VALUES (@message_id, @kind, @body, @created_at)";
const SELECT_DUE = `SELECT seq, message_id, kind, body FROM outbox WHERE ${IS_KNOWN_KIND} AND ${IS_DUE} ORDER BY seq LIMIT @limit`;
const MARK_SENT = `UPDATE outbox SET sent_at = @now WHERE seq <= @last_seq AND ${IS_KNOWN_KIND} AND ${IS_DUE}`;
const DELETE_MESSAGE = "DELETE FROM outbox WHERE message_id = @message_id";
const MARK_ALL_UNSENT =
  "UPDATE outbox SET sent_at = NULL WHERE sent_at IS NOT NULL";
const COUNT_MESSAGES = "SELECT COUNT(*) AS depth FROM outbox";
const NOTE_CAMERA_EVENT =
  "INSERT INTO camera_event_seen (event_id, expires_at) VALUES (@eventId, @expiresAt) ON CONFLICT (event_id) DO NOTHING";
const SAVE_CAMERA_REREAD = `INSERT INTO camera_reread (camera_id, settings, since, read_to)
  VALUES (@cameraId, @settings, @since, @at)
  ON CONFLICT (camera_id) DO UPDATE SET settings = excluded.settings, since = excluded.since, read_to = excluded.read_to`;

const SELECT_EVENTS_TO_RESEND =
  "SELECT seq, message_id, body, attempts FROM outbox WHERE kind = 'event' AND sent_at IS NOT NULL AND due_at <= @now ORDER BY seq";
// What the core stores without a push. The batch ID does not count: a live press has one as well.
const IS_RECOVERY = `(created_at < @liveSince OR json_extract(body, '$.from_history') IS TRUE
  OR json_extract(body, '$.data.recovery.delayed') IS TRUE)`;
const COUNT_EVENTS_IN_FLIGHT = `SELECT COUNT(*) AS in_flight, COALESCE(SUM(${IS_RECOVERY}), 0) AS recovering
  FROM outbox WHERE kind = 'event' AND sent_at IS NOT NULL`;
const SELECT_NEW_EVENTS = `SELECT seq, message_id, body, attempts FROM outbox
  WHERE kind = 'event' AND sent_at IS NULL AND ${IS_RECOVERY} = @recovery ORDER BY seq LIMIT @limit`;
const SELECT_NEXT_RESEND = `SELECT MIN(CASE kind WHEN 'event' THEN due_at ELSE sent_at + @wait END) AS at
  FROM outbox WHERE sent_at IS NOT NULL AND kind IN ('event','inventory','device_state','control_receipt','catchup_done')`;
const MARK_EVENT_SENT =
  "UPDATE outbox SET sent_at = @now, attempts = @attempts, due_at = @due_at WHERE seq = @seq";
const MARK_EVENT_WRITTEN =
  "UPDATE outbox SET due_at = @now + (due_at - sent_at), sent_at = @now WHERE message_id = @message_id AND kind = 'event' AND sent_at IS NOT NULL";
const MARK_STATE_WRITTEN =
  "UPDATE outbox SET sent_at = @now WHERE message_id = @message_id AND kind <> 'event' AND sent_at IS NOT NULL";
const MARK_ALL_UNSENT_EVENTS =
  "UPDATE outbox SET attempts = 0, due_at = NULL WHERE kind = 'event'";
const EVENT_BACKLOG =
  "SELECT COUNT(*) AS waiting, MIN(created_at) AS oldest FROM outbox WHERE kind = 'event'";

/** The home's outbox. One instance per connector process, over its own file. */
export class OutboxStore {
  readonly #layer: QueryLayer;
  readonly #clock: Clock;
  readonly #random: () => number;
  /** What the home already used of Ring's callbacks and official history (iteration 005). */
  readonly recordings: RecordingJournal;

  async claimArm(commandId: string, signal: AbortSignal) {
    return this.#layer.transaction(async (tx) => {
      const params = { id: commandId };
      const inserted = await tx.run(
        {
          sql: "INSERT INTO executed_arm(command_id,outcome) VALUES(@id,'unknown') ON CONFLICT(command_id) DO NOTHING",
          params,
        },
        signal,
      );
      if (inserted) return undefined;
      const row = await tx.get(
        {
          sql: "SELECT outcome FROM executed_arm WHERE command_id=@id",
          params,
        },
        signal,
      );
      return row?.outcome === "done" || row?.outcome === "not_done"
        ? row.outcome
        : "unknown";
    }, signal);
  }
  async finishArm(
    id: string,
    outcome: string,
    signal: AbortSignal,
    ackResult = false,
    lightOff = false,
  ) {
    await this.#layer.transaction(async (tx) => {
      await tx.run(
        {
          sql: "UPDATE executed_arm SET outcome=@outcome WHERE command_id=@id",
          params: { id, outcome },
        },
        signal,
      );
      if (lightOff) {
        // Only an explicit refusal proves the old timer still owns this activation.
        await tx.run(
          statement(
            outcome === "not_done"
              ? "UPDATE light_auto_off SET cancelling_id=NULL WHERE cancelling_id=@id"
              : "DELETE FROM light_auto_off WHERE cancelling_id=@id",
            { id },
          ),
          signal,
        );
      }
      if (ackResult) {
        const now = this.#clock.now();
        await tx.run(
          statement(INSERT_MESSAGE + " ON CONFLICT(message_id) DO NOTHING", {
            message_id: "result-" + id,
            kind: "control_receipt",
            created_at: now,
            body: JSON.stringify({
              command_id: id,
              outcome,
              as_of: new Date(now).toISOString(),
            }),
          }),
          signal,
        );
      }
    }, signal);
  }

  // Suppress the old timer durably before a physical off. A lost reply or interrupted
  // receipt write must never let that timer operate on a later manual activation.
  async beginLightOff(
    home: string,
    device: string,
    id: string,
    signal: AbortSignal,
  ) {
    await this.#layer.run(
      statement(
        "UPDATE light_auto_off SET cancelling_id=@id WHERE location_id=@home AND device_id=@device AND cancelling_id IS NULL",
        { home, device, id },
      ),
      signal,
    );
  }

  async setLightDeadline(
    home: string,
    device: string,
    timer: { due: number; commandId: string } | undefined,
    signal: AbortSignal,
  ) {
    if (!timer) {
      await this.#layer.run(
        statement(
          "DELETE FROM light_auto_off WHERE location_id=@home AND device_id=@device",
          { home, device },
        ),
        signal,
      );
    } else {
      await this.#layer.run(
        statement(
          "INSERT INTO light_auto_off(location_id,device_id,due_at,command_id) VALUES(@home,@device,@due,@commandId) ON CONFLICT(location_id,device_id) DO UPDATE SET due_at=excluded.due_at,command_id=excluded.command_id,cancelling_id=NULL",
          { home, device, ...timer },
        ),
        signal,
      );
    }
  }
  async dueLights(signal: AbortSignal) {
    const rows = await this.#layer.all(
      statement(
        "SELECT location_id,device_id,command_id FROM light_auto_off WHERE due_at<=@now AND cancelling_id IS NULL ORDER BY due_at",
        { now: this.#clock.now() },
      ),
      signal,
    );
    return rows.map((row) => ({
      home: String(row.location_id),
      device: String(row.device_id),
      commandId: String(row.command_id),
    }));
  }

  async finishLightTimer(
    home: string,
    device: string,
    commandId: string,
    result: "done" | "already_off" | "unknown" | "not_done",
    signal: AbortSignal,
  ) {
    const now = this.#clock.now();
    const at = new Date(now).toISOString();
    const id = commandId + "-auto-off";
    await this.#layer.transaction(async (tx) => {
      const removed = await tx.run(
        statement(
          "DELETE FROM light_auto_off WHERE location_id=@home AND device_id=@device AND command_id=@commandId",
          { home, device, commandId },
        ),
        signal,
      );
      if (!removed) return;
      await insertEvent(
        tx,
        {
          eventId: id,
          createdAt: now,
          body: {
            event_id: id,
            location_id: home,
            device_id: device,
            kind: "light.auto_off",
            occurred_at: at,
            received_at: at,
            summary: {
              done: "The home connector turned off the camera light.",
              already_off:
                "The camera light was already off when its timer was checked.",
              unknown:
                "The timer expired. The camera light change could not be confirmed.",
              not_done:
                "The timer expired. The camera light was not turned off.",
            }[result],
            from_history: false,
            data: {
              command_id: commandId,
              outcome: result,
              ...(result !== "unknown" && { switched: result === "done" }),
            },
          },
        },
        signal,
      );
    }, signal);
  }

  async savedEventRules(signal: AbortSignal) {
    const row = await this.#layer.get(
      statement("SELECT rules FROM home_event_rules WHERE id=1", {}),
      signal,
    );
    return eventRulesSetting.parse(row ? String(row.rules) : undefined) ?? [];
  }
  /**
   * Saves the household's rules. A camera whose own rules change is not read again before its last
   * read, also when they change back before the next one: a press dropped meanwhile stays dropped.
   * For the official history, the rules that held until now are kept as well.
   */
  async saveEventRules(rules: readonly EventRule[], signal: AbortSignal) {
    const before = await this.savedEventRules(signal);
    const changed = camerasWithOtherRules(before, rules);
    await this.#layer.transaction(async (session) => {
      if (changed.length > 0)
        await keepEarlierRules(session, before, this.#clock.now(), signal);
      for (const cameraId of changed)
        await session.run(
          statement("DELETE FROM camera_reread WHERE camera_id = @cameraId", {
            cameraId,
          }),
          signal,
        );
      await session.run(
        statement(
          "INSERT INTO home_event_rules(id,rules) VALUES(1,@rules) ON CONFLICT(id) DO UPDATE SET rules=excluded.rules",
          { rules: JSON.stringify(rules) },
        ),
        signal,
      );
    }, signal);
  }

  /** The rules that held before the current ones, for as long as Ring's history is read back. */
  async earlierEventRules(
    signal: AbortSignal,
  ): Promise<readonly EarlierRules[]> {
    const rows = await this.#guard(
      signal,
      "The outbox could not be read.",
      () =>
        this.#layer.all(
          statement("SELECT until, rules FROM earlier_event_rules"),
          signal,
        ),
    );
    return rows.map((row) => ({
      until: Number(row.until),
      rules: eventRulesSetting.parse(String(row.rules)) ?? [],
    }));
  }

  private constructor(layer: QueryLayer, clock: Clock, random: () => number) {
    this.#layer = layer;
    this.#clock = clock;
    this.#random = random;
    this.recordings = new RecordingJournal(
      layer,
      () => clock.now(),
      (signal, message, work) => this.#guard(signal, message, work),
    );
  }

  /** Opens the outbox file, creating it and bringing its schema up to date. */
  static async open(
    options: OutboxStoreOptions,
    signal: AbortSignal,
  ): Promise<OutboxStore> {
    let layer: QueryLayer;
    try {
      layer = openSqliteQueryLayer(options.path, { clock: options.clock });
    } catch (error) {
      throw unavailable("The outbox file could not be opened.", error);
    }
    if (options.exclusive === true) {
      await holdFile(layer, signal);
    }
    try {
      await runMigrations(
        layer,
        OUTBOX_MIGRATIONS,
        { clock: options.clock },
        signal,
      );
    } catch (error) {
      await layer.close();
      signal.throwIfAborted();
      throw unavailable("The outbox file could not be prepared.", error);
    }
    return new OutboxStore(layer, options.clock, options.random ?? Math.random);
  }

  /**
   * Writes one message and returns its `message_id`. `compose` builds it and draws its state
   * versions; the message and the counter are saved together, so a failure keeps neither. A
   * failure of `compose` itself passes through unchanged.
   */
  async append(
    compose: (versions: StateVersions) => OutboxDraft,
    signal: AbortSignal,
  ): Promise<string> {
    return this.#guard(signal, "The message could not be written.", () =>
      this.#layer.transaction(async (session) => {
        const first = await readLastVersion(session, signal);
        let last = first;
        const draft = compose({
          next: () => {
            last += 1;
            return last;
          },
        });
        const messageId = randomUUID();
        if (last !== first) {
          await session.run(
            statement(SAVE_LAST_VERSION, { last_version: last }),
            signal,
          );
        }
        await session.run(
          statement(INSERT_MESSAGE, {
            message_id: messageId,
            kind: draft.kind,
            body: JSON.stringify(draft.body),
            created_at: this.#clock.now(),
          }),
          signal,
        );
        return messageId;
      }, signal),
    );
  }

  /**
   * Up to `limit` messages to send now, oldest first: those never sent, and those sent
   * `RESEND_AFTER_MS` or longer ago without an ack. Each is marked sent now.
   */
  async takeDue(
    limit: number,
    signal: AbortSignal,
  ): Promise<readonly OutboxItem[]> {
    if (!Number.isSafeInteger(limit) || limit < 1) {
      throw new RangeError("The limit must be a positive whole number.");
    }
    return this.#guard(signal, "The outbox could not be read.", () =>
      this.#layer.transaction(async (session) => {
        const now = this.#clock.now();
        const cutoff = now - RESEND_AFTER_MS;
        const rows = await session.all(
          statement(SELECT_DUE, { cutoff, limit }),
          signal,
        );
        const items = rows.map(itemOf);
        const lastSeq = rows.at(-1)?.seq;
        if (typeof lastSeq === "number") {
          await session.run(
            statement(MARK_SENT, { now, cutoff, last_seq: lastSeq }),
            signal,
          );
        }
        return items;
      }, signal),
    );
  }

  /**
   * Writes one event, held until the core's ack for its event id. `compose` builds its body and
   * draws the state versions it carries; the event and the counter are saved together. An event
   * already waiting is left as it is and reported as `duplicate`, and `compose` is not called.
   */
  async appendEvent(
    eventId: string,
    compose: (versions: StateVersions) => OutboxBody,
    signal: AbortSignal,
  ): Promise<"written" | "duplicate"> {
    return this.#guard(signal, "The event could not be written.", () =>
      this.#layer.transaction(async (session) => {
        if (await isWaiting(session, eventId, signal)) {
          return "duplicate";
        }
        const first = await readLastVersion(session, signal);
        let last = first;
        const body = compose({
          next: () => {
            last += 1;
            return last;
          },
        });
        if (last !== first) {
          await session.run(
            statement(SAVE_LAST_VERSION, { last_version: last }),
            signal,
          );
        }
        await insertEvent(
          session,
          { eventId, body, createdAt: this.#clock.now() },
          signal,
        );
        return "written";
      }, signal),
    );
  }

  /**
   * Writes a camera's event from Ring's push or community history once, also when its row was
   * already acked and cleared: Ring's history is read again over an overlap (K5, K16). A
   * recovered event opens a recovery batch.
   */
  async appendCameraEvent(
    eventId: string,
    body: OutboxBody,
    options: { readonly recovered: boolean; readonly ringKey: string },
    signal: AbortSignal,
  ): Promise<"written" | "duplicate"> {
    return this.#guard(signal, "The event could not be written.", () =>
      this.#layer.transaction(async (session) => {
        const now = this.#clock.now();
        const added = await noteSeen(session, { id: eventId, now }, signal);
        const id = seenKey(options.ringKey);
        await noteSeen(session, { id, now }, signal);
        if (added === 0 || (await isWaiting(session, eventId, signal))) {
          return "duplicate";
        }
        if (options.recovered) await openBatch(session, signal);
        await insertEvent(session, { eventId, body, createdAt: now }, signal);
        return "written";
      }, signal),
    );
  }

  /** Opens a recovery batch, unless one is open: the events written until it ends carry its ID. */
  async openRecoveryBatch(signal: AbortSignal): Promise<void> {
    await this.#guard(signal, "The recovery batch could not be opened.", () =>
      this.#layer.transaction(async (session) => {
        await openBatch(session, signal);
      }, signal),
    );
  }

  /** Notes the pairings in force now, and gives since when each has been, in their order. */
  async pairingsInForce(
    pairings: readonly NamedPairing[],
    startedAt: number,
    signal: AbortSignal,
  ): Promise<readonly number[]> {
    return this.#guard(signal, "The pairings could not be noted.", () =>
      this.#layer.transaction(
        (session) => notePairings(session, pairings, startedAt, signal),
        signal,
      ),
    );
  }

  /** Writes a report at once, in the open recovery batch or in a new one. */
  async reportInBatch(report: BatchReport, signal: AbortSignal): Promise<void> {
    await this.#guard(signal, "The report could not be written.", () =>
      this.#layer.transaction(
        (session) => insertReport(session, report, this.#clock.now(), signal),
        signal,
      ),
    );
  }

  /**
   * Ends the open recovery batch with its marker, and first writes what must be reported with it,
   * in one transaction. Without an open batch, it does nothing.
   */
  async endRecoveryBatch(
    reports: readonly BatchReport[],
    signal: AbortSignal,
  ): Promise<boolean> {
    return this.#guard(
      signal,
      "The recovery marker could not be written.",
      () =>
        this.#layer.transaction(async (session) => {
          const batchId = await currentBatch(session, signal);
          if (batchId === undefined) return false;
          const createdAt = this.#clock.now();
          for (const report of reports)
            await insertReport(session, report, createdAt, signal);
          await session.run(
            statement(INSERT_MESSAGE, {
              message_id: batchId,
              kind: "catchup_done",
              body: "{}",
              created_at: createdAt,
            }),
            signal,
          );
          await session.run(statement("DELETE FROM recovery_batch"), signal);
          return true;
        }, signal),
    );
  }

  /** Forgets what recovery no longer needs. */
  async forgetExpiredObservations(signal: AbortSignal): Promise<void> {
    await this.#guard(signal, "The outbox could not be updated.", async () => {
      await this.recordings.forgetExpired(signal);
      await this.#layer.run(
        statement("DELETE FROM camera_event_seen WHERE expires_at <= @now", {
          now: this.#clock.now(),
        }),
        signal,
      );
    });
  }

  /**
   * The events to send now, oldest first:
   * - those sent before whose wait for an ack has passed: 10 s after the first send, doubling to
   *   5 minutes, each wait moved by the jitter;
   * - then new ones, live before recovered, as many as keep the events sent and not yet acked
   *   within `EVENT_WINDOW`, and the recovered ones among them within `RECOVERY_WINDOW`.
   *
   * Each is marked sent now.
   */
  async takeDueEvents(signal: AbortSignal): Promise<readonly OutboxEvent[]> {
    return this.#guard(signal, "The outbox could not be read.", () =>
      this.#layer.transaction(async (session) => {
        const now = this.#clock.now();
        const again = await session.all(
          statement(SELECT_EVENTS_TO_RESEND, { now }),
          signal,
        );
        const liveSince = now - LIVE_FOR_MS;
        const flying = await session.get(
          statement(COUNT_EVENTS_IN_FLIGHT, { liveSince }),
          signal,
        );
        const inFlight = flying?.in_flight;
        const recovering = flying?.recovering;
        if (typeof inFlight !== "number" || typeof recovering !== "number") {
          throw unreadableRow();
        }
        const fresh = (recovery: 0 | 1, limit: number) =>
          session.all(
            statement(SELECT_NEW_EVENTS, {
              liveSince,
              recovery,
              // SQLite reads a negative limit as no limit.
              limit: Math.max(0, limit),
            }),
            signal,
          );
        const room = EVENT_WINDOW - inFlight;
        const live = await fresh(0, room);
        const recovered = await fresh(
          1,
          Math.min(room - live.length, RECOVERY_WINDOW - recovering),
        );
        const rows = [...again, ...live, ...recovered];
        for (const row of rows) {
          await this.#markEventSent(session, row, now, signal);
        }
        return rows.map(eventOf);
      }, signal),
    );
  }

  /** When the first message sent without an ack is due again, or undefined when none waits. */
  async nextResendAt(signal: AbortSignal): Promise<number | undefined> {
    const row = await this.#guard(signal, "The outbox could not be read.", () =>
      this.#layer.get(
        statement(SELECT_NEXT_RESEND, { wait: RESEND_AFTER_MS }),
        signal,
      ),
    );
    return typeof row?.at === "number" ? row.at : undefined;
  }

  /** Installation baseline for cameras without a checkpoint, or undefined before tracking begins. */
  async catchupStart(signal: AbortSignal): Promise<number | undefined> {
    const row = await this.#guard(signal, "The outbox could not be read.", () =>
      this.#layer.get(
        statement("SELECT last_event_at FROM catchup_mark WHERE mark_id = 1"),
        signal,
      ),
    );
    const at = row?.last_event_at;
    return typeof at === "number" ? at : undefined;
  }

  /** Records the baseline once, including when two initial reads overlap. */
  async startCatchup(at: number, signal: AbortSignal): Promise<void> {
    await this.#guard(signal, "The outbox could not be written.", () =>
      this.#layer.run(
        statement(
          `INSERT INTO catchup_mark (mark_id, last_event_at) VALUES (1, @at)
           ON CONFLICT (mark_id) DO NOTHING`,
          { at },
        ),
        signal,
      ),
    );
  }

  /** The end of each camera's last complete history read, in UTC milliseconds. */
  async cameraCheckpoints(
    signal: AbortSignal,
  ): Promise<ReadonlyMap<string, number>> {
    const rows = await this.#guard(
      signal,
      "The outbox could not be read.",
      () =>
        this.#layer.all(
          statement(
            "SELECT camera_id, scanned_at FROM camera_history_checkpoint",
          ),
          signal,
        ),
    );
    const checkpoints = new Map<string, number>();
    for (const row of rows) {
      if (
        typeof row.camera_id !== "string" ||
        typeof row.scanned_at !== "number"
      )
        throw unreadableRow();
      checkpoints.set(row.camera_id, row.scanned_at);
    }
    return checkpoints;
  }

  /** Moves a camera's checkpoint and, in one transaction, keeps what the next read must know. */
  async checkpointCamera(
    cameraId: string,
    at: number,
    signal: AbortSignal,
    read?: CameraRead,
  ): Promise<void> {
    await this.#guard(signal, "The outbox could not be written.", () =>
      this.#layer.transaction(async (session) => {
        if (read) {
          const { settings, since, ringKeys } = read;
          await session.run(
            statement(SAVE_CAMERA_REREAD, { cameraId, settings, since, at }),
            signal,
          );
          for (const key of ringKeys)
            await noteSeen(session, { id: seenKey(key), now: at }, signal);
        }
        await session.run(
          statement(
            `INSERT INTO camera_history_checkpoint(camera_id, scanned_at) VALUES (@cameraId, @at)
           ON CONFLICT(camera_id) DO UPDATE SET scanned_at = MAX(scanned_at, excluded.scanned_at)`,
            { cameraId, at },
          ),
          signal,
        );
      }, signal),
    );
  }

  /** How far back each camera's community history may be read again. */
  async cameraRereads(
    signal: AbortSignal,
  ): Promise<ReadonlyMap<string, CameraReread>> {
    const rows = await this.#guard(
      signal,
      "The outbox could not be read.",
      () =>
        this.#layer.all(
          statement(
            "SELECT camera_id, settings, since, read_to FROM camera_reread",
          ),
          signal,
        ),
    );
    return new Map(rows.map(rereadIn));
  }

  /** Whether Ring's event was listed by a regular read or queued before, under any label. */
  async hasSeenRingEvent(
    ringKey: string,
    signal: AbortSignal,
  ): Promise<boolean> {
    const row = await this.#guard(signal, "The outbox could not be read.", () =>
      this.#layer.get(
        statement(
          "SELECT 1 AS seen FROM camera_event_seen WHERE event_id = @id",
          {
            id: seenKey(ringKey),
          },
        ),
        signal,
      ),
    );
    return row !== undefined;
  }

  /** The events waiting for their ack, and how long the oldest has waited (the heartbeat's backlog). */
  async eventBacklog(signal: AbortSignal): Promise<EventBacklog> {
    const row = await this.#guard(signal, "The outbox could not be read.", () =>
      this.#layer.get(statement(EVENT_BACKLOG), signal),
    );
    const count = row?.waiting;
    const oldest = row?.oldest;
    if (typeof count !== "number") {
      throw unavailable("The outbox could not be read.");
    }
    return {
      count,
      oldestAgeMs:
        typeof oldest === "number"
          ? Math.max(0, this.#clock.now() - oldest)
          : null,
    };
  }

  /** Clears a message on its ack. Resolves false when no such message waits (a repeated ack). */
  async acknowledge(messageId: string, signal: AbortSignal): Promise<boolean> {
    const deleted = await this.#guard(
      signal,
      "The ack could not be recorded.",
      () =>
        this.#layer.run(
          statement(DELETE_MESSAGE, { message_id: messageId }),
          signal,
        ),
    );
    return deleted > 0;
  }

  /**
   * A taken message's write has finished: its `RESEND_AFTER_MS` counts from now, not from when it
   * was taken, so a slow write does not make it due again at once (round 3). A message never taken
   * or already acked is left as it is.
   */
  async markWritten(messageId: string, signal: AbortSignal): Promise<void> {
    await this.#guard(signal, "The outbox could not be updated.", () =>
      this.#layer.transaction(async (session) => {
        const params = { now: this.#clock.now(), message_id: messageId };
        // An event keeps its own wait, counted from now.
        await session.run(statement(MARK_EVENT_WRITTEN, params), signal);
        await session.run(statement(MARK_STATE_WRITTEN, params), signal);
      }, signal),
    );
  }

  /** Makes every unacked message due now, so a new session sends them all again, oldest first. */
  async markAllUnsent(signal: AbortSignal): Promise<void> {
    await this.#guard(signal, "The outbox could not be updated.", () =>
      this.#layer.transaction(async (session) => {
        await session.run(statement(MARK_ALL_UNSENT), signal);
        // A new session starts each event's backoff again.
        await session.run(statement(MARK_ALL_UNSENT_EVENTS), signal);
      }, signal),
    );
  }

  // Marks one event sent now, with its next send time: 10 s after the first send, doubling with
  // each later one up to 5 minutes, moved by the jitter so resends do not line up.
  async #markEventSent(
    session: SqlSession,
    row: SqlRow,
    now: number,
    signal: AbortSignal,
  ): Promise<void> {
    const { seq, attempts } = row;
    if (typeof seq !== "number" || typeof attempts !== "number") {
      throw unreadableRow();
    }
    const wait = Math.min(
      EVENT_RESEND_FIRST_MS * 2 ** attempts,
      EVENT_RESEND_MAX_MS,
    );
    const jitter = 1 + EVENT_RESEND_JITTER * (2 * this.#random() - 1);
    await session.run(
      statement(MARK_EVENT_SENT, {
        seq,
        now,
        attempts: attempts + 1,
        due_at: now + Math.round(wait * jitter),
      }),
      signal,
    );
  }

  /** How many messages wait for their ack (the heartbeat's outbox depth). */
  async depth(signal: AbortSignal): Promise<number> {
    const row = await this.#guard(signal, "The outbox could not be read.", () =>
      this.#layer.get(statement(COUNT_MESSAGES), signal),
    );
    const depth = row?.depth;
    if (typeof depth !== "number") {
      throw unavailable("The outbox could not be read.");
    }
    return depth;
  }

  /** Lets the work already queued finish, then closes the file. */
  async close(): Promise<void> {
    await this.#layer.close();
  }

  // The Query layer's failures become this store's own; an abort and the caller's own failures
  // pass through unchanged.
  async #guard<T>(
    signal: AbortSignal,
    message: string,
    work: () => Promise<T>,
  ): Promise<T> {
    try {
      return await work();
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof QueryLayerError) {
        throw unavailable(message, error);
      }
      throw error;
    }
  }
}

async function readLastVersion(
  session: SqlSession,
  signal: AbortSignal,
): Promise<number> {
  const row = await session.get(statement(READ_LAST_VERSION), signal);
  const last = row?.last_version;
  if (typeof last !== "number") {
    throw unavailable("The outbox's version counter could not be read.");
  }
  return last;
}

// No cause is kept for a row that does not parse: JSON's error quotes the text it read.
function itemOf(row: SqlRow): OutboxItem {
  const messageId = row.message_id;
  const kind = row.kind;
  if (
    typeof messageId !== "string" ||
    typeof kind !== "string" ||
    !isKnownKind(kind) ||
    typeof row.body !== "string"
  ) {
    throw unreadableRow();
  }
  let body: unknown;
  try {
    body = JSON.parse(row.body);
  } catch {
    throw unreadableRow();
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw unreadableRow();
  }
  return { messageId, kind, body: body as OutboxBody };
}

function eventOf(row: SqlRow): OutboxEvent {
  const eventId = row.message_id;
  if (typeof eventId !== "string" || typeof row.body !== "string") {
    throw unreadableRow();
  }
  let body: unknown;
  try {
    body = JSON.parse(row.body);
  } catch {
    throw unreadableRow();
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw unreadableRow();
  }
  return { eventId, body: body as OutboxBody };
}

function isKnownKind(kind: string): kind is OutboxKind {
  return KNOWN_KINDS.has(kind);
}

/** Remembers an ID, so that no reread queues its event. Resolves 0 when it was known already. */
function noteSeen(
  session: SqlSession,
  seen: { readonly id: string; readonly now: number },
  signal: AbortSignal,
): Promise<number> {
  const params = {
    eventId: seen.id,
    expiresAt: seen.now + CAMERA_EVENT_SEEN_MS,
  };
  return session.run(statement(NOTE_CAMERA_EVENT, params), signal);
}

/** What Ring calls an event, kept apart from the bridge's IDs, which also name its label. */
function seenKey(ringKey: string): string {
  return "ring:" + ringKey;
}

// Of two changes at the same moment, the first one's rules are those that held until then.
async function keepEarlierRules(
  session: SqlSession,
  rules: readonly EventRule[],
  until: number,
  signal: AbortSignal,
): Promise<void> {
  await session.run(
    statement("DELETE FROM earlier_event_rules WHERE until <= @oldest", {
      oldest: until - EARLIER_RULES_KEPT_MS,
    }),
    signal,
  );
  await session.run(
    statement(
      "INSERT INTO earlier_event_rules (until, rules) VALUES (@until, @rules) ON CONFLICT (until) DO NOTHING",
      { until, rules: JSON.stringify(rules) },
    ),
    signal,
  );
}

function rereadIn(row: SqlRow): [string, CameraReread] {
  const { camera_id: cameraId, settings, since, read_to: readTo } = row;
  if (
    typeof cameraId !== "string" ||
    typeof settings !== "string" ||
    typeof since !== "number" ||
    typeof readTo !== "number"
  )
    throw unreadableRow();
  return [cameraId, { settings, since, readTo }];
}

function unreadableRow(): OutboxStoreError {
  return unavailable("The outbox holds a message this store did not write.");
}

// Takes the file's lock and keeps it: in exclusive locking mode, SQLite holds the lock it takes for
// the connection's life. A lock another process holds answers SQLITE_BUSY: the file is in use.
async function holdFile(layer: QueryLayer, signal: AbortSignal): Promise<void> {
  try {
    for (const sql of [
      "PRAGMA locking_mode = EXCLUSIVE",
      "BEGIN EXCLUSIVE",
      "COMMIT",
    ]) {
      await layer.run({ sql, params: {} }, signal);
    }
  } catch (error) {
    await layer.close();
    signal.throwIfAborted();
    throw lockHeldElsewhere(error)
      ? new OutboxStoreError("in_use", "Another process holds the outbox file.")
      : unavailable("The outbox file could not be locked.", error);
  }
}

function lockHeldElsewhere(error: unknown): boolean {
  let current: unknown = error;
  while (typeof current === "object" && current !== null) {
    const { errcode, cause } = current as {
      errcode?: unknown;
      cause?: unknown;
    };
    if (
      typeof errcode === "number" &&
      LOCK_HELD_CODES.has(errcode & PRIMARY_CODE_MASK)
    ) {
      return true;
    }
    current = cause;
  }
  return false;
}

function unavailable(message: string, cause?: unknown): OutboxStoreError {
  return new OutboxStoreError(
    "unavailable",
    message,
    cause === undefined ? undefined : { cause },
  );
}

function statement(sql: string, params: SqlParams = {}): SqlStatement {
  return { sql, params };
}
