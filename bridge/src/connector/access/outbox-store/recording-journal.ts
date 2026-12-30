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
// - **A held recording is kept.** One whose callback may still come is written down at once, with its
//   private reference in the sealed file. It is decided later even if Ring stops listing it.
// - **A published event never changes.** A later callback or a revised recording updates only the
//   observation.
// - **Every press gets one event, in any order of the evidence.** The Recording Match engine decides
//   from everything this file knows around that time. Nothing is assigned for good, because Ring can
//   list an overlapping recording later.
// - **A dropped press stays dropped.** The callback that a household rule dropped still explains its
//   recording, so Ring's history cannot bring the press back once the rule is gone.
import { createHash } from "node:crypto";
import type {
  QueryLayer,
  SqlParams,
  SqlRow,
  SqlSession,
  SqlStatement,
} from "../../../utilities/query-layer/index.ts";
import {
  isPressMissing,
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
  /** None when a household rule drops it. It is recorded all the same (see "A dropped press"). */
  readonly event: EventDraft | undefined;
}

/**
 * What a callback turned out to be:
 * - `written`: a press or motion the home did not have, now in the outbox;
 * - `known`: the same callback again;
 * - `matched`: a recording already published from history, so nothing is sent;
 * - `ambiguous`: it is one of several recordings already published, so nothing is sent;
 * - `dropped`: a household rule drops it, and no recording of it was published.
 */
export type CallbackOutcome =
  "written" | "known" | "matched" | "ambiguous" | "dropped";

/** One recording in Ring's official history. */
export interface OfficialRecording {
  readonly sourceId: string;
  readonly startedAt: number;
  readonly endedAt: number;
  readonly lens?: string | undefined;
}

/** What a held recording will need when Ring no longer lists it. */
export interface HeldReference {
  readonly eventId: string;
  readonly subType?: string | undefined;
  /** Saves the private reference, before the recording is written down as held. */
  readonly remember: () => void;
}

/** A recording that was held, as this file knows it. */
export interface HeldRecording extends Omit<OfficialRecording, "sourceId"> {
  readonly eventId: string;
  readonly subType?: string | undefined;
}

/** A read of one camera's history for one kind. */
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
  /** Nothing that began earlier is used: it belongs to an earlier pairing or account link. */
  readonly activeSince: number;
  /** What to keep of a recording that is held back. `subType` is the one known before. */
  readonly hold: (
    recording: OfficialRecording,
    subType: string | undefined,
  ) => HeldReference;
  /** The event for a recording that no callback explains, or `undefined` when a rule drops it. */
  readonly publish: (
    recording: OfficialRecording,
    subType: string | undefined,
  ) => EventDraft | undefined;
  /** The same for a held one that this read does not list. */
  readonly publishHeld: (recording: HeldRecording) => EventDraft | undefined;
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

type Outcome =
  "event" | "published" | "matched" | "ambiguous" | "dropped" | "held";

interface Observation {
  readonly sourceKey: string;
  readonly source: "callback" | "history";
  readonly outcome: Outcome;
  readonly startedAt: number;
  readonly endedAt: number;
  readonly lens: string | undefined;
  /** The event it became, or that a held recording would become. */
  readonly eventId?: string | undefined;
  /** Of a held recording only. */
  readonly subType?: string | undefined;
}

interface Scope {
  readonly routeKey: string;
  readonly kind: RecordingKind;
}

type NewObservation = Observation & Scope;

/** A recording that has no event and no explanation yet: listed by the scan, or held before. */
interface OpenRecording {
  readonly recording: Omit<OfficialRecording, "sourceId">;
  /** It was reported as unclear already. */
  readonly isTold: boolean;
  /** What to keep while it is held. A recording the scan does not list has kept it already. */
  readonly hold?: () => HeldReference;
  readonly publish: () => EventDraft | undefined;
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
  "held",
]);
const COLUMNS =
  "source_key, source, outcome, started_at, ended_at, lens, event_id, sub_type";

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
      const seen = await observationOf(session, key, signal);
      // Ring can send one again that a rule dropped, after the rule is gone.
      const isWanted = seen?.outcome === "dropped" && event !== undefined;
      if (seen && !isWanted) return "known";
      const known = await evidenceAround(
        session,
        scope,
        { from: at, to: at },
        signal,
      );
      const { length: options } = recordingsFor({ key, at, lens }, known);
      const outcome = callbackOutcome(options, event);
      if (event && outcome === "event")
        await this.#publish(session, event, callback.delayed, signal);
      await insertObservation(
        session,
        {
          ...scope,
          sourceKey: key,
          source: "callback",
          outcome,
          startedAt: at,
          endedAt: at,
          lens,
          eventId: outcome === "event" ? event?.eventId : undefined,
        },
        signal,
      );
      return outcome === "event" ? "written" : outcome;
    };
    return this.#guard(signal, NOT_WRITTEN, () =>
      this.#layer.transaction(work, signal),
    );
  }

  /** Records a history read: what it publishes, what it matches and how far it came. */
  async storeScan(
    scan: HistoryScan,
    signal: AbortSignal,
  ): Promise<ScanOutcome> {
    const scope = {
      routeKey: keyOf(routeParts(scan.route)),
      kind: scan.kind,
    };
    const work = async (session: SqlSession) => {
      const found = await openRecordings(session, scan, scope, signal);
      const settled = await this.#settle(
        session,
        scan,
        scope,
        found.open,
        signal,
      );
      const lost = await lostToLens(session, scope, found.renamed, signal);
      const outcome = { ...settled, ambiguous: settled.ambiguous + lost };
      const unclear = outcome.ambiguous > 0 ? scan.unclear() : undefined;
      for (const report of [scan.gap, unclear])
        if (report) await insertReport(session, report, this.#now(), signal);
      await saveProgress(session, { ...scope, at: scan.scannedTo }, signal);
      return outcome;
    };
    return this.#guard(signal, NOT_WRITTEN, async () => {
      // On its own, so that it stays when the rest cannot be kept.
      await this.#layer.transaction(
        (session) => keepOut(session, scan, scope, signal),
        signal,
      );
      return this.#layer.transaction(work, signal);
    });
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

  /**
   * Notes from when this camera's history is wanted, if nothing is noted yet. A first read that
   * fails then leaves a gap that a later one can see.
   */
  async startAt(
    route: RecordingRoute,
    kind: RecordingKind,
    at: number,
    signal: AbortSignal,
  ): Promise<void> {
    const progress = { routeKey: keyOf(routeParts(route)), kind, at };
    await this.#guard(signal, NOT_WRITTEN, () =>
      this.#layer.run(
        statement(
          "INSERT INTO official_history_progress (route_key, kind, scanned_to) VALUES (@routeKey, @kind, @at) ON CONFLICT (route_key, kind) DO NOTHING",
          progress,
        ),
        signal,
      ),
    );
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
    for (const [key, { recording, isTold, hold, publish }] of open) {
      const current = present(recordings.get(key));
      const save = (outcome: Outcome, kept: Partial<HeldReference> = {}) =>
        insertObservation(
          session,
          {
            ...{ ...scope, ...observed(key, recording), outcome },
            ...{ eventId: kept.eventId, subType: kept.subType },
          },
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
        if (hold && !isTold) {
          const reference = hold();
          reference.remember();
          await save("held", reference);
        }
        counts.held += 1;
        heldSince = Math.min(heldSince ?? Infinity, recording.startedAt);
      } else if (verdict === "unclear") {
        if (isTold) continue;
        await save("ambiguous");
        counts.ambiguous += 1;
      } else {
        const event = publish();
        if (event === undefined) {
          await save("dropped");
          recordings.delete(key);
          counts.dropped += 1;
          continue;
        }
        await openBatch(session, signal);
        await this.#publish(session, event, false, signal);
        await save("published", { eventId: event.eventId });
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

// `options` is the number of published recordings that can stand for the callback.
function callbackOutcome(options: number, event: EventDraft | undefined) {
  if (options === 1) return "matched";
  if (options > 1) return "ambiguous";
  return event ? "event" : "dropped";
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

function historyKey({ route, kind }: HistoryScan, sourceId: string): string {
  return keyOf([...routeParts(route), "history", kind, sourceId]);
}

// A recording from before the pairing or the account link is never used, not even its later part.
// Ring can list it with a later start afterwards, so it stays known as dropped (K7, K18).
async function keepOut(
  session: SqlSession,
  scan: HistoryScan,
  scope: Scope,
  signal: AbortSignal,
): Promise<void> {
  for (const item of widest(scan.recordings)) {
    if (item.startedAt >= scan.activeSince) continue;
    const key = historyKey(scan, item.sourceId);
    if (await observationOf(session, key, signal))
      await updateRecording(session, key, item, signal);
    else
      await insertObservation(
        session,
        {
          ...scope,
          ...observed(key, item),
          ...{ outcome: "dropped", eventId: undefined },
        },
        signal,
      );
  }
}

/** What a scan has to decide about. */
interface Found {
  readonly open: ReadonlyMap<string, OpenRecording>;
  /** Published recordings that Ring has now given a lens. */
  readonly renamed: readonly OfficialRecording[];
}

// The scan's recordings without an event or an explanation, and the held ones it does not list.
// One seen before keeps the widest interval that Ring gave it, because pre-roll video can move a
// recording's start (K18). When Ring names a lens only now, an explanation has to be found again.
async function openRecordings(
  session: SqlSession,
  scan: HistoryScan,
  scope: Scope,
  signal: AbortSignal,
): Promise<Found> {
  await dropEarlier(session, scope, scan.activeSince, signal);
  const open = new Map<string, OpenRecording>();
  const renamed: OfficialRecording[] = [];
  const listed = new Set<string>();
  for (const item of widest(scan.recordings)) {
    const key = historyKey(scan, item.sourceId);
    listed.add(key);
    const seen = await observationOf(session, key, signal);
    if (seen) await updateRecording(session, key, item, signal);
    const recording = seen ? widerOf(item, seen) : item;
    if (recording.startedAt < scan.activeSince) continue;
    const isRenamed = seen !== undefined && recording.lens !== seen.lens;
    if (isRenamed && seen.outcome === "published") renamed.push(recording);
    if (seen && !isOpen(seen, isRenamed)) continue;
    open.set(key, {
      recording,
      isTold: seen?.outcome === "ambiguous",
      hold: () => scan.hold(recording, seen?.subType),
      publish: () => scan.publish(recording, seen?.subType),
    });
  }
  for (const held of await heldRecordings(session, scope, signal)) {
    const { sourceKey, eventId, startedAt, endedAt, lens, subType } = held;
    if (listed.has(sourceKey)) continue;
    const recording = { startedAt, endedAt, lens };
    open.set(sourceKey, {
      recording,
      isTold: false,
      publish: () =>
        scan.publishHeld({ ...recording, eventId: present(eventId), subType }),
    });
  }
  return { open, renamed };
}

function isOpen({ outcome }: Observation, isRenamed: boolean): boolean {
  return (
    outcome === "ambiguous" ||
    outcome === "held" ||
    (outcome === "matched" && isRenamed)
  );
}

// A held recording from before the pairing or the account link is never used (K7).
async function dropEarlier(
  session: SqlSession,
  { routeKey, kind }: Scope,
  activeSince: number,
  signal: AbortSignal,
): Promise<void> {
  await session.run(
    statement(
      `UPDATE source_observation SET outcome = 'dropped'
       WHERE route_key = @routeKey AND kind = @kind AND outcome = 'held' AND started_at < @activeSince`,
      { routeKey, kind, activeSince },
    ),
    signal,
  );
}

// How many of these published recordings no longer stand for the callback of another lens, so that
// its press has no event.
async function lostToLens(
  session: SqlSession,
  scope: Scope,
  renamed: readonly OfficialRecording[],
  signal: AbortSignal,
): Promise<number> {
  let lost = 0;
  for (const { startedAt: from, endedAt: to } of renamed)
    if (
      isPressMissing(await evidenceAround(session, scope, { from, to }, signal))
    )
      lost += 1;
  return lost;
}

// Ring's pages can list one recording twice, with two intervals.
function widest(
  recordings: readonly OfficialRecording[],
): Iterable<OfficialRecording> {
  const found = new Map<string, OfficialRecording>();
  for (const recording of recordings) {
    const { sourceId } = recording;
    const other = found.get(sourceId) ?? recording;
    found.set(sourceId, widerOf(recording, other));
  }
  return found.values();
}

function widerOf(
  recording: OfficialRecording,
  other: Omit<OfficialRecording, "sourceId">,
): OfficialRecording {
  return {
    sourceId: recording.sourceId,
    startedAt: Math.min(recording.startedAt, other.startedAt),
    endedAt: Math.max(recording.endedAt, other.endedAt),
    lens: recording.lens ?? other.lens,
  };
}

async function heldRecordings(
  session: SqlSession,
  { routeKey, kind }: Scope,
  signal: AbortSignal,
): Promise<readonly Observation[]> {
  const rows = await session.all(
    statement(
      `SELECT ${COLUMNS} FROM source_observation
       WHERE route_key = @routeKey AND kind = @kind AND outcome = 'held'
       ORDER BY started_at, source_key`,
      { routeKey, kind },
    ),
    signal,
  );
  return rows.map(observationIn);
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
// A recording that a household rule dropped says nothing about the others. A callback does: it still
// explains its own.
async function evidenceAround(
  session: SqlSession,
  { routeKey, kind }: Scope,
  span: Span,
  signal: AbortSignal,
): Promise<Evidence> {
  const query = (params: SqlParams) =>
    statement(
      `SELECT ${COLUMNS} FROM source_observation
       WHERE route_key = @routeKey AND kind = @kind
         AND (outcome <> 'dropped' OR source = 'callback')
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

// The same as the matching engine reads it. Nothing is owed for a press that a rule dropped.
function callbackIn(observation: Observation): KnownCallback {
  const { sourceKey: key, startedAt: at, lens, outcome } = observation;
  const isSent = outcome === "event" || outcome === "dropped";
  return { key, at, lens, isSent };
}

function recordingIn(observation: Observation): KnownRecording {
  const { sourceKey: key, startedAt, endedAt, lens, outcome } = observation;
  return { key, startedAt, endedAt, lens, state: stateOf(outcome) };
}

function stateOf(outcome: Outcome): KnownRecording["state"] {
  if (outcome === "published") return "published";
  return outcome === "matched" ? "explained" : "open";
}

function observed(sourceKey: string, recording: OpenRecording["recording"]) {
  const { startedAt, endedAt, lens } = recording;
  return { sourceKey, source: "history", startedAt, endedAt, lens } as const;
}

// Only a recording without an event of its own is ever saved again, once later evidence decides, and
// a dropped callback that Ring sends again.
async function insertObservation(
  session: SqlSession,
  observation: NewObservation,
  signal: AbortSignal,
): Promise<void> {
  const { lens, eventId, subType, ...fields } = observation;
  await session.run(
    statement(
      `INSERT INTO source_observation
         (source_key, source, route_key, kind, lens, started_at, ended_at, outcome, event_id, sub_type, expires_at)
       VALUES (@sourceKey, @source, @routeKey, @kind, @lens, @startedAt, @endedAt, @outcome, @eventId, @subType, @expiresAt)
       ON CONFLICT (source_key) DO UPDATE
         SET outcome = excluded.outcome, event_id = excluded.event_id, sub_type = COALESCE(excluded.sub_type, sub_type)
         WHERE outcome IN ('ambiguous', 'held', 'matched') OR (outcome = 'dropped' AND source = 'callback')`,
      {
        ...fields,
        lens: lens ?? null,
        eventId: eventId ?? null,
        subType: subType ?? null,
        expiresAt: observation.startedAt + KEPT_MS,
      },
    ),
    signal,
  );
}

// The widest interval Ring gave, and the lens it named last.
async function updateRecording(
  session: SqlSession,
  sourceKey: string,
  { startedAt, endedAt, lens }: OfficialRecording,
  signal: AbortSignal,
): Promise<void> {
  await session.run(
    statement(
      `UPDATE source_observation SET lens = COALESCE(@lens, lens),
         started_at = MIN(started_at, @startedAt), ended_at = MAX(ended_at, @endedAt)
       WHERE source_key = @sourceKey`,
      { sourceKey, startedAt, endedAt, lens: lens ?? null },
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
    eventId: textIn(row.event_id),
    subType: textIn(row.sub_type),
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
