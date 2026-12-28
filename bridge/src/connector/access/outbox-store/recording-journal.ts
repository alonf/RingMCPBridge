// The recording journal (iteration 005, R01; K1, K3, K5, K6, K18): which of Ring's callbacks and
// official recordings the home has already used, and for which bridge event. A press can reach the
// home twice, as a signed callback and as a recording in Ring's history, under two different ids.
// The journal keeps it one event, whichever comes first.
//
// - **One transaction** holds the observation, the event's outbox row and the scan progress. A
//   failure or a crash keeps none of them, and the next scan finds the same rows again.
// - **Ring's ids never enter this file.** Its keys are hashes over the account, the account link,
//   the household, the camera, the kind and Ring's id. A new account link gives new keys, so one
//   Ring id seen under two links or as two kinds stays two observations. The ids themselves stay
//   in the sealed link file. The caller saves them there through `remember`, just before the
//   event's row is written, so an event in the outbox always has its private reference.
// - **A published event never changes.** A later callback or a revised recording updates only the
//   observation.
// - **A recording published from history stands for one press.** A callback that fits several of
//   them is assigned to none, but it still takes one. When none is left for a callback, it is a
//   further press and becomes an event.
import { createHash } from "node:crypto";
import type {
  QueryLayer,
  SqlRow,
  SqlSession,
  SqlStatement,
} from "../../../utilities/query-layer/index.ts";
import {
  matchRecordings,
  recordingsFor,
} from "../../engines/recording-match/index.ts";
import {
  insertEvent,
  insertReport,
  isWaiting,
  openBatch,
  type BatchReport,
  type OutboxBody,
} from "./event-rows.ts";
import { OutboxStoreError } from "./outbox-store-error.ts";

/** One paired camera under one account link. The link's time keeps two links apart. */
export interface RecordingRoute {
  readonly account: string;
  readonly linkedAt: number;
  readonly householdId: string;
  readonly deviceId: string;
}

export type RecordingKind = "ding" | "motion";

/** An event to publish: its body, and what saves its private reference in the link file. */
export interface EventDraft {
  readonly eventId: string;
  readonly body: OutboxBody;
  /** Runs before the event's row is written. When it throws, nothing is kept. It may run twice. */
  readonly remember: () => void;
}

/** A signed callback to record. */
export interface CallbackObservation {
  readonly route: RecordingRoute;
  readonly kind: RecordingKind;
  readonly sourceId: string;
  readonly at: number;
  readonly lens?: string | undefined;
  /** It came too late to be pushed as live. */
  readonly delayed: boolean;
  readonly event: EventDraft;
}

/**
 * What a callback turned out to be:
 * - `written`: a press or motion the home did not have, now in the outbox;
 * - `known`: the same callback again;
 * - `matched`: a recording already published from history, so nothing is sent;
 * - `ambiguous`: it is one of several recordings already published, so nothing is sent.
 */
export type CallbackOutcome = "written" | "known" | "matched" | "ambiguous";

/** One recording in Ring's official history. */
export interface OfficialRecording {
  readonly sourceId: string;
  readonly startedAt: number;
  readonly endedAt: number;
  readonly lens?: string | undefined;
}

/** A complete read of one camera's history for one kind. */
export interface HistoryScan {
  readonly route: RecordingRoute;
  readonly kind: RecordingKind;
  readonly recordings: readonly OfficialRecording[];
  /** Everything Ring lists up to this time was read. */
  readonly scannedTo: number;
  /** Recordings that ended after this may still get their callback, so they are held back. */
  readonly holdAfter: number;
  /** What must be told about time that no read covers any more. Kept together with the progress. */
  readonly gap?: BatchReport | undefined;
  /** The event for a recording that no callback explains, or `undefined` when a rule drops it. */
  readonly publish: (recording: OfficialRecording) => EventDraft | undefined;
}

/** What a scan did, in numbers of recordings. */
export interface ScanOutcome {
  readonly published: number;
  /** Recordings a callback explains. */
  readonly matched: number;
  /** Too recent to publish: read again later. */
  readonly held: number;
  /** When the earliest of them began. */
  readonly heldSince: number | undefined;
  /** Recordings that share a callback which cannot be assigned, seen for the first time. */
  readonly ambiguous: number;
  /** Recordings a household rule drops, seen for the first time. */
  readonly dropped: number;
}

/** How long an observation is kept: as long as the event and its private reference. */
const KEPT_MS = 30 * 86_400_000;

type Outcome = "event" | "published" | "matched" | "ambiguous" | "dropped";

interface Observation {
  readonly sourceKey: string;
  readonly outcome: Outcome;
  readonly startedAt: number;
  readonly endedAt: number;
  readonly lens: string | undefined;
  readonly eventId: string | undefined;
  readonly recordingKey: string | undefined;
}

interface NewObservation extends Omit<Observation, "recordingKey"> {
  readonly source: "callback" | "history";
  readonly routeKey: string;
  readonly kind: RecordingKind;
  readonly recordingKey?: string | undefined;
}

const OUTCOMES: ReadonlySet<unknown> = new Set<Outcome>([
  "event",
  "published",
  "matched",
  "ambiguous",
  "dropped",
]);
const COLUMNS =
  "source_key, outcome, started_at, ended_at, lens, event_id, recording_key";

/** Runs the store's work and turns a failed query into the Outbox Store's own error. */
export type StoreGuard = <T>(
  signal: AbortSignal,
  message: string,
  work: () => Promise<T>,
) => Promise<T>;

const NOT_WRITTEN = "The recording could not be written.";

/** Part of the Outbox Store, over the same file. */
export class RecordingJournal {
  readonly #layer: QueryLayer;
  readonly #now: () => number;
  readonly #guard: StoreGuard;

  constructor(layer: QueryLayer, now: () => number, guard: StoreGuard) {
    this.#layer = layer;
    this.#now = now;
    this.#guard = guard;
  }

  /** Records a callback, and writes its event unless the home already has that press. */
  async storeCallback(
    callback: CallbackObservation,
    signal: AbortSignal,
  ): Promise<CallbackOutcome> {
    const { route, kind, sourceId, at, lens } = callback;
    const routeKey = keyOf(routeParts(route));
    const observation = {
      sourceKey: keyOf([...routeParts(route), "callback", kind, sourceId]),
      source: "callback",
      routeKey,
      kind,
      startedAt: at,
      endedAt: at,
      lens,
    } as const;
    const work = async (session: SqlSession) => {
      if (await observationOf(session, observation.sourceKey, signal)) {
        return "known";
      }
      const { recordings, waiting } = await unanswered(
        session,
        observation,
        signal,
      );
      const options = recordingsFor(
        { key: observation.sourceKey, at, lens },
        recordings,
        waiting,
      );
      const found = recordings.find((r) => r.key === options[0]);
      if (options.length > 1) {
        await insertObservation(
          session,
          { ...observation, outcome: "ambiguous", eventId: undefined },
          signal,
        );
        return "ambiguous";
      }
      if (found) {
        await insertObservation(
          session,
          {
            ...observation,
            outcome: "matched",
            eventId: found.eventId,
            recordingKey: found.sourceKey,
          },
          signal,
        );
        return "matched";
      }
      await this.#publish(session, callback.event, callback.delayed, signal);
      await insertObservation(
        session,
        {
          ...observation,
          outcome: "event",
          eventId: callback.event.eventId,
        },
        signal,
      );
      return "written" as const;
    };
    return this.#guard(signal, NOT_WRITTEN, () =>
      this.#layer.transaction<CallbackOutcome>(work, signal),
    );
  }

  /** Records a complete history read: what it publishes, what it matches and how far it came. */
  async storeScan(
    scan: HistoryScan,
    signal: AbortSignal,
  ): Promise<ScanOutcome> {
    const work = async (session: SqlSession) => {
      const scope = {
        routeKey: keyOf(routeParts(scan.route)),
        kind: scan.kind,
      };
      const fresh = await this.#unresolved(session, scan, signal);
      const triggers = await freeCallbacks(session, scope, signal);
      const matches = matchRecordings(
        [...fresh.values()].map(({ key, recording }) => ({
          key,
          ...recording,
        })),
        triggers,
      );
      const save = (
        key: string,
        outcome: Outcome,
        eventId: string | undefined,
      ) => {
        const { recording } = present(fresh.get(key));
        const { startedAt, endedAt, lens } = recording;
        return insertObservation(
          session,
          {
            ...scope,
            sourceKey: key,
            source: "history",
            outcome,
            eventId,
            startedAt,
            endedAt,
            lens,
          },
          signal,
        );
      };
      for (const [key, callbacks] of matches.matched) {
        const first = triggers.find((t) => t.sourceKey === callbacks[0]);
        await save(key, "matched", first?.eventId);
        for (const callback of callbacks) {
          await assignCallback(session, callback, key, signal);
        }
      }
      let ambiguous = 0;
      for (const key of matches.ambiguous) {
        if (present(fresh.get(key)).seen) continue;
        await save(key, "ambiguous", undefined);
        ambiguous += 1;
      }
      const counts = { published: 0, held: 0, dropped: 0 };
      let heldSince: number | undefined;
      for (const key of matches.unmatched) {
        const { recording } = present(fresh.get(key));
        if (recording.endedAt > scan.holdAfter) {
          counts.held += 1;
          heldSince = Math.min(heldSince ?? Infinity, recording.startedAt);
          continue;
        }
        const event = scan.publish(recording);
        if (event === undefined) {
          await save(key, "dropped", undefined);
          counts.dropped += 1;
          continue;
        }
        await openBatch(session, signal);
        await this.#publish(session, event, false, signal);
        await save(key, "published", event.eventId);
        counts.published += 1;
      }
      if (scan.gap) await insertReport(session, scan.gap, this.#now(), signal);
      await saveProgress(session, { ...scope, at: scan.scannedTo }, signal);
      const matched = matches.matched.size;
      return { ...counts, heldSince, ambiguous, matched };
    };
    return this.#guard(signal, NOT_WRITTEN, () =>
      this.#layer.transaction(work, signal),
    );
  }

  /** How far this camera's history was read for this kind, under this account link. */
  async scannedTo(
    route: RecordingRoute,
    kind: RecordingKind,
    signal: AbortSignal,
  ): Promise<number | undefined> {
    const query = statement(
      "SELECT scanned_to FROM official_history_progress WHERE route_key = @routeKey AND kind = @kind",
      { routeKey: keyOf(routeParts(route)), kind },
    );
    const row = await this.#guard(signal, "The outbox could not be read.", () =>
      this.#layer.get(query, signal),
    );
    return row === undefined ? undefined : numberIn(row.scanned_to);
  }

  /** Forgets observations whose event and private reference are past their 30 days. */
  async forgetExpired(signal: AbortSignal): Promise<void> {
    await this.#layer.run(
      statement("DELETE FROM source_observation WHERE expires_at <= @now", {
        now: this.#now(),
      }),
      signal,
    );
  }

  // The scan's recordings that no event explains yet. One seen before gets its newest interval,
  // because pre-roll video can move a recording's start (K18).
  async #unresolved(
    session: SqlSession,
    scan: HistoryScan,
    signal: AbortSignal,
  ) {
    const fresh = new Map<
      string,
      { key: string; recording: OfficialRecording; seen: boolean }
    >();
    for (const recording of scan.recordings) {
      const key = keyOf([
        ...routeParts(scan.route),
        "history",
        scan.kind,
        recording.sourceId,
      ]);
      const seen = await observationOf(session, key, signal);
      if (seen) await reviseInterval(session, key, recording, signal);
      if (seen === undefined || seen.outcome === "ambiguous") {
        fresh.set(key, { key, recording, seen: seen !== undefined });
      }
    }
    return fresh;
  }

  // The event's private reference, then its row. An event still waiting for its ack is not
  // written twice.
  async #publish(
    session: SqlSession,
    event: EventDraft,
    delayed: boolean,
    signal: AbortSignal,
  ): Promise<void> {
    if (delayed) await openBatch(session, signal);
    event.remember();
    if (await isWaiting(session, event.eventId, signal)) return;
    await insertEvent(
      session,
      {
        eventId: event.eventId,
        body: event.body,
        createdAt: this.#now(),
        delayed,
      },
      signal,
    );
  }
}

function routeParts(route: RecordingRoute): (string | number)[] {
  return [route.account, route.linkedAt, route.householdId, route.deviceId];
}

function keyOf(parts: readonly (string | number)[]): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

async function observationOf(
  session: SqlSession,
  sourceKey: string,
  signal: AbortSignal,
): Promise<Observation | undefined> {
  const row = await session.get(
    statement(
      `SELECT ${COLUMNS} FROM source_observation WHERE source_key = @sourceKey`,
      { sourceKey },
    ),
    signal,
  );
  return row === undefined ? undefined : observationIn(row);
}

// The recordings published from history without a callback of their own, and the callbacks that
// fitted several of them.
async function unanswered(
  session: SqlSession,
  scope: Pick<NewObservation, "routeKey" | "kind">,
  signal: AbortSignal,
) {
  const { routeKey, kind } = scope;
  const recordings = await session.all(
    statement(
      `SELECT ${COLUMNS} FROM source_observation AS recording
       WHERE route_key = @routeKey AND kind = @kind AND outcome = 'published'
         AND NOT EXISTS (SELECT 1 FROM source_observation AS answer
           WHERE answer.route_key = @routeKey AND answer.kind = @kind
             AND answer.recording_key = recording.source_key)
       ORDER BY started_at`,
      { routeKey, kind },
    ),
    signal,
  );
  const waiting = await session.all(
    statement(
      `SELECT ${COLUMNS} FROM source_observation
       WHERE route_key = @routeKey AND kind = @kind AND outcome = 'ambiguous'
         AND source = 'callback'
       ORDER BY started_at`,
      { routeKey, kind },
    ),
    signal,
  );
  return {
    recordings: recordings.map(spanIn),
    waiting: waiting.map(triggerIn),
  };
}

// Callbacks that became an event and belong to no recording yet.
async function freeCallbacks(
  session: SqlSession,
  scope: Pick<NewObservation, "routeKey" | "kind">,
  signal: AbortSignal,
) {
  const rows = await session.all(
    statement(
      `SELECT ${COLUMNS} FROM source_observation
       WHERE route_key = @routeKey AND kind = @kind AND outcome = 'event' AND recording_key IS NULL`,
      { ...scope },
    ),
    signal,
  );
  return rows.map(triggerIn);
}

// Only an ambiguous recording is ever saved again, once a later callback explains it.
async function insertObservation(
  session: SqlSession,
  observation: NewObservation,
  signal: AbortSignal,
): Promise<void> {
  const { lens, eventId, recordingKey, ...fields } = observation;
  await session.run(
    statement(
      `INSERT INTO source_observation
         (source_key, source, route_key, kind, lens, started_at, ended_at, outcome, event_id, recording_key, expires_at)
       VALUES (@sourceKey, @source, @routeKey, @kind, @lens, @startedAt, @endedAt, @outcome, @eventId, @recordingKey, @expiresAt)
       ON CONFLICT (source_key) DO UPDATE SET outcome = excluded.outcome, event_id = excluded.event_id
         WHERE outcome = 'ambiguous'`,
      {
        ...fields,
        lens: lens ?? null,
        eventId: eventId ?? null,
        recordingKey: recordingKey ?? null,
        expiresAt: observation.startedAt + KEPT_MS,
      },
    ),
    signal,
  );
}

async function assignCallback(
  session: SqlSession,
  callbackKey: string,
  recordingKey: string,
  signal: AbortSignal,
): Promise<void> {
  await session.run(
    statement(
      "UPDATE source_observation SET recording_key = @recordingKey WHERE source_key = @callbackKey",
      { callbackKey, recordingKey },
    ),
    signal,
  );
}

async function reviseInterval(
  session: SqlSession,
  sourceKey: string,
  { startedAt, endedAt }: OfficialRecording,
  signal: AbortSignal,
): Promise<void> {
  await session.run(
    statement(
      "UPDATE source_observation SET started_at = @startedAt, ended_at = @endedAt WHERE source_key = @sourceKey",
      { sourceKey, startedAt, endedAt },
    ),
    signal,
  );
}

async function saveProgress(
  session: SqlSession,
  progress: { routeKey: string; kind: RecordingKind; at: number },
  signal: AbortSignal,
): Promise<void> {
  await session.run(
    statement(
      `INSERT INTO official_history_progress (route_key, kind, scanned_to) VALUES (@routeKey, @kind, @at)
       ON CONFLICT (route_key, kind) DO UPDATE SET scanned_to = MAX(scanned_to, excluded.scanned_to)`,
      progress,
    ),
    signal,
  );
}

function observationIn(row: SqlRow): Observation {
  const { source_key: sourceKey, outcome } = row;
  if (typeof sourceKey !== "string" || !isOutcome(outcome)) {
    throw unreadable();
  }
  return {
    sourceKey,
    outcome,
    startedAt: numberIn(row.started_at),
    endedAt: numberIn(row.ended_at),
    lens: textIn(row.lens),
    eventId: textIn(row.event_id),
    recordingKey: textIn(row.recording_key),
  };
}

// The same as the matching engine reads it.
function spanIn(row: SqlRow) {
  const observation = observationIn(row);
  return { ...observation, key: observation.sourceKey };
}

function triggerIn(row: SqlRow) {
  const span = spanIn(row);
  return { ...span, at: span.startedAt };
}

function isOutcome(value: unknown): value is Outcome {
  return OUTCOMES.has(value);
}

function numberIn(value: unknown): number {
  if (typeof value !== "number") throw unreadable();
  return value;
}

function textIn(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function present<T>(value: T | undefined): T {
  if (value === undefined) throw unreadable();
  return value;
}

function unreadable(): OutboxStoreError {
  return new OutboxStoreError(
    "unavailable",
    "The outbox holds an observation this store did not write.",
  );
}

function statement(
  sql: string,
  params: SqlStatement["params"] = {},
): SqlStatement {
  return { sql, params };
}
