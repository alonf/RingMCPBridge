// The Ring Adapter over ring-client-api (CP-07, T013): the home connector's only way to Ring.
// - Every call goes through the shared gate (one at a time, backoff, the circuit) with a deadline,
//   because ring-client-api retries a missing answer on its own, without end.
// - That retry cannot be cancelled, so a call the adapter gave up on can still be reaching Ring.
//   The next library call waits for it, within its own deadline, and is never started beside it:
//   at most one library call runs at a time, however long Ring is down (FR-026, FR-042).
// - Its failures become `RingAdapterError` with the bridge's own words; its data becomes the
//   port's plain entries (ring-mapping.ts). Nothing of ring-client-api crosses the port.
// - ring-client-api keeps the locations and their cameras from its first read. Alarm devices stay
//   current through its websocket; cameras are refreshed from Ring on each device read.
// - An alarm device added or removed in Ring shows when Ring next sends its hub's device list, on a
//   (re)connect of the live connection: it is reported as a change of the location's device list,
//   and a removed device is no longer read or watched (alarm-devices.ts, DRIFT-001-41).
// - A lost session stays lost: calls are refused until the owner signs in again and the connector
//   restarts. A call already queued when it is lost is refused when its turn comes, and no later
//   outcome changes the status back.
// - Ring counts as unavailable while calls to it fail, or while a hub's live connection has stayed
//   closed past a grace, so an outage shows with no read running (the owner's choice (c)+(a),
//   DRIFT-001-35, SC-005). While calls fail, the profile is asked once a minute, a request that
//   reaches Ring, so the status comes back to `ok` without waiting for a read. Both are needed for
//   `ok`: a probe that gets through does not hide a connection still closed.
// - A rotated refresh token is saved at once through `saveRefreshToken` (the Secrets File's
//   update, wired by the Host).
// - Rooms (DRIFT-001-80): each read asks each hub with alarm devices for its room list, which the
//   library waits for with no limit. The adapter waits `ROOM_LIST_WAIT_MS`, well inside a call's
//   deadline, so a hub that never answers frees the one library call and counts as no failure; it
//   is not asked again until the location's device list changes. A hub that does not answer, or
//   answers with no list, keeps the rooms it gave before; a device change carries its room too.
import {
  cameraEventsEnabled,
  type EventRule,
} from "../../../utilities/config/index.ts";
import type { Cancel, Clock } from "../../../utilities/clock/index.ts";
import type { Logger } from "../../../utilities/logging/index.ts";
import { Secret } from "../../../utilities/security/index.ts";
import { AlarmDevices } from "./alarm-devices.ts";
import { armPanel } from "./arm-panel.ts";
import { HubSessions } from "./hub-sessions.ts";
import { RING_CALL_LIMITS } from "./call-limits.ts";
import type { RingCallGate, RingCallPriority } from "./call-limits.ts";
import { HistoryProgress } from "./history-progress.ts";
import { RingAdapterError } from "./ring-adapter-error.ts";
import type {
  RingClient,
  RingClientCamera,
  RingClientCameraEvents,
  RingClientDevice,
  RingClientDeviceData,
  RingClientLocation,
} from "./ring-client.ts";
import { ringFailure, sessionLost } from "./ring-failure.ts";
import {
  alarmModeOf,
  cameraEntry,
  deviceEntry,
  historyEntry,
  locationEntry,
  panelEntry,
} from "./ring-mapping.ts";
import type {
  RingChange,
  RingDevice,
  RingLocation,
  RingHistoryEntry,
  CameraHousehold,
  HistoryStart,
  WantedHistory,
  RingHistoryPort,
  RingHistoryRead,
  RingPort,
  RingPush,
  RingPushPort,
  RingSessionStatus,
  StopWatching,
} from "./ring-port.ts";
import { readRoomList } from "./room-lists.ts";

/** How long one Ring call may take before it counts as Ring unavailable. */
export const RING_CALL_TIMEOUT_MS = 30_000;
/**
 * How long a hub's room list is waited for [P]: a third of a call's deadline, so a hub that never
 * answers ends its call before the deadline would count it as Ring unavailable.
 */
export const ROOM_LIST_WAIT_MS = RING_CALL_TIMEOUT_MS / 3;
/**
 * How long a hub's live connection may stay closed before Ring counts as unavailable [P]: longer
 * than the library's routine reconnect of a second or two, and, with the 15 s heartbeat, well
 * within SC-005's 2 minutes.
 */
export const RING_CONNECTION_GRACE_MS = 30_000;
/**
 * How long a hub's live connection may stay counted closed, while no call to Ring fails, before the
 * adapter reports it stuck: the owner's choice (y), DRIFT-001-35. The library makes no further
 * attempt once its reconnect's ticket request fails, so only a restart brings it back.
 */
export const RING_CONNECTION_STUCK_MS = 5 * 60_000;
/** How often Ring is asked again while calls to it fail: the gate's probe, so the circuit admits it. */
export const RING_RECOVERY_PROBE_MS = RING_CALL_LIMITS.circuit.probeIntervalMs;

const SECURITY_PANEL = "security-panel";

/** How many history events one page asks for, and how many pages one camera is read for. */
const HISTORY_PAGE_SIZE = 50;
const HISTORY_MAX_PAGES = 20;
/**
 * An empty page can have a next one with an event. Ring does not say how a quiet camera's history
 * ends, so this many empty pages in a row count as the end [P].
 */
const EMPTY_PAGES_AT_END = 3;
/** A read the library answers from its own memory: `#call`'s `reachesRing` set to false. */
const FROM_MEMORY = false;
/** A room list's answer, or its absence, says nothing about Ring: `reachesRing` set to false. */
const CLAIMS_NOTHING = false;
/** A hub that did not answer its room-list request in time, or whose request failed. */
const NO_ROOM_LIST = Symbol("no room list");
const NO_ANSWER = "Ring did not answer in time.";
const EARLIER_CALL_RUNNING =
  "Ring has not yet answered an earlier call, so no new call was made.";

/** One camera's history. `isRead`: every needed page came, whatever could be made of its entries. */
interface CameraPagesRead extends RingHistoryRead {
  readonly isRead: boolean;
  readonly failure?: RingAdapterError;
}

/** What the adapter needs; the Host's connector wiring builds it. */
export interface RingApiAdapterOptions {
  readonly eventRules?: readonly EventRule[] | undefined;
  readonly client: RingClient;
  readonly gate: RingCallGate;
  readonly clock: Clock;
  readonly logger: Logger;
  /** Saves a rotated refresh token: the Secrets File's update. */
  readonly saveRefreshToken: (token: Secret<string>) => Promise<void>;
  readonly callTimeoutMs?: number;
  readonly connectionGraceMs?: number;
  readonly recoveryProbeMs?: number;
  /**
   * Hears, once, that a hub's live connection has stayed closed for `connectionStuckMs` past the
   * grace while no call to Ring failed. The connector restarts then (T027).
   */
  readonly onConnectionStuck?: () => void;
  readonly connectionStuckMs?: number;
}

interface Unsubscribe {
  unsubscribe(): void;
}

/** One call's deadline and abort: `end` settles the call unless it has already ended. */
interface CallBounds {
  end(settle: () => void): void;
  readonly ended: boolean;
}

/** One read's room lists: entries Ring listed, rooms read, and hubs that did not answer. */
interface RoomsRead {
  readonly listed: number;
  readonly read: number;
  readonly unanswered: number;
}

function isDevice(entry: RingDevice | undefined): entry is RingDevice {
  return entry !== undefined;
}

/** The Ring port over the owner's Ring account. */
export class RingApiAdapter implements RingPort, RingPushPort, RingHistoryPort {
  get eventRules() {
    return this.#eventRules;
  }
  updateEventRules(rules: readonly EventRule[]) {
    this.#eventRules = rules;
  }
  #eventRules: readonly EventRule[] | undefined;
  readonly #client: RingClient;
  readonly #gate: RingCallGate;
  readonly #clock: Clock;
  readonly #logger: Logger;
  readonly #saveRefreshToken: (token: Secret<string>) => Promise<void>;
  readonly #timeoutMs: number;
  readonly #graceMs: number;
  readonly #probeMs: number;
  readonly #stuckMs: number;
  readonly #onConnectionStuck: (() => void) | undefined;
  #cancelStuck: Cancel | undefined;
  #stuckReported = false;
  readonly #locations = new Map<string, RingClientLocation>();
  readonly #alarmDevices = new Map<string, AlarmDevices>();
  // Each hub's rooms as last read, by room id; and the hubs not asked again until a device-list
  // change, since they did not answer.
  readonly #rooms = new Map<string, ReadonlyMap<string, string>>();
  readonly #roomsUnanswered = new Set<string>();
  readonly #listeners = new Set<(change: RingChange) => void>();
  readonly #pushListeners = new Set<(push: RingPush) => void>();
  readonly #subscriptions: Unsubscribe[] = [];
  readonly #saving = new Set<Promise<void>>();
  // The status's inputs: calls failing, the hubs whose connection stayed closed past the grace, the
  // hubs Ring says are offline (DRIFT-001-86), and a lost session, which is final.
  #callsFailing = false;
  readonly #connectionsClosed = new Set<string>();
  readonly #hubSessions = new Map<string, HubSessions>();
  #lost = false;
  #status: RingSessionStatus = "ok";
  #cancelProbe: Cancel | undefined;
  readonly #closing = new AbortController();
  #locationList: readonly RingClientLocation[] | undefined;
  #profileId: number | undefined;
  // Settles when the last library call settles, including one the adapter gave up on; it never
  // rejects.
  #libraryIdle: Promise<void> = Promise.resolve();

  constructor(options: RingApiAdapterOptions) {
    this.#eventRules = options.eventRules;
    this.#client = options.client;
    this.#gate = options.gate;
    this.#clock = options.clock;
    this.#logger = options.logger;
    this.#saveRefreshToken = options.saveRefreshToken;
    this.#timeoutMs = options.callTimeoutMs ?? RING_CALL_TIMEOUT_MS;
    this.#graceMs = options.connectionGraceMs ?? RING_CONNECTION_GRACE_MS;
    this.#probeMs = options.recoveryProbeMs ?? RING_RECOVERY_PROBE_MS;
    this.#stuckMs = options.connectionStuckMs ?? RING_CONNECTION_STUCK_MS;
    this.#onConnectionStuck = options.onConnectionStuck;
    this.#subscriptions.push(
      options.client.onRefreshTokenUpdated.subscribe(({ newRefreshToken }) => {
        this.#saveToken(newRefreshToken);
      }),
    );
  }

  sessionStatus(): RingSessionStatus {
    return this.#status;
  }

  async locations(signal: AbortSignal): Promise<readonly RingLocation[]> {
    await this.#reachRingWhileUnavailable(signal);
    const found = await this.#knownLocations(signal);
    const profileId = await this.#profile(signal);
    const entries: RingLocation[] = [];
    for (const location of found) {
      this.#remember(location);
      const ringMode = location.hasAlarmBaseStation
        ? await this.#call(signal, () => location.getAlarmMode(), FROM_MEMORY)
        : undefined;
      entries.push(locationEntry(location, profileId, alarmModeOf(ringMode)));
    }
    return entries;
  }

  async devices(
    locationId: string,
    signal: AbortSignal,
  ): Promise<readonly RingDevice[]> {
    if (!this.#locations.has(locationId)) {
      await this.locations(signal);
    }
    const location = this.#locations.get(locationId);
    if (location === undefined) {
      return [];
    }
    const listed = await this.#call(
      signal,
      () => location.getDevices(),
      FROM_MEMORY,
    );
    const alarmDevices =
      this.#alarmDevices.get(locationId)?.current(listed) ?? listed;
    const cameras = await this.#currentCameras(location, signal);
    const roomsRead = await this.#readRooms(location, alarmDevices, signal);
    const entries = alarmDevices
      .map((device: RingClientDevice) =>
        deviceEntry(
          device.data,
          locationId,
          this.#roomOf(device.assetId, device.data),
        ),
      )
      .filter(isDevice);
    this.#logRooms(locationId, alarmDevices, roomsRead);
    return [
      ...entries,
      ...cameras.map((camera) => cameraEntry(camera, locationId)),
    ];
  }

  watch(listener: (change: RingChange) => void): StopWatching {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /**
   * Resolves once every rotated token already being saved is saved, or its failure logged. Call it
   * after `close`, which stops new ones, so a shutdown never loses a rotation.
   */
  async drained(): Promise<void> {
    await Promise.all([...this.#saving]);
  }

  watchPush(listener: (push: RingPush) => void): StopWatching {
    this.#pushListeners.add(listener);
    return () => {
      this.#pushListeners.delete(listener);
    };
  }

  /** Stops every subscription and the probe, and closes the Ring connection. */
  close(): void {
    this.#stopProbe();
    this.#cancelStuck?.();
    this.#cancelStuck = undefined;
    this.#closing.abort(new Error("The Ring Adapter is closing."));
    for (const subscription of this.#subscriptions.splice(0)) {
      subscription.unsubscribe();
    }
    this.#listeners.clear();
    this.#pushListeners.clear();
    this.#client.disconnect();
  }

  // ring-client-api builds a location's cameras once and refreshes them only through its own
  // polling, which stays off (FR-026). So each read fetches the account's devices, one call, and
  // refreshes the cameras from them as that polling would. A camera Ring no longer lists is left
  // out rather than reported from the old copy.
  async #currentCameras(
    location: RingClientLocation,
    signal: AbortSignal,
    verifyHousehold = false,
  ): Promise<readonly RingClientCamera[]> {
    if (location.cameras.length === 0) {
      return [];
    }
    const { allCameras } = await this.#call(signal, () =>
      this.#client.fetchRingDevices(),
    );
    const current = new Map(allCameras.map((data) => [data.id, data]));
    const listed: RingClientCamera[] = [];
    for (const camera of location.cameras) {
      const data = current.get(camera.id);
      if (
        data !== undefined &&
        (!verifyHousehold || data.location_id === location.id)
      ) {
        camera.updateData(data);
        listed.push(camera);
      }
    }
    return listed;
  }

  // Each hub with alarm devices is asked for its room list, one at a time through the gate, unless
  // it did not answer before. A readable answer replaces the hub's rooms, even with none; no answer
  // or an unreadable one keeps them.
  async #readRooms(
    location: RingClientLocation,
    devices: readonly RingClientDevice[],
    signal: AbortSignal,
  ): Promise<RoomsRead> {
    const counts = { listed: 0, read: 0, unanswered: 0 };
    for (const hub of new Set(devices.map((device) => device.assetId))) {
      const answer = this.#roomsUnanswered.has(hub)
        ? NO_ROOM_LIST
        : await this.#roomListOf(location, hub, signal);
      if (answer === NO_ROOM_LIST) {
        this.#roomsUnanswered.add(hub);
        counts.unanswered += 1;
        continue;
      }
      const list = readRoomList(answer);
      counts.listed += list.listed;
      counts.read += list.rooms.size;
      if (list.readable) {
        this.#rooms.set(hub, list.rooms);
      }
    }
    return counts;
  }

  // A failure that counts as Ring unavailable has already been counted by `#call`: the read goes on
  // with the rooms last read. A lost session and an abort end the read.
  async #roomListOf(
    location: RingClientLocation,
    hub: string,
    signal: AbortSignal,
  ): Promise<unknown> {
    try {
      return await this.#call(
        signal,
        () => this.#boundedRoomList(location, hub),
        CLAIMS_NOTHING,
      );
    } catch (error) {
      if (
        error instanceof RingAdapterError &&
        error.kind === "ring_unavailable"
      ) {
        return NO_ROOM_LIST;
      }
      throw error;
    }
  }

  // Ring's answer, or `NO_ROOM_LIST` once the wait is over or the library fails. It always settles,
  // so the next library call never waits on a hub that does not answer.
  #boundedRoomList(
    location: RingClientLocation,
    hub: string,
  ): Promise<unknown> {
    return new Promise((resolve) => {
      const cancel = this.#clock.schedule(ROOM_LIST_WAIT_MS, () => {
        resolve(NO_ROOM_LIST);
      });
      Promise.resolve()
        .then(() => location.getRoomList(hub))
        .then(
          (answer) => {
            cancel();
            resolve(answer);
          },
          () => {
            cancel();
            resolve(NO_ROOM_LIST);
          },
        );
    });
  }

  #roomOf(hub: string, data: RingClientDeviceData): string | undefined {
    return data.roomId === undefined
      ? undefined
      : this.#rooms.get(hub)?.get(String(data.roomId));
  }

  // Counts only, never a room's name: enough to tell a list the reader could not read from a home
  // with no rooms (`listed` against `count`), and a room id no list names (`unmatched`).
  #logRooms(
    locationId: string,
    devices: readonly RingClientDevice[],
    roomsRead: RoomsRead,
  ): void {
    let matched = 0;
    let unmatched = 0;
    for (const device of devices) {
      if (device.data.roomId === undefined) {
        continue;
      }
      if (this.#roomOf(device.assetId, device.data) === undefined) {
        unmatched += 1;
      } else {
        matched += 1;
      }
    }
    this.#logger.info("ring_rooms_read", {
      location_id: locationId,
      count: roomsRead.read,
      listed: roomsRead.listed,
      matched,
      unmatched,
      unanswered: roomsRead.unanswered,
    });
  }

  // ring-client-api fetches the locations once and then answers from its memory, even while Ring
  // is down. So the adapter keeps them after the first answer, and asks again only until then:
  // a later read is not a Ring call, and must not count as one (CP-09 review round 5).
  async #knownLocations(
    signal: AbortSignal,
  ): Promise<readonly RingClientLocation[]> {
    if (this.#locationList === undefined) {
      this.#locationList = await this.#call(signal, () =>
        this.#client.getLocations(),
      );
    }
    return this.#locationList;
  }

  // While Ring counts as unavailable, a read starts with one request that reaches Ring: the
  // profile. Its answer, not the library's memory, decides whether Ring is back, so an account
  // without cameras, whose other reads come from memory, still finds its way back to `ok`.
  async #reachRingWhileUnavailable(signal: AbortSignal): Promise<void> {
    if (!this.#callsFailing) {
      return;
    }
    const { profile } = await this.#call(signal, () =>
      this.#client.getProfile(),
    );
    this.#profileId = profile.id;
  }

  async #profile(signal: AbortSignal): Promise<number> {
    if (this.#profileId === undefined) {
      const { profile } = await this.#call(signal, () =>
        this.#client.getProfile(),
      );
      this.#profileId = profile.id;
    }
    return this.#profileId;
  }

  // A read the library answers from its own memory (`FROM_MEMORY`) still goes through the gate,
  // and its failure still counts, but its success says nothing about Ring: it neither closes the
  // circuit nor marks the session `ok` (CP-09 review round 5).
  async #call<T>(
    signal: AbortSignal,
    work: () => Promise<T>,
    reachesRing = true,
    priority: RingCallPriority = "normal",
  ): Promise<T> {
    if (this.#lost) {
      throw sessionLost();
    }
    try {
      const value = await this.#gate.call(
        signal,
        () => this.#attempt(signal, work),
        { reachesRing, priority },
      );
      if (reachesRing) {
        this.#callSucceeded();
      }
      return value;
    } catch (error) {
      if (error instanceof RingAdapterError) {
        this.#callFailed(error);
      }
      throw error;
    }
  }

  // One library call, once the last one has ended, bounded by the deadline and the caller's
  // signal; both also cover the wait. A call given up on while it waits never reaches Ring. A
  // failure that arrives after the call was given up on is observed and dropped, so it can never
  // surface as an unhandled rejection.
  #attempt<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      let started = false;
      const bounds = this.#bound(signal, reject, () =>
        started ? NO_ANSWER : EARLIER_CALL_RUNNING,
      );
      void this.#libraryIdle.then(() => {
        if (bounds.ended) {
          return;
        }
        // Checked in the same turn as the call starts: a session lost while this call waited.
        if (this.#lost) {
          bounds.end(() => {
            reject(sessionLost());
          });
          return;
        }
        started = true;
        this.#startLibraryCall(work).then(
          (value) => {
            bounds.end(() => {
              resolve(value);
            });
          },
          (error: unknown) => {
            bounds.end(() => {
              reject(ringFailure(error));
            });
          },
        );
      });
    });
  }

  // The deadline and the caller's signal around one call: whichever comes first rejects it, with
  // `deadlineMessage` read when the deadline passes. Only the first `end` settles the call.
  #bound(
    signal: AbortSignal,
    reject: (error: Error) => void,
    deadlineMessage: () => string,
  ): CallBounds {
    let ended = false;
    const onAbort = (): void => {
      end(() => {
        reject(signal.reason as Error);
      });
    };
    const cancel = this.#clock.schedule(this.#timeoutMs, () => {
      const message = deadlineMessage();
      end(() => {
        reject(new RingAdapterError("ring_unavailable", message));
      });
    });
    const end = (settle: () => void): void => {
      if (ended) {
        return;
      }
      ended = true;
      cancel();
      signal.removeEventListener("abort", onAbort);
      settle();
    };
    if (signal.aborted) {
      onAbort();
    } else {
      signal.addEventListener("abort", onAbort, { once: true });
    }
    return {
      end,
      get ended() {
        return ended;
      },
    };
  }

  // The call may reach Ring later than its turn began, after waiting for an earlier call; the gate
  // spaces the next call from now.
  #startLibraryCall<T>(work: () => Promise<T>): Promise<T> {
    this.#gate.markCallStarted();
    const pending = Promise.resolve().then(work);
    this.#libraryIdle = pending.then(
      () => undefined,
      () => undefined,
    );
    return pending;
  }

  // A request reached Ring and succeeded: calls are fine again, and the probe stops.
  #callSucceeded(): void {
    this.#callsFailing = false;
    this.#stopProbe();
    this.#updateStatus();
  }

  // A lost session is final for this process: the probe stops and no later outcome changes it.
  // Ring unavailable starts the probe.
  #callFailed(error: RingAdapterError): void {
    if (error.kind === "session_lost") {
      this.#lost = true;
      this.#stopProbe();
    } else {
      this.#callsFailing = true;
      this.#scheduleProbe();
    }
    this.#updateStatus();
  }

  #updateStatus(): void {
    const status: RingSessionStatus = this.#lost
      ? "lost"
      : this.#callsFailing ||
          this.#connectionsClosed.size > 0 ||
          this.#hubsCounting()
        ? "unavailable"
        : "ok";
    this.#followStuck();
    if (status === this.#status) {
      return;
    }
    this.#status = status;
    this.#emit({ kind: "session", status });
  }

  // An offline hub is not a stuck connection (`#followStuck`): a restart would not bring it back.
  #hubsCounting(): boolean {
    return [...this.#hubSessions.values()].some((hubs) => hubs.counting);
  }

  #scheduleProbe(): void {
    if (
      this.#cancelProbe !== undefined ||
      this.#lost ||
      this.#closing.signal.aborted
    ) {
      return;
    }
    this.#cancelProbe = this.#clock.schedule(this.#probeMs, () => {
      this.#cancelProbe = undefined;
      void this.#probe();
    });
  }

  #stopProbe(): void {
    this.#cancelProbe?.();
    this.#cancelProbe = undefined;
  }

  // One request that reaches Ring. Its outcome is counted like any call's: a success ends the
  // probing, and a failure schedules the next probe.
  async #probe(): Promise<void> {
    try {
      const { profile } = await this.#call(this.#closing.signal, () =>
        this.#client.getProfile(),
      );
      this.#profileId = profile.id;
    } catch (error) {
      if (error instanceof RingAdapterError) {
        this.#logger.debug("ring_recovery_probe_failed", {
          error_code: error.kind,
        });
      }
    }
  }

  // The owner's choice (y): a hub's connection counted closed while calls to Ring work is stuck once
  // it has stayed so for `#stuckMs`. Calls failing, the session lost, or the connection open again
  // end the wait. It is reported once.
  #followStuck(): void {
    const stuck =
      !this.#lost && !this.#callsFailing && this.#connectionsClosed.size > 0;
    if (!stuck) {
      this.#cancelStuck?.();
      this.#cancelStuck = undefined;
      return;
    }
    if (
      this.#cancelStuck !== undefined ||
      this.#stuckReported ||
      this.#onConnectionStuck === undefined
    ) {
      return;
    }
    const report = this.#onConnectionStuck;
    this.#cancelStuck = this.#clock.schedule(this.#stuckMs, () => {
      this.#cancelStuck = undefined;
      this.#stuckReported = true;
      this.#logger.error("ring_connection_stuck");
      report();
    });
  }

  // A hub's live connection: closed past the grace after it had been open, Ring counts as
  // unavailable until it opens again and each hub it serves has sent its device list
  // (DRIFT-001-89, `HubSessions`). Its first `false`, before the first connection, does not count,
  // and a routine reconnect within the grace changes nothing.
  #watchConnection(location: RingClientLocation): Unsubscribe {
    let wasOpen = false;
    let cancelGrace: Cancel | undefined;
    const subscription = location.onConnected.subscribe((open) => {
      if (open) {
        wasOpen = true;
        cancelGrace?.();
        cancelGrace = undefined;
        if (this.#connectionsClosed.has(location.id)) {
          this.#hubSessions.get(location.id)?.awaitLists();
          this.#connectionsClosed.delete(location.id);
          this.#updateStatus();
        }
        return;
      }
      if (
        !wasOpen ||
        cancelGrace !== undefined ||
        this.#connectionsClosed.has(location.id)
      ) {
        return;
      }
      cancelGrace = this.#clock.schedule(this.#graceMs, () => {
        cancelGrace = undefined;
        this.#connectionsClosed.add(location.id);
        this.#updateStatus();
      });
    });
    return {
      unsubscribe: () => {
        cancelGrace?.();
        subscription.unsubscribe();
      },
    };
  }

  // The library builds a location's cameras once, so each is subscribed to once, here. Only the
  // account's own locations: a shared location stays off, push included, until the owner turns
  // it on (FR-036, US8; T050's review, DRIFT-002-19). An unknown profile counts as not owned.
  // Each push carries its camera's type, so the core can rank it before it holds the camera.
  #watchCameraPush(location: RingClientLocation): void {
    for (const camera of location.cameras) {
      if (!this.#cameraEnabled(location, camera)) {
        this.#logger.info("ring_push_shared_location_skipped", {
          location_id: location.id,
          count: 1,
        });
        continue;
      }
      this.#subscriptions.push(
        camera.onNewNotification.subscribe((payload) => {
          this.#emitPush({
            ...(this.#owns(location) ? {} : { ownership: "shared" as const }),
            device_id: String(camera.id),
            location_id: location.id,
            device_type: camera.isDoorbot ? "doorbell" : "camera",
            payload,
          });
        }),
      );
    }
  }

  /**
   * The owned cameras' history newer than `sinceMs`, newest first (T053). Each page is one call
   * through the gate, so history never reaches Ring faster than the other reads. A camera's
   * history ends with the page that reaches `sinceMs`, if that page runs from new to old; a camera
   * that still has newer events after `maxPages` pages makes the read `truncated`. An event with no usable id or time is left
   * out.
   */
  async directCamera(home: string, id: string, signal: AbortSignal) {
    const location = (await this.#knownLocations(signal)).find(
      (loc) => loc.id === home,
    );
    if (!location) return undefined;
    return (await this.#currentCameras(location, signal, true)).find(
      (camera) => String(camera.id) === id,
    );
  }
  directCall<T>(signal: AbortSignal, work: () => Promise<T>) {
    return this.#call(signal, work);
  }

  // Validate the target inside the shared gate: reads, backoff and an earlier pending call
  // can consume the deadline or change the source after Execute's initial checks.
  async #controlWrite(
    signal: AbortSignal,
    deadline: number,
    select: () => ((bounded: AbortSignal) => Promise<boolean>) | undefined,
  ) {
    const attempt = { started: false };
    try {
      return await this.#call(
        signal,
        async () => {
          const remaining = deadline - this.#clock.now();
          if (
            remaining <= 0 ||
            signal.aborted ||
            this.#closing.signal.aborted ||
            this.#status !== "ok"
          )
            return false;
          const write = select();
          if (!write) return false;
          const bounded = AbortSignal.any([
            signal,
            this.#closing.signal,
            AbortSignal.timeout(Math.min(remaining, this.#timeoutMs)),
          ]);
          attempt.started = true;
          return write(bounded);
        },
        false,
      );
    } catch (error) {
      if (
        !attempt.started ||
        (error instanceof RingAdapterError && error.httpStatus === 429)
      )
        return false;
      throw error;
    }
  }

  arm(
    home: string,
    destination: "home" | "away" | "disarmed",
    signal: AbortSignal,
    source: NonNullable<RingLocation["alarm_mode"]>,
    deadline: number,
  ) {
    return this.#controlWrite(signal, deadline, () => {
      const location = this.#locations.get(home);
      const panel = location?.securityPanel;
      if (
        !location ||
        !panel ||
        !this.#owns(location) ||
        !location.hasAlarmBaseStation ||
        location.onConnected.value !== true ||
        !location.receivedAssetDeviceLists?.includes(panel.assetId) ||
        location.offlineAssets?.includes(panel.assetId) !== false ||
        alarmModeOf(panel.data.mode) !== source
      )
        return;
      const listed = this.#alarmDevices.get(home)?.listed();
      if (
        !listed?.includes(panel) ||
        (destination !== "disarmed" &&
          listed.some((device) => {
            const entry = deviceEntry(device.data, home);
            return (
              entry?.type === "contact" &&
              (!entry.online || entry.state.open !== false)
            );
          }))
      )
        return;
      return async (bounded) => {
        await armPanel(
          panel,
          destination === "disarmed"
            ? "none"
            : destination === "home"
              ? "some"
              : "all",
          bounded,
        );
        return true;
      };
    });
  }

  async setCameraLight(
    home: string,
    device: string,
    on: boolean,
    signal: AbortSignal,
    deadline = this.#clock.now() + this.#timeoutMs,
  ) {
    const location = this.#locations.get(home);
    if (!location || !this.#owns(location) || !this.#client.prepareLightWrite)
      return false;
    const prepare = this.#client.prepareLightWrite.bind(this.#client);
    let camera: RingClientCamera | undefined;
    let write: Awaited<ReturnType<typeof prepare>>;
    try {
      camera = await this.directCamera(home, device, signal);
      if (!camera?.hasLight || camera.isOffline) return false;
      write = await this.#call(signal, prepare, FROM_MEMORY);
    } catch {
      return false;
    }
    // After dispatch, a lost reply must reach Execute as an unknown outcome.
    return this.#controlWrite(signal, deadline, () => {
      if (
        !this.#owns(location) ||
        camera.isOffline ||
        !camera.hasLight ||
        camera.data?.led_status !== (on ? "off" : "on")
      )
        return;
      return (bounded) => write(camera.id, on, bounded);
    });
  }
  async cameraHistoryPage(
    home: string,
    page: string | undefined,
    signal: AbortSignal,
  ) {
    const loc = (await this.#knownLocations(signal)).find((l) => l.id === home);
    if (
      loc?.locationDetails.owner_id !== (await this.#profile(signal)) ||
      !loc.getCameraEvents
    )
      throw new Error("Household history unavailable.");
    const get = loc.getCameraEvents.bind(loc);
    return this.#call(signal, () =>
      get({ limit: 75, ...(page && { pagination_key: page }) }),
    );
  }
  async alarmHistory(home: string, offset: number, signal: AbortSignal) {
    const location = (await this.#knownLocations(signal)).find(
      (loc) => loc.id === home,
    );
    if (location?.locationDetails.owner_id !== (await this.#profile(signal)))
      throw new Error("Household history unavailable.");
    if (!location.hasHubs) return [];
    if (!location.getHistory) throw new Error("Alarm history unavailable.");
    const history = location.getHistory.bind(location);
    return this.#call(signal, () => history({ limit: 100, offset }));
  }
  async cameraHistory(
    sinceMs: number | HistoryStart,
    signal: AbortSignal,
    options: { readonly maxPages?: number } = {},
  ): ReturnType<RingHistoryPort["cameraHistory"]> {
    const completeCameras: string[] = [];
    const incompleteCameras: string[] = [];
    if (this.#locations.size === 0) {
      await this.locations(signal);
    }
    const maxPages = options.maxPages ?? HISTORY_MAX_PAGES;
    const entries: RingHistoryEntry[] = [];
    const failures: RingAdapterError[] = [];
    for (const location of this.#locations.values()) {
      for (const camera of location.cameras) {
        if (!this.#cameraEnabled(location, camera)) continue;
        const household: CameraHousehold = {
          location_id: location.id,
          ...(!this.#owns(location) && { ownership: "shared" }),
        };
        const found = await this.#cameraPages(
          camera,
          location.id,
          typeof sinceMs === "number"
            ? { from: sinceMs, needed: sinceMs }
            : sinceMs(String(camera.id), household),
          maxPages,
          signal,
        );
        entries.push(
          ...found.entries.map((entry) => ({ ...entry, ...household })),
        );
        if (found.isRead) completeCameras.push(String(camera.id));
        if (found.truncated) incompleteCameras.push(String(camera.id));
        if (found.failure) failures.push(found.failure);
      }
    }
    // One camera's failure keeps what the others gave. When none gave anything, Ring is the cause.
    const [failure] = failures;
    const isAllFailed = failures.length === incompleteCameras.length;
    if (failure && isAllFailed && !completeCameras.length && !entries.length)
      throw failure;
    const truncated = incompleteCameras.length > 0;
    entries.sort((a, b) => b.occurred_at - a.occurred_at);
    return { entries, truncated, completeCameras, incompleteCameras };
  }

  async #cameraPages(
    camera: RingClientCamera,
    locationId: string,
    wanted: WantedHistory,
    maxPages: number,
    signal: AbortSignal,
  ): Promise<CameraPagesRead> {
    const progress = new HistoryProgress(wanted);
    const { entries } = progress;
    let key: string | undefined;
    let emptyPages = 0;
    for (let page = 0; page < maxPages; page += 1) {
      const pageKey = key;
      let answer: RingClientCameraEvents;
      try {
        answer = await this.#call(
          signal,
          () =>
            camera.getEvents({
              limit: HISTORY_PAGE_SIZE,
              ...(pageKey === undefined ? {} : { pagination_key: pageKey }),
            }),
          true,
          "background",
        );
      } catch (error) {
        signal.throwIfAborted();
        if (!(error instanceof RingAdapterError)) throw error;
        this.#logger.warn("ring_camera_history_not_read", {
          device_id: String(camera.id),
          error_code: error.kind,
        });
        if (progress.hasNeeded)
          return { entries, isRead: true, truncated: progress.isUnreadable };
        return { entries, isRead: false, truncated: true, failure: error };
      }
      const isDone = progress.addPage(
        answer.events.map((event) => historyEntry(event, camera, locationId)),
      );
      key = answer.meta?.pagination_key;
      const isEmpty = answer.events.length === 0;
      emptyPages = isEmpty ? emptyPages + 1 : 0;
      const isAtEnd =
        !key ||
        (isEmpty && (key === pageKey || emptyPages === EMPTY_PAGES_AT_END));
      if (isDone || isAtEnd)
        return { entries, isRead: true, truncated: progress.isUnreadable };
    }
    const isRead = progress.hasNeeded;
    return { entries, isRead, truncated: !isRead || progress.isUnreadable };
  }

  #cameraEnabled(
    location: RingClientLocation,
    camera: RingClientCamera,
  ): boolean {
    if (this.#profileId === undefined) return false;
    return cameraEventsEnabled(
      this.#eventRules,
      this.#owns(location) ? "owned" : "shared",
      location.id,
      String(camera.id),
    );
  }

  #owns(location: RingClientLocation): boolean {
    return (
      this.#profileId !== undefined &&
      location.locationDetails.owner_id === this.#profileId
    );
  }

  #remember(location: RingClientLocation): void {
    if (this.#locations.has(location.id)) {
      return;
    }
    this.#locations.set(location.id, location);
    this.#watchCameraPush(location);
    if (location.hasHubs) {
      this.#subscriptions.push(this.#watchConnection(location));
      const hubs = new HubSessions(location, {
        clock: this.#clock,
        graceMs: this.#graceMs,
        logger: this.#logger,
        changed: () => {
          this.#updateStatus();
        },
      });
      this.#hubSessions.set(location.id, hubs);
      this.#subscriptions.push({
        unsubscribe: () => {
          hubs.stop();
        },
      });
    }
    const alarmDevices = new AlarmDevices(location, {
      changed: (data, hub) => {
        this.#deviceChanged(location, data, hub);
      },
      // A changed list may bring a hub back: every hub is asked for its rooms again.
      listChanged: () => {
        this.#roomsUnanswered.clear();
        this.#emit({ kind: "device_list", location_id: location.id });
      },
    });
    this.#alarmDevices.set(location.id, alarmDevices);
    this.#subscriptions.push({
      unsubscribe: () => {
        alarmDevices.stop();
      },
    });
  }

  #deviceChanged(
    location: RingClientLocation,
    data: RingClientDeviceData,
    hub: string,
  ): void {
    if (data.deviceType === SECURITY_PANEL) {
      if (this.#profileId !== undefined) {
        this.#emit({
          kind: "location",
          location: locationEntry(
            location,
            this.#profileId,
            alarmModeOf(data.mode),
          ),
        });
      }
      this.#emit({ kind: "panel", panel: panelEntry(location.id, data) });
      return;
    }
    const device = deviceEntry(data, location.id, this.#roomOf(hub, data));
    if (device !== undefined) {
      this.#emit({ kind: "device", device });
    }
  }

  #emit(change: RingChange): void {
    for (const listener of this.#listeners) {
      try {
        listener(change);
      } catch (error) {
        this.#logger.error("ring_change_listener_failed", undefined, error);
      }
    }
  }

  #emitPush(push: RingPush): void {
    for (const listener of this.#pushListeners) {
      try {
        listener(push);
      } catch (error) {
        this.#logger.error("ring_push_listener_failed", undefined, error);
      }
    }
  }

  // A rotated token being saved is kept until its save settles, so shutdown can wait for it: Ring
  // may refuse the old token once it has rotated it (CP-10 review).
  #saveToken(token: string): void {
    const saving: Promise<void> = this.#saveRefreshToken(new Secret(token))
      .catch((error: unknown) => {
        this.#logger.error("ring_refresh_token_not_saved", undefined, error);
      })
      .finally(() => {
        this.#saving.delete(saving);
      });
    this.#saving.add(saving);
  }
}
