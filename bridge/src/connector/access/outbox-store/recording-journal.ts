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
// - **Every press gets one event, in any order of the evidence.** The Recording Match engine decides
//   from everything this file knows around that time. Nothing is assigned for good, because Ring can
//   list an overlapping recording later.
import { createHash } from "node:crypto";
import type {
  QueryLayer,
  SqlParams,
  SqlRow,
  SqlSession,
  SqlStatement,
} from "../../../utilities/query-layer/index.ts";
import {
  judgeRecording,
  recordingsFor,
} from "../../engines/recording-match/index.ts";
import type {
  Evidence,
  KnownCallback,
  KnownRecording,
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
  /** What must be told when a recording's press may be missing. Kept together with the finding. */
  readonly unclear: () => BatchReport | undefined;
  /** The event for a recording that no callback explains, or `undefined` when a rule drops it. */
  readonly publish: (recording: OfficialRecording) => EventDraft | undefined;
}

/** What a scan did, in numbers of recordings. */
export interface ScanOutcome {
  readonly published: number;
  /** Recordings a callback explains. */
  readonly matched: number;
  /** Not explained, but its callback may still come: read again later. */
  readonly held: number;
  /** When the earliest of them began. */
  readonly heldSince: number | undefined;
  /** Recordings that may miss their event, because others share the callback. Told once. */
  readonly ambiguous: number;
  /** Recordings a household rule drops, seen for the first time. */
  readonly dropped: number;
}

/** How long an observation is kept: as long as the event and its private reference. */
const KEPT_MS = 30 * 86_400_000;

type Outcome = "event" | "published" | "matched" | "ambiguous" | "dropped";

interface Observation {
  readonly sourceKey: string;
  readonly source: "callback" | "history";
  readonly outcome: Outcome;
  readonly startedAt: number;
  readonly endedAt: number;
  readonly lens: string | undefined;
}

interface Scope {
  readonly routeKey: string;
  readonly kind: RecordingKind;
}

interface NewObservation extends Observation, Scope {
  /** Its own event, when it became one. */
  readonly eventId?: string | undefined;
}

/** A recording of the scan that has no event and no explanation yet. */
interface OpenRecording {
  readonly recording: OfficialRecording;
  /** Never seen before. One seen before was reported as unclear. */
  readonly isNew: boolean;
}

/** The part of time to look at. */
interface Span {
  readonly from: number;
  readonly to: number;
}

const OUTCOMES: ReadonlySet<unknown> = new Set<Outcome>([
  "event",
  "published",
  "matched",
  "ambiguous",
  "dropped",
]);
const COLUMNS = "source_key, source, outcome, started_at, ended_at, lens";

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
    const { route, kind, sourceId, at, lens, event } = callback;
    const scope = { routeKey: keyOf(routeParts(route)), kind };
    const key = keyOf([...routeParts(route), "callback", kind, sourceId]);
    const work = async (session: SqlSession): Promise<CallbackOutcome> => {
      if (await observationOf(session, key, signal)) return "known";
      const known = await evidenceAround(
        session,
        scope,
        { from: at, to: at },
        signal,
      );
      const { length: options } = recordingsFor({ key, at, lens }, known);
      const isEvent = options === 0;
      if (isEvent)
        await this.#publish(session, event, callback.delayed, signal);
      const outcome = options === 1 ? "matched" : "ambiguous";
      await insertObservation(
        session,
        {
          ...scope,
          sourceKey: key,
          source: "callback",
          outcome: isEvent ? "event" : outcome,
          startedAt: at,
          endedAt: at,
          lens,
          eventId: isEvent ? event.eventId : undefined,
        },
        signal,
      );
      return isEvent ? "written" : outcome;
    };
    return this.#guard(signal, NOT_WRITTEN, () =>
      this.#layer.transaction(work, signal),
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
      const open = await openRecordings(session, scan, scope, signal);
      const outcome = await this.#settle(session, scan, scope, open, signal);
      const unclear = outcome.ambiguous > 0 ? scan.unclear() : undefined;
      for (const report of [scan.gap, unclear])
        if (report) await insertReport(session, report, this.#now(), signal);
      await saveProgress(session, { ...scope, at: scan.scannedTo }, signal);
      return outcome;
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

  // Decides about each open recording. Each decision counts for the ones after it.
  async #settle(
    session: SqlSession,
    scan: HistoryScan,
    scope: Scope,
    open: ReadonlyMap<string, OpenRecording>,
    signal: AbortSignal,
  ): Promise<ScanOutcome> {
    const { callbacks, recordings } = await evidenceOf(
      session,
      scope,
      open,
      signal,
    );
    const counts = {
      published: 0,
      matched: 0,
      held: 0,
      ambiguous: 0,
      dropped: 0,
    };
    let heldSince: number | undefined;
    for (const [key, { recording, isNew }] of open) {
      const current = present(recordings.get(key));
      const save = (outcome: Outcome, eventId?: string) =>
        insertObservation(
          session,
          { ...scope, ...observed(key, recording), outcome, eventId },
          signal,
        );
      const verdict = judgeRecording(current, {
        callbacks,
        recordings: [...recordings.values()],
      });
      if (verdict === "explained") {
        await save("matched");
        recordings.set(key, { ...current, state: "explained" });
        counts.matched += 1;
      } else if (recording.endedAt > scan.holdAfter) {
        counts.held += 1;
        heldSince = Math.min(heldSince ?? Infinity, recording.startedAt);
      } else if (verdict === "unclear") {
        if (!isNew) continue;
        await save("ambiguous");
        counts.ambiguous += 1;
      } else {
        const event = scan.publish(recording);
        if (event === undefined) {
          await save("dropped");
          recordings.delete(key);
          counts.dropped += 1;
          continue;
        }
        await openBatch(session, signal);
        await this.#publish(session, event, false, signal);
        await save("published", event.eventId);
        recordings.set(key, { ...current, state: "published" });
        counts.published += 1;
      }
    }
    return { ...counts, heldSince };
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

// The scan's recordings without an event or an explanation. One seen before keeps the widest
// interval that Ring gave it, because pre-roll video can move a recording's start (K18).
async function openRecordings(
  session: SqlSession,
  scan: HistoryScan,
  { kind }: Scope,
  signal: AbortSignal,
): Promise<ReadonlyMap<string, OpenRecording>> {
  const open = new Map<string, OpenRecording>();
  for (const recording of scan.recordings) {
    const { sourceId } = recording;
    const key = keyOf([...routeParts(scan.route), "history", kind, sourceId]);
    const seen = await observationOf(session, key, signal);
    if (seen) await widenInterval(session, key, recording, signal);
    if (seen === undefined || seen.outcome === "ambiguous")
      open.set(key, { recording, isNew: seen === undefined });
  }
  return open;
}

// What the file knows around the open recordings, together with those recordings.
async function evidenceOf(
  session: SqlSession,
  scope: Scope,
  open: ReadonlyMap<string, OpenRecording>,
  signal: AbortSignal,
) {
  const found = [...open].map(([key, { recording }]) => ({
    ...recording,
    key,
  }));
  const span = {
    from: Math.min(...found.map(({ startedAt }) => startedAt)),
    to: Math.max(...found.map(({ endedAt }) => endedAt)),
  };
  const known =
    found.length === 0
      ? { callbacks: [], recordings: [] }
      : await evidenceAround(session, scope, span, signal);
  const recordings = new Map<string, KnownRecording>();
  for (const recording of found)
    recordings.set(recording.key, { ...recording, state: "open" });
  for (const recording of known.recordings)
    recordings.set(recording.key, recording);
  return { callbacks: known.callbacks, recordings };
}

// The callbacks and recordings of the time asked, and all that overlap them, one after the other.
// A recording that a household rule dropped says nothing about the others.
async function evidenceAround(
  session: SqlSession,
  { routeKey, kind }: Scope,
  span: Span,
  signal: AbortSignal,
): Promise<Evidence> {
  const query = (params: SqlParams) =>
    statement(
      `SELECT ${COLUMNS} FROM source_observation
       WHERE route_key = @routeKey AND kind = @kind AND outcome <> 'dropped'
         AND started_at <= @to AND ended_at >= @from
       ORDER BY started_at, source_key`,
      { routeKey, kind, ...params },
    );
  let { from, to } = span;
  for (;;) {
    const rows = await session.all(query({ from, to }), signal);
    const found = rows.map(observationIn);
    const first = Math.min(from, ...found.map(({ startedAt }) => startedAt));
    const last = Math.max(to, ...found.map(({ endedAt }) => endedAt));
    if (first === from && last === to) {
      return {
        callbacks: found.filter(isCallback).map(callbackIn),
        recordings: found
          .filter((observation) => !isCallback(observation))
          .map(recordingIn),
      };
    }
    from = first;
    to = last;
  }
}

function isCallback({ source }: Observation): boolean {
  return source === "callback";
}

// The same as the matching engine reads it.
function callbackIn(observation: Observation): KnownCallback {
  const { sourceKey: key, startedAt: at, lens, outcome } = observation;
  return { key, at, lens, isSent: outcome === "event" };
}

function recordingIn(observation: Observation): KnownRecording {
  const { sourceKey: key, startedAt, endedAt, lens, outcome } = observation;
  return { key, startedAt, endedAt, lens, state: stateOf(outcome) };
}

function stateOf(outcome: Outcome): KnownRecording["state"] {
  if (outcome === "published") return "published";
  return outcome === "matched" ? "explained" : "open";
}

function observed(sourceKey: string, recording: OfficialRecording) {
  const { startedAt, endedAt, lens } = recording;
  return { sourceKey, source: "history", startedAt, endedAt, lens } as const;
}

// Only an ambiguous recording is ever saved again, once later evidence decides about it.
async function insertObservation(
  session: SqlSession,
  observation: NewObservation,
  signal: AbortSignal,
): Promise<void> {
  const { lens, eventId, ...fields } = observation;
  await session.run(
    statement(
      `INSERT INTO source_observation
         (source_key, source, route_key, kind, lens, started_at, ended_at, outcome, event_id, expires_at)
       VALUES (@sourceKey, @source, @routeKey, @kind, @lens, @startedAt, @endedAt, @outcome, @eventId, @expiresAt)
       ON CONFLICT (source_key) DO UPDATE SET outcome = excluded.outcome, event_id = excluded.event_id
         WHERE outcome = 'ambiguous'`,
      {
        ...fields,
        lens: lens ?? null,
        eventId: eventId ?? null,
        expiresAt: observation.startedAt + KEPT_MS,
      },
    ),
    signal,
  );
}

async function widenInterval(
  session: SqlSession,
  sourceKey: string,
  { startedAt, endedAt }: OfficialRecording,
  signal: AbortSignal,
): Promise<void> {
  await session.run(
    statement(
      "UPDATE source_observation SET started_at = MIN(started_at, @startedAt), ended_at = MAX(ended_at, @endedAt) WHERE source_key = @sourceKey",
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
  const { source_key: sourceKey, source, outcome } = row;
  const isKnown = source === "callback" || source === "history";
  if (typeof sourceKey !== "string" || !isKnown || !isOutcome(outcome)) {
    throw unreadable();
  }
  return {
    sourceKey,
    source,
    outcome,
    startedAt: numberIn(row.started_at),
    endedAt: numberIn(row.ended_at),
    lens: textIn(row.lens),
  };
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
