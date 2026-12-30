// Recovery after an outage (iteration 005, R02; FR-013, FR-042): reads Ring's histories again and
// closes what it finds as one batch (contracts/connector-link.md "Recovery batches and estimated
// times").
//
// - **A pass** reads the community history for unpaired cameras and the official history for paired
//   ones, a kind at a time. It runs after each new session, every 3 minutes until 15 minutes later
//   because Ring lists some recordings late (K5), then once an hour. A failed pass runs again after
//   a growing wait.
// - **Before official recordings are stored**, the callbacks this home kept in the last day, or since
//   the start of the earliest recording read, are put through the journal again. One whose event was
//   lost between the two files is sent then, under its own ID, and none of them can come back as a
//   second press (K1, K6).
// - **The household is checked** after the reads and before anything is stored, for callbacks and
//   recordings alike (K7). One kind's failed read does not hold back the other kind.
// - **Held evidence.** A recording that ended less than 3 minutes ago may still get its callback,
//   which is live. It waits (K2). The journal keeps it, so it is sent even if Ring stops listing it.
// - **The batch ends** when a session is open with its inventory queued, every read succeeded, and
//   nothing from before the session is held. A source that keeps failing for 15 minutes, or whose
//   account link is gone, no longer holds the batch: its household gets one
//   `health.history_incomplete`, and its progress stays where it was (K4). Each unpaired camera is a
//   source of its own, so one that keeps failing does not hide another.
// - **A gap of more than 24 hours** is not read in full. The household gets the same event, written
//   together with the progress that leaves the gap behind. A read starts a little before the end of
//   the last complete one, up to an hour further back than that, so a few failed tries lose nothing.
//   The time counts from the first try, also when it failed.
// - **A crash between the two files.** A recording's private reference is saved before the outbox
//   knows the recording. So each read also takes the references saved around its time, whether or
//   not Ring still lists them (K6).
import { createHash } from "node:crypto";
import type { Clock } from "../../../utilities/clock/index.ts";
import type { Logger } from "../../../utilities/logging/index.ts";
import { OutboxStoreError } from "../../access/outbox-store/index.ts";
import type {
  BatchReport,
  EventDraft,
  HeldRecording,
  HeldReference,
  OfficialRecording,
  OutboxStore,
  RecordingKind,
} from "../../access/outbox-store/index.ts";
import { historyEventId, onlyLens } from "../../access/ring-partner/index.ts";
import type {
  CameraPair,
  PairedCameraLink,
  PairedHistory,
  RecordingRead,
} from "../../access/ring-partner/index.ts";
import { eventBody } from "./event-body.ts";
import type { NormalizedEvent } from "../../engines/normalize/index.ts";
import type { HomeView } from "./home-view.ts";
import { pairedCamera, pairedEvent } from "./paired-event.ts";
import type { PairedCamera } from "./paired-event.ts";
import type { RuleHistory } from "./rule-history.ts";
import type { EventRule } from "../../../utilities/config/index.ts";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
/** How far back any history is read (FR-042). */
export const HISTORY_WINDOW_MS = 24 * HOUR_MS;
/** How much older than the window a read may start, so that nothing falls between two reads [P]. */
const RETRY_REACH_MS = HOUR_MS;
/** How much of what was read already is read again, for recordings Ring listed late (K5) [P]. */
export const HISTORY_OVERLAP_MS = 15 * MINUTE_MS;
/** How long after its end a recording may still get its callback (K2, K9) [P]. */
export const CALLBACK_LIVE_FOR_MS = 3 * MINUTE_MS;
/** The longest recording expected. One that began this long before a read may belong to it [P]. */
const LONGEST_RECORDING_MS = HOUR_MS;
/**
 * How far Ring's clock may be ahead of the home's [P]. A recording that ends later is not one, and
 * one that starts this soon after a pairing or an account link may be from before it.
 */
const CLOCK_TOLERANCE_MS = MINUTE_MS;
/** How long the community history leaves a press to its push, which is told as live [P]. */
export const PUSH_EXPECTED_FOR_MS = 15 * MINUTE_MS;
/** Reads repeat this often until this long after a session opened (K5) [P]. */
const FOLLOW_UP_EVERY_MS = 3 * MINUTE_MS;
const FOLLOW_UP_FOR_MS = 15 * MINUTE_MS;
/** After this long, a source that keeps failing is reported and no longer waited for (K4) [P]. */
const GIVE_UP_AFTER_MS = 15 * MINUTE_MS;
const KINDS: readonly RecordingKind[] = ["ding", "motion"];
const INVENTORY = "inventory";
const COMMUNITY = "community";
const COMMUNITY_CAMERA = "community-camera:";

/** What a read of one source gave: `gone` when no account link is left to read it with. */
type SourceState = "read" | "failed" | "gone";

/** What the community history's read gave, and the cameras it did not cover. */
export interface CommunityRead {
  readonly state: "read" | "failed" | "outbox_unavailable";
  readonly missedCameras: readonly {
    readonly cameraId: string;
    /** The camera's household, when the home's inventory names it. */
    readonly locationId: string | undefined;
  }[];
  /** When a press that was left to its push may be told from this history. */
  readonly readAgainAt?: number | undefined;
}

/** What recovery needs from Ingest. */
export interface RecoveryParts {
  readonly pairs: readonly CameraPair[];
  readonly pairedHistory: PairedHistory | undefined;
  readonly outbox: OutboxStore;
  readonly clock: Clock;
  readonly logger: Logger;
  readonly view: () => HomeView | undefined;
  /** Whether the household rules keep an event: the current ones, or those given. */
  readonly keeps: (
    event: NormalizedEvent,
    rules?: readonly EventRule[],
  ) => boolean;
  readonly ruleHistory: RuleHistory;
  readonly count: (code: string) => void;
  /** Runs work on the outbox in its turn. */
  readonly step: <T>(work: () => Promise<T>) => Promise<T>;
  /** Reads the community history and queues what it finds. */
  readonly readCommunity: (signal: AbortSignal) => Promise<CommunityRead>;
  /** When the regular read of the community history is due, whatever else happens. */
  readonly communityDueAt: () => number;
  /** Whether a session is open and ready to be sent to. */
  readonly isSessionOpen: () => boolean;
  /** Whether this session's inventory is in the outbox, before the marker (K13). */
  readonly isInventoryQueued: () => boolean;
}

/** The account link changed while its history was read. */
class LinkChangedError extends Error {
  constructor() {
    super("The account link changed during the read.");
    this.name = "LinkChangedError";
  }
}

/** The home stopped listing the camera while its history was read. */
class CameraUnknownError extends Error {
  constructor() {
    super("The home does not list the camera.");
    this.name = "CameraUnknownError";
  }
}

/** What a report about incomplete history needs. */
export interface ReportParts {
  readonly clock: Clock;
  readonly logger: Logger;
  readonly keeps: (event: NormalizedEvent) => boolean;
}

/**
 * The household's event for history that could not be read. A shared household's rules may refuse
 * it; the log has it in any case. The ID holds a hash, because a household's ID can be as long as
 * the whole ID may be.
 */
export function incompleteHistoryReport(
  household: string,
  { clock, keeps, logger }: ReportParts,
): BatchReport | undefined {
  logger.warn("recovery_history_incomplete", { location_id: household });
  const now = clock.now();
  const event = {
    event_id: "",
    location_id: household,
    kind: "health.history_incomplete",
    occurred_at: now,
    summary:
      "Ring's recording history could not be read in full. A doorbell press or a motion may be missing.",
  };
  if (!keeps(event)) return undefined;
  const hash = createHash("sha256").update(household).digest("hex");
  return (batchId) => {
    const eventId = `history-incomplete-${batchId}-${hash}`;
    return { eventId, body: eventBody({ ...event, event_id: eventId }, now) };
  };
}

/** The home's recovery passes. One per connector process. */
export class Recovery {
  readonly #parts: RecoveryParts;
  readonly #startedAt: number;
  // Since when each pairing has been in force, in the order of the pairs.
  #inForce: readonly number[] | undefined;
  #dueAt = Number.NEGATIVE_INFINITY;
  #sessionOpenedAt: number | undefined;
  // Failed passes in a row, for the growing wait.
  #failedPasses = 0;
  // Since when each source has failed with a session open; `undefined` until it did.
  readonly #failingSince = new Map<string, number | undefined>();
  readonly #givenUp = new Set<string>();
  // When each paired camera's history was first wanted.
  readonly #firstTried = new Map<string, number>();
  // The households whose missing history the batch's end must report, by source.
  readonly #incomplete = new Map<string, readonly string[]>();

  constructor(parts: RecoveryParts) {
    this.#parts = parts;
    this.#startedAt = parts.clock.now();
  }

  /** A session opened: what the gap lost is read at the next check. */
  sessionOpened(): void {
    this.#sessionOpenedAt = this.#parts.clock.now();
    this.#dueAt = this.#sessionOpenedAt;
    this.#failedPasses = 0;
  }

  /** A delayed callback opened a batch outside a pass. The next check ends it. */
  batchOpened(): void {
    this.#dueAt = Math.min(this.#dueAt, this.#parts.clock.now());
  }

  /** The scheduler's check, each minute. Resolves true when a pass ran. */
  async runIfDue(signal: AbortSignal): Promise<boolean> {
    const { clock, outbox, step } = this.#parts;
    const dueAt = Math.min(this.#dueAt, this.#parts.communityDueAt());
    if (clock.now() < dueAt) return false;
    // What happens during the pass can make the next one due sooner.
    this.#dueAt = clock.now() + HOUR_MS;
    try {
      await step(() => outbox.openRecoveryBatch(signal));
      const isHeld = await this.#read(signal);
      await this.#endBatch(isHeld, signal);
      await step(() => outbox.forgetExpiredObservations(signal));
    } catch (error) {
      signal.throwIfAborted();
      this.#dueIn(MINUTE_MS);
      if (!(error instanceof OutboxStoreError)) throw error;
      this.#fail("recovery_not_kept", "outbox_unavailable", error);
    }
    return true;
  }

  // Reads every source. Resolves true when evidence from before the session is held back.
  async #read(signal: AbortSignal): Promise<boolean> {
    const { ruleHistory, step } = this.#parts;
    await step(() => ruleHistory.load(signal));
    const inForce = await this.notePairings(signal);
    const community = await this.#parts.readCommunity(signal);
    if (community.state === "outbox_unavailable")
      throw new OutboxStoreError("unavailable", "The events were not kept.");
    this.#settleCommunity(community);
    this.#dueAt = Math.min(this.#dueAt, community.readAgainAt ?? Infinity);
    let isHeld = false;
    if (this.#parts.pairedHistory) {
      for (const [n, pair] of this.#parts.pairs.entries()) {
        const since = inForce[n] ?? this.#startedAt;
        const camera = await this.#readPaired(pair, since, signal);
        this.#settle(pair.deviceId, camera.state, [pair.locationId]);
        isHeld ||= camera.isHeld;
      }
    }
    return isHeld;
  }

  /**
   * Notes the pairings this process runs with, and gives since when each is in force. Ingest calls it
   * before it takes the first event, so that a run which ends before its first pass counts too. The
   * pairings do not change while the process runs.
   */
  async notePairings(signal: AbortSignal): Promise<readonly number[]> {
    const { pairs, outbox, step } = this.#parts;
    const named = pairs.map((pair) => ({
      camera: [
        ...[pair.accountId, pair.ringHouseholdId, pair.ringDeviceId],
        ...[pair.locationId, pair.deviceId],
      ],
      activeFrom: Date.parse(pair.activeFrom),
    }));
    this.#inForce ??= await step(() =>
      outbox.pairingsInForce(named, this.#startedAt, signal),
    );
    return this.#inForce;
  }

  // Each camera the read missed is a source of its own. Without any, a failure is the whole read's.
  #settleCommunity({ state, missedCameras }: CommunityRead): void {
    const missed = new Map(
      missedCameras.map(({ cameraId, locationId }) => [
        COMMUNITY_CAMERA + cameraId,
        locationId === undefined ? [] : [locationId],
      ]),
    );
    for (const source of [...this.#failingSince.keys()])
      if (source.startsWith(COMMUNITY_CAMERA) && !missed.has(source))
        this.#settle(source, "read", []);
    const isRead = state === "read" || missed.size > 0;
    this.#settle(COMMUNITY, isRead ? "read" : "failed", []);
    for (const [source, households] of missed)
      this.#settle(source, "failed", households);
  }

  // Remembers how a source did, and gives up on one that failed for too long. Failures without a
  // session do not count towards that: the home's own network may be down, and the batch waits for
  // a session in any case.
  #settle(
    source: string,
    state: SourceState,
    households: readonly string[],
  ): void {
    if (state === "read") {
      this.#failingSince.delete(source);
      this.#givenUp.delete(source);
      this.#incomplete.delete(source);
      return;
    }
    const now = this.#parts.clock.now();
    const since = this.#parts.isSessionOpen()
      ? (this.#failingSince.get(source) ?? now)
      : undefined;
    this.#failingSince.set(source, since);
    if (this.#givenUp.has(source)) return;
    if (state === "failed" && now - (since ?? now) < GIVE_UP_AFTER_MS) return;
    this.#givenUp.add(source);
    this.#incomplete.set(source, households);
  }

  async #endBatch(isHeld: boolean, signal: AbortSignal): Promise<void> {
    const { clock, outbox, step } = this.#parts;
    const isOpen = this.#parts.isSessionOpen();
    if (isOpen) {
      const isQueued = this.#parts.isInventoryQueued();
      this.#settle(INVENTORY, isQueued ? "read" : "failed", []);
    }
    const failing = [...this.#failingSince.keys()];
    const waitedFor = failing.filter((source) => !this.#givenUp.has(source));
    const mustWait = isHeld || waitedFor.length > 0;
    // A growing wait must not step over the time to give up.
    for (const source of waitedFor) {
      const since = this.#failingSince.get(source);
      if (since !== undefined)
        this.#dueAt = Math.min(this.#dueAt, since + GIVE_UP_AFTER_MS);
    }
    this.#failedPasses = failing.length === 0 ? 0 : this.#failedPasses + 1;
    if (failing.length > 0)
      this.#dueIn(Math.min(MINUTE_MS * 2 ** (this.#failedPasses - 1), HOUR_MS));
    if (!isOpen) return;
    if (mustWait) {
      if (isHeld) this.#dueIn(MINUTE_MS);
      return;
    }
    const households = new Set([...this.#incomplete.values()].flat());
    const reports = [...households].flatMap(
      (id) => incompleteHistoryReport(id, this.#parts) ?? [],
    );
    await step(() => outbox.endRecoveryBatch(reports, signal));
    this.#incomplete.clear();
    const openedAt = this.#sessionOpenedAt ?? Number.NEGATIVE_INFINITY;
    if (clock.now() - openedAt < FOLLOW_UP_FOR_MS)
      this.#dueIn(FOLLOW_UP_EVERY_MS);
  }

  // One paired camera. Everything is read first, then checked, then stored: its kept callbacks
  // before its recordings.
  async #readPaired(
    pair: CameraPair,
    inForceSince: number,
    signal: AbortSignal,
  ): Promise<{ state: SourceState; isHeld: boolean }> {
    const { pairedHistory, view } = this.#parts;
    const failed = { state: "failed", isHeld: false } as const;
    if (!pairedHistory) return failed;
    const firstTried =
      this.#firstTried.get(pair.deviceId) ?? this.#parts.clock.now();
    this.#firstTried.set(pair.deviceId, firstTried);
    if (!pairedCamera(view(), pair)) {
      this.#fail(
        "recovery_history_not_read",
        "camera_unknown",
        undefined,
        pair,
      );
      return failed;
    }
    try {
      const found = await pairedHistory(pair, signal);
      if (!found) return { state: "gone", isHeld: false };
      // Before that, the community history or an earlier account link answered for the camera. Both
      // times are the home's, and a press has Ring's.
      const answersSince = Math.max(found.route.linkedAt, inForceSince);
      const activeSince = Math.max(
        found.activeSince,
        answersSince + CLOCK_TOLERANCE_MS,
      );
      const link = { ...found, activeSince };
      const startedAt = this.#parts.clock.now();
      const floor = Math.max(link.activeSince, startedAt - HISTORY_WINDOW_MS);
      const from = Math.max(link.activeSince, firstTried - HISTORY_WINDOW_MS);
      const reads: KindRead[] = [];
      for (const kind of KINDS) {
        const wanted = { kind, floor, from };
        const read = await this.#tryKind(pair, link, wanted, signal);
        if (read) reads.push(read);
      }
      // Asked after the reads, so a camera that moved meanwhile gives nothing (K7).
      if (!(await link.isInHousehold(signal)))
        return { state: "gone", isHeld: false };
      const starts = reads.flatMap(({ found }) =>
        found.recordings.map((recording) => recording.startedAt),
      );
      // As far back as any read above can reach, so that no saved callback falls in between.
      const reach = Math.min(floor - RETRY_REACH_MS, ...starts);
      await this.#reconcile(pair, link, reach, signal);
      const held: boolean[] = [];
      for (const read of reads)
        held.push(await this.#keep(pair, link, { ...read, startedAt }, signal));
      const complete = reads.filter(({ found }) => found.isComplete);
      return {
        state: complete.length === KINDS.length ? "read" : "failed",
        isHeld: held.includes(true),
      };
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof OutboxStoreError) throw error;
      this.#fail("recovery_history_not_read", "ring_unavailable", error, pair);
      return failed;
    }
  }

  // One kind's read, or nothing when Ring did not give it.
  async #tryKind(
    pair: CameraPair,
    link: PairedCameraLink,
    wanted: KindWanted,
    signal: AbortSignal,
  ): Promise<KindRead | undefined> {
    try {
      const read = await this.#readKind(link, wanted, signal);
      const { failure } = read.found;
      if (failure)
        this.#fail(
          "recovery_history_not_read",
          "ring_unavailable",
          failure,
          pair,
        );
      return read;
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof OutboxStoreError) throw error;
      this.#fail("recovery_history_not_read", "ring_unavailable", error, pair);
      return undefined;
    }
  }

  async #readKind(
    link: PairedCameraLink,
    { kind, floor, from }: KindWanted,
    signal: AbortSignal,
  ): Promise<KindRead> {
    const { clock, outbox, step } = this.#parts;
    const { recordings: journal } = outbox;
    // Noted as if a read had ended there, so that this one and its retries begin at `from`.
    const start = from + HISTORY_OVERLAP_MS;
    await step(() => journal.startAt(link.route, kind, start, signal));
    const previous =
      (await journal.scannedTo(link.route, kind, signal)) ?? start;
    const wanted = Math.max(link.activeSince, previous - HISTORY_OVERLAP_MS);
    const isGap = wanted < floor - RETRY_REACH_MS;
    const since = isGap ? floor : wanted;
    const read = await link.recordings(kind, since, signal);
    // A read cut off by a stop is no failure of Ring's.
    signal.throwIfAborted();
    const latest = clock.now() + CLOCK_TOLERANCE_MS;
    const past = read.recordings.filter(({ endedAt }) => endedAt <= latest);
    const isComplete =
      read.isComplete && past.length === read.recordings.length;
    const reach = since - LONGEST_RECORDING_MS;
    const saved = link.remembered(kind, reach);
    // Ring may list these with a later start next time. The journal keeps them out for good (K7).
    const early = read.starts
      .filter(({ startedAt: at }) => at >= reach && at < link.activeSince)
      .map((start) => ({ ...start, endedAt: start.startedAt }));
    // What Ring lists now comes last, so it counts where the two differ.
    const recordings = [...early, ...saved, ...past];
    const found = { ...read, recordings, isComplete };
    return { kind, since, previous, isGap, found };
  }

  // Stores what one read found. Resolves true when a recording from before the session is held.
  async #keep(
    pair: CameraPair,
    link: PairedCameraLink,
    read: KindRead & { readonly startedAt: number },
    signal: AbortSignal,
  ): Promise<boolean> {
    const { outbox, step, count, logger } = this.#parts;
    const { kind, found, startedAt } = read;
    // The journal never uses one from before the link or the pairing, not even its later part.
    const { recordings } = found;
    // A running recording is read again when it has ended, unless it began before all that is read.
    const running = found.runningSince ?? startedAt;
    const readTo =
      running < read.since ? startedAt : Math.min(startedAt, running);
    const subTypes = new Map(
      recordings
        .filter(({ subType }) => subType !== undefined)
        .map(({ sourceId, subType }) => [sourceId, subType]),
    );
    const referenceTo = (
      recording: OfficialRecording,
      knownSubType: string | undefined,
    ) => {
      const subType = subTypes.get(recording.sourceId) ?? knownSubType;
      return this.#reference(link, { ...recording, kind, subType });
    };
    const kept = await step(() =>
      outbox.recordings.storeScan(
        {
          route: link.route,
          kind,
          recordings,
          // An incomplete read moves nothing.
          scannedTo: found.isComplete ? readTo : read.previous,
          gap:
            found.isComplete && read.isGap
              ? incompleteHistoryReport(pair.locationId, this.#parts)
              : undefined,
          unclear: () => incompleteHistoryReport(pair.locationId, this.#parts),
          holdAfter: startedAt - CALLBACK_LIVE_FOR_MS,
          activeSince: link.activeSince,
          hold: referenceTo,
          publish: (recording, knownSubType) => {
            const reference = referenceTo(recording, knownSubType);
            const { eventId, subType, remember } = reference;
            const held = { ...recording, kind, eventId, subType };
            return this.#draft(pair, link, held, remember);
          },
          publishHeld: (held) =>
            this.#draft(pair, link, { ...held, kind }, () => undefined),
        },
        signal,
      ),
    );
    for (let n = 0; n < kept.dropped; n += 1) count("history_dropped");
    if (kept.ambiguous > 0) count("history_ambiguous");
    if (kept.published + kept.matched + kept.ambiguous + kept.dropped > 0)
      logger.info("recovery_history_read", {
        device_id: pair.deviceId,
        kind,
        recovered: kept.published,
        matched: kept.matched,
        unmatched: kept.ambiguous,
      });
    const openedAt = this.#sessionOpenedAt ?? startedAt;
    return kept.heldSince !== undefined && kept.heldSince < openedAt;
  }

  // The event ID of a recording, and what saves its private reference in the sealed file.
  #reference(link: PairedCameraLink, recording: TypedRecording): HeldReference {
    const { kind, sourceId, startedAt, endedAt, subType, lens } = recording;
    const reference = {
      ...link.route,
      ...{ kind, eventId: sourceId, time: startedAt, endedAt, lens, subType },
    };
    return {
      eventId: historyEventId(reference),
      subType,
      remember: () => {
        if (!link.isCurrent()) throw new LinkChangedError();
        link.remember(reference);
      },
    };
  }

  // The event for a recording that no callback explains, or nothing when a household rule drops
  // it. Runs inside the outbox's transaction, so everything is checked as the event is kept (K7).
  #draft(
    pair: CameraPair,
    link: PairedCameraLink,
    recording: HeldRecording & { readonly kind: RecordingKind },
    remember: () => void,
  ): EventDraft | undefined {
    if (!link.isCurrent()) throw new LinkChangedError();
    const { clock, keeps } = this.#parts;
    const { eventId, kind, startedAt: at, subType } = recording;
    const evidence = { eventId, kind, at, subType, recording };
    const event = pairedEvent(this.#camera(pair), evidence);
    // The rules of its own time count too. The press is somewhere in the recording, and Ring's
    // clock can be ahead of the home's.
    const earlier = this.#parts.ruleHistory.between(
      at - CLOCK_TOLERANCE_MS,
      recording.endedAt,
    );
    if (!keeps(event) || earlier.some((rules) => !keeps(event, rules)))
      return undefined;
    const body = eventBody(event, clock.now(), true);
    return { eventId, body, remember };
  }

  // Puts the kept callbacks through the journal again. It knows nearly all of them already.
  async #reconcile(
    pair: CameraPair,
    link: PairedCameraLink,
    since: number,
    signal: AbortSignal,
  ): Promise<void> {
    const { clock, keeps, outbox, step } = this.#parts;
    for (const { eventId, reference } of link.callbacks(since)) {
      const { kind, time, subType, components } = reference;
      const evidence = { eventId, kind, at: time, subType };
      const event = pairedEvent(this.#camera(pair), evidence);
      if (!keeps(event)) continue;
      const now = clock.now();
      const outcome = await step(() =>
        outbox.recordings.storeCallback(
          {
            route: link.route,
            kind,
            sourceId: reference.eventId,
            at: time,
            lens: onlyLens(components),
            delayed: now - time > CALLBACK_LIVE_FOR_MS,
            event: {
              eventId,
              body: eventBody(event, now),
              // Its reference is where it came from.
              remember: () => {
                if (!link.isCurrent()) throw new LinkChangedError();
              },
            },
          },
          signal,
        ),
      );
      if (outcome === "written")
        this.#parts.logger.info("recovery_callback_sent_again", {
          event_id: eventId,
        });
    }
  }

  // A recording must not count as dropped by a rule because the camera is not listed for a while.
  #camera(pair: CameraPair): PairedCamera {
    const camera = pairedCamera(this.#parts.view(), pair);
    if (!camera) throw new CameraUnknownError();
    return camera;
  }

  #dueIn(ms: number): void {
    this.#dueAt = Math.min(this.#dueAt, this.#parts.clock.now() + ms);
  }

  #fail(message: string, code: string, error: unknown, pair?: CameraPair) {
    this.#parts.count(code);
    this.#parts.logger.warn(
      message,
      { error_code: code, ...(pair && { device_id: pair.deviceId }) },
      error,
    );
  }
}

type TypedRecording = OfficialRecording & {
  readonly kind: RecordingKind;
  readonly subType: string | undefined;
};

/** The read wanted of one kind. */
interface KindWanted {
  readonly kind: RecordingKind;
  /** Nothing older is asked for now. */
  readonly floor: number;
  /** What was wanted at the first try. */
  readonly from: number;
}

/** One kind's read, with where it started and how far the last complete one came. */
interface KindRead {
  readonly kind: RecordingKind;
  readonly since: number;
  readonly previous: number;
  /** What passed since the last complete read is more than this one could cover. */
  readonly isGap: boolean;
  readonly found: RecordingRead;
}
