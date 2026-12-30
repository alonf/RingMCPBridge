// The link's version 1 contract, both ends at once (T017; PT-07, FR-042, AC B10): the real Core
// Link with Ingest, its outbox and the simulated home, against the real Connector Link with Admin
// and Settings on SQLite. Event is a recorder until T018. First over the in-memory pair with drops,
// delays and duplicates in front of the core, then over real WSS with TLS on localhost, where the
// home must be back within 60 s of the core's return.
//
// Both ends run on one fake clock. The N-1 contract test comes with the first version bump (PT-07).
// Two scenarios read through the Inquiry manager: Ring down at home, by fault injection, shows as
// stale within 2 minutes (T021, SC-005); and a home back from away stays stale until its session's
// own inventory is stored, even when the first try fails (CP-14 review round 3, FR-006); and a
// change the home cannot write to its outbox shows as stale until the inventory after it is stored
// (CP-14 review round 5).
import { createServer as createTlsServer } from "node:https";
import type { Server as TlsServer } from "node:https";
import type { AddressInfo } from "node:net";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  OutboxStore,
  OutboxStoreError,
} from "../../src/connector/access/outbox-store/index.ts";
import { CoreLink } from "../../src/connector/clients/core-link/index.ts";
import { HomeScheduler } from "../../src/connector/clients/home-scheduler/index.ts";
import { Ingest } from "../../src/connector/managers/ingest/index.ts";
import { SettingsStore } from "../../src/core/access/settings/index.ts";
import { StateStore } from "../../src/core/access/state/index.ts";
import { ConnectorLink } from "../../src/core/clients/connector-link/index.ts";
import { AdminManager } from "../../src/core/managers/admin/index.ts";
import {
  EventError,
  EventManager,
} from "../../src/core/managers/event/index.ts";
import { InquiryManager } from "../../src/core/managers/inquiry/index.ts";
import type {
  EventIntake,
  EventTopics,
} from "../../src/core/managers/event/index.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import { PubSub } from "../../src/utilities/pub-sub/index.ts";
import {
  createLinkPair,
  dialLink,
  LinkServer,
  LinkSlot,
} from "../../src/utilities/link-transport/index.ts";
import type {
  DialOutcome,
  LinkConnection,
  LinkFrame,
  LinkPair,
} from "../../src/utilities/link-transport/index.ts";
import { Logger } from "../../src/utilities/logging/index.ts";
import {
  CORE_MIGRATIONS,
  openSqliteQueryLayer,
  QueryLayerError,
  runMigrations,
} from "../../src/utilities/query-layer/index.ts";
import type { QueryLayer } from "../../src/utilities/query-layer/index.ts";
import {
  generateSigningKeyPair,
  signingKeyId,
} from "../../src/utilities/security/index.ts";
import type { SigningKeyPair } from "../../src/utilities/security/index.ts";
import {
  FaultyChannel,
  HEBREW_DEVICE_ID,
  HEBREW_DEVICE_NAME,
  ScenarioEngine,
  standardHome,
  STANDARD_LOCATION_ID,
} from "../scenarios/index.ts";
import {
  eventPathParts,
  makeThrowawayCertificate,
  OPENSSL_AVAILABLE,
  RecordingIntake,
  requireOpensslInCi,
} from "../support/index.ts";
import { inquiryEventParts } from "../support/index.ts";
import type { RingHistoryPort } from "../../src/connector/access/ring-adapter/index.ts";
import type { ThrowawayCertificate } from "../support/index.ts";

const START = Date.UTC(2026, 10, 7, 9, 0, 0);
const CODE = "7Q4K-29XM";
const VERSION = "0.1.0";
const LINK_PATH = "/link";
const STEP_MS = 100;
const DRIVE_LIMIT_MS = 5 * 60_000;
const RECONNECT_GOAL_MS = 60_000;
const OFFLINE_AFTER_MS = 120_000;
/** SC-005: a lost Ring connection is shown as stale within 2 minutes. */
const STALE_GOAL_MS = 2 * 60_000;
const CORE_AWAY_MS = 3 * 60_000;
/** The home's heartbeat tick. */
const HEARTBEAT_EVERY_MS = 15_000;
// Longer than the 10 s resend time plus one 10 s scheduler tick, so a resend always goes out
// before the delayed message arrives.
const DELAY_PAST_RESEND_MS = 25_000;
const CERTIFICATE_TIMEOUT_MS = 30_000;
const signal = new AbortController().signal;
const UNREACHABLE: DialOutcome = { kind: "unreachable" };

type Dial = (signal: AbortSignal) => Promise<DialOutcome>;

interface Both {
  readonly clock: FakeClock;
  readonly homeLines: string[];
  readonly logger: Logger;
  readonly key: SigningKeyPair;
  readonly engine: ScenarioEngine;
  readonly outbox: OutboxStore;
  /** While `full` is set, the home's outbox cannot be written. */
  readonly disk: { full: boolean };
  readonly slot: LinkSlot;
  readonly settings: SettingsStore;
  readonly intake: RecordingIntake;
  /** The real Event manager and State, when the test asked for them. */
  readonly real: RealEvent | undefined;
  readonly connectorLink: ConnectorLink;
  /** Starts the home with the given dial. */
  start(dial: Dial): void;
}

const stops: (() => Promise<void> | void)[] = [];

afterEach(async () => {
  for (const stop of stops.splice(0).reverse()) {
    await stop();
  }
});

/** The outbox, whose writes fail while the disk is full. */
function fullWhen(
  outbox: OutboxStore,
  disk: { readonly full: boolean },
): OutboxStore {
  return new Proxy(outbox, {
    get(target, property) {
      if (property === "append" && disk.full) {
        return () =>
          Promise.reject(new OutboxStoreError("unavailable", "Disk full."));
      }
      const value: unknown = Reflect.get(target, property, target);
      if (typeof value !== "function") {
        return value;
      }
      const method = value as (...args: unknown[]) => unknown;
      return method.bind(target);
    },
  });
}

function loggerOn(clock: FakeClock, lines: string[]): Logger {
  return new Logger({
    sink: (line) => lines.push(line),
    now: () => clock.now(),
    minLevel: "debug",
  });
}

/**
 * The real Event manager and State, on a database whose next transaction can be made to fail, and
 * whose next inventory can be refused as the store being down, as a failed commit is.
 */
interface RealEvent {
  readonly state: StateStore;
  readonly layer: QueryLayer;
  readonly failNextTransaction: () => void;
  readonly failNextInventory: () => void;
  /** How many inventories were refused that way. */
  readonly inventoriesRefused: () => number;
}

async function realEvent(clock: FakeClock): Promise<{
  readonly intake: EventIntake;
  readonly real: RealEvent;
}> {
  const layer = openSqliteQueryLayer(":memory:", { clock });
  await runMigrations(layer, CORE_MIGRATIONS, { clock }, signal);
  let failing = false;
  const store = new Proxy(layer, {
    get(target, property) {
      if (property === "transaction" && failing) {
        failing = false;
        return () =>
          Promise.reject(new QueryLayerError("store_down", "The test cut it."));
      }
      const value: unknown = Reflect.get(target, property, target);
      if (typeof value !== "function") {
        return value;
      }
      const method = value as (...args: unknown[]) => unknown;
      return method.bind(target);
    },
  });
  const state = new StateStore({ store });
  const event = new EventManager({
    state,
    events: new PubSub<EventTopics>(() => undefined),
    clock,
    homeOfflineAfterMs: OFFLINE_AFTER_MS,
    reportFailure: () => undefined,
    ...eventPathParts(store, clock),
  });
  stops.push(
    () => layer.close(),
    () => event.stop(),
  );
  const inventories = { failNext: false, refused: 0 };
  const intake: EventIntake = {
    controlResult: (...args) => event.controlResult(...args),
    catchupDone: (marker, session, signal) =>
      event.catchupDone(marker, session, signal),
    homeSessionOpened: (session, opened) =>
      event.homeSessionOpened(session, opened),
    inventory: (inventory, session, sent) => {
      if (inventories.failNext) {
        inventories.failNext = false;
        inventories.refused += 1;
        return Promise.reject(
          new EventError("unavailable", "The test cut the store."),
        );
      }
      return event.inventory(inventory, session, sent);
    },
    deviceState: (change, session, sent) =>
      event.deviceState(change, session, sent),
    heartbeat: (heartbeat, session, sent) =>
      event.heartbeat(heartbeat, session, sent),
    event: (incoming, session, sent) => event.event(incoming, session, sent),
  };
  return {
    intake,
    real: {
      state,
      layer,
      failNextTransaction: () => {
        failing = true;
      },
      failNextInventory: () => {
        inventories.failNext = true;
      },
      inventoriesRefused: () => inventories.refused,
    },
  };
}

async function both(
  useRealEvent = false,
  history?: RingHistoryPort,
): Promise<Both> {
  const clock = new FakeClock(START);
  const homeLines: string[] = [];
  const homeLogger = loggerOn(clock, homeLines);
  const logger = loggerOn(clock, []);
  const key = await generateSigningKeyPair();

  const engine = new ScenarioEngine(
    clock,
    history
      ? {
          ...standardHome(),
          devices: standardHome().devices.map((d) =>
            d.power_mode === "battery"
              ? { ...d, battery_pct: 90, battery_low: false }
              : d,
          ),
        }
      : undefined,
  );
  const outbox = await OutboxStore.open({ path: ":memory:", clock }, signal);
  const disk = { full: false };
  const slot = new LinkSlot();
  const ingest = new Ingest({
    ring: engine,
    ...(history && { history }),
    outbox: fullWhen(outbox, disk),
    link: slot,
    clock,
    logger: homeLogger,
  });
  const scheduler = new HomeScheduler({ ingest, clock, logger: homeLogger });

  const layer = openSqliteQueryLayer(":memory:", { clock });
  await runMigrations(layer, CORE_MIGRATIONS, { clock }, signal);
  const settings = new SettingsStore({
    store: layer,
    clock,
    defaultBatteryThresholdPct: 20,
  });
  const intake = new RecordingIntake();
  const made = useRealEvent ? await realEvent(clock) : undefined;
  const connectorLink = new ConnectorLink({
    admin: new AdminManager({ settings }),
    intake: made?.intake ?? intake,
    clock,
    logger,
  });

  let coreLink: CoreLink | undefined;
  stops.push(
    () => layer.close(),
    () => outbox.close(),
    () => connectorLink.stop(),
    () => ingest.stop(),
    () => coreLink?.stop(),
    () => scheduler.stop(),
  );
  return {
    clock,
    homeLines,
    logger,
    key,
    engine,
    outbox,
    disk,
    slot,
    settings,
    intake,
    real: made?.real,
    connectorLink,
    start: (dial) => {
      coreLink = new CoreLink({
        dial,
        slot,
        ingest,
        identity: { key, enrollmentCode: CODE, connectorVersion: VERSION },
        clock,
        logger: homeLogger,
        // The longest backoff every time: the worst case for the 60 s goal.
        random: () => 1,
      });
      ingest.start();
      coreLink.start();
      scheduler.start();
    },
  };
}

/** Enrolls the home's key in Settings directly, as the admin page's approval will (T029). */
async function enrolled(test: Both): Promise<void> {
  await test.settings.requestEnrollment(
    { public_key: test.key.publicKey, code: CODE },
    signal,
  );
  await test.settings.approveEnrollment(
    signingKeyId(test.key.publicKey),
    signal,
  );
}

/** A link whose incoming frames pass through a `FaultyChannel` on the fake clock. */
function withFaults(
  link: LinkConnection,
  clock: FakeClock,
): { link: LinkConnection; channel: FaultyChannel<LinkFrame> } {
  const listeners = new Set<(frame: LinkFrame) => void>();
  const channel = new FaultyChannel<LinkFrame>(clock, (frame) => {
    for (const listener of listeners) {
      listener(frame);
    }
  });
  link.onFrame((frame) => {
    channel.send(frame);
  });
  const faulty: LinkConnection = {
    send: (message) => link.send(message),
    sendChunk: (chunk) => link.sendChunk(chunk),
    onFrame: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    onClose: (listener) => link.onClose(listener),
    close: (reason) => {
      link.close(reason);
    },
    get closed() {
      return link.closed;
    },
  };
  return { link: faulty, channel };
}

interface InMemoryCore {
  readonly pairs: LinkPair[];
  readonly channels: FaultyChannel<LinkFrame>[];
  down: boolean;
  /** While down: the core returns at the first failed dial at or after this time. */
  returnAt: number | undefined;
  /** When the core returned: just after a dial failed, the worst moment for the home. */
  returnedAt: number | undefined;
  readonly dial: Dial;
}

/** The core behind the in-memory pair, with faults in front of it. */
function inMemoryCore(test: Both): InMemoryCore {
  const core: InMemoryCore = {
    pairs: [],
    channels: [],
    down: false,
    returnAt: undefined,
    returnedAt: undefined,
    dial: () => {
      if (core.down) {
        if (core.returnAt !== undefined && test.clock.now() >= core.returnAt) {
          core.down = false;
          core.returnedAt = test.clock.now();
        }
        return Promise.resolve(UNREACHABLE);
      }
      const pair = createLinkPair(test.logger);
      const { link, channel } = withFaults(pair.acceptor, test.clock);
      core.pairs.push(pair);
      core.channels.push(channel);
      test.connectorLink.accept(link);
      return Promise.resolve({ kind: "connected", link: pair.dialer });
    },
  };
  return core;
}

function lastOf<T>(items: readonly T[]): T {
  const item = items.at(-1);
  if (item === undefined) {
    throw new Error("There is none yet.");
  }
  return item;
}

async function ioRound(realWaitMs: number): Promise<void> {
  for (let round = 0; round < 5; round += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  if (realWaitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, realWaitMs));
  }
}

/**
 * Moves the fake clock in small steps, letting I/O run between them, until `condition` holds.
 * Resolves with the fake time it took.
 */
async function driveUntil(
  clock: FakeClock,
  condition: () => boolean | Promise<boolean>,
  realWaitMs = 0,
): Promise<number> {
  const startedAt = clock.now();
  while (!(await condition())) {
    if (clock.now() - startedAt > DRIVE_LIMIT_MS) {
      throw new Error("The link did not get there in time.");
    }
    await clock.advance(STEP_MS);
    await ioRound(realWaitMs);
  }
  return clock.now() - startedAt;
}

async function driveFor(
  clock: FakeClock,
  ms: number,
  realWaitMs = 0,
): Promise<void> {
  const until = clock.now() + ms;
  await driveUntil(clock, () => clock.now() >= until, realWaitMs);
}

function intakeBodies(test: Both, method: string): Record<string, unknown>[] {
  return test.intake.calls
    .filter((call) => call.method === method)
    .map((call) => call.body as Record<string, unknown>);
}

async function outboxEmpty(test: Both): Promise<boolean> {
  return (await test.outbox.depth(signal)) === 0;
}

function deviceStateIds(test: Both): string[] {
  return intakeBodies(test, "deviceState").map((body) =>
    String(body.message_id),
  );
}

requireOpensslInCi();

describe("the link, version 1, both ends", () => {
  it("enrolls, waits for the owner, opens a session, and commits the inventory, heartbeats and changes", async () => {
    const test = await both();
    const core = inMemoryCore(test);
    test.start(core.dial);

    await driveUntil(
      test.clock,
      async () => (await test.settings.pendingEnrollment(signal)) !== undefined,
    );
    const pending = await test.settings.pendingEnrollment(signal);
    expect(pending).toMatchObject({
      key_id: signingKeyId(test.key.publicKey),
      enrollment_code: CODE,
    });
    await driveFor(test.clock, 30_000);
    expect(test.slot.current).toBeUndefined();

    await test.settings.approveEnrollment(
      signingKeyId(test.key.publicKey),
      signal,
    );
    await driveUntil(test.clock, () => test.slot.current !== undefined);
    await driveUntil(
      test.clock,
      async () =>
        intakeBodies(test, "inventory").length > 0 && (await outboxEmpty(test)),
    );

    const [session] = test.intake.calls.map((call) => call.session);
    expect(session).toMatchObject({ connector_version: VERSION, version: 1 });
    expect(intakeBodies(test, "inventory")[0]?.devices).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          device_id: HEBREW_DEVICE_ID,
          name: HEBREW_DEVICE_NAME,
        }),
      ]),
    );

    await driveUntil(
      test.clock,
      () => intakeBodies(test, "heartbeat").length > 0,
    );
    test.engine.apply({
      kind: "device",
      deviceId: HEBREW_DEVICE_ID,
      changes: { battery_pct: 7 },
    });
    await driveUntil(
      test.clock,
      async () =>
        intakeBodies(test, "deviceState").length > 0 &&
        (await outboxEmpty(test)),
    );
    expect(intakeBodies(test, "deviceState")[0]).toMatchObject({
      device: { device_id: HEBREW_DEVICE_ID, battery_pct: 7 },
    });
    expect(test.homeLines.join("\n")).not.toContain("core_link_work_failed");
  });

  it("recovers a three-hour gap through the home link and reads the two late events and their single summary", async () => {
    const hour = 3_600_000;
    const history: RingHistoryPort = {
      cameraHistory: (since) => {
        const household = { location_id: STANDARD_LOCATION_ID };
        const from = START - 3 * hour;
        expect(
          typeof since === "number" ? since : since("42", household),
        ).toEqual({ from, needed: from });
        return Promise.resolve({
          truncated: false,
          completeCameras: ["42"],
          entries: [1, 2].map((n) => ({
            ring_event_id: String(9000000 + n),
            kind: "ding" as const,
            person: false,
            name: "Front door",
            device_id: "42",
            device_type: "doorbell" as const,
            location_id: STANDARD_LOCATION_ID,
            occurred_at: START - n * hour,
          })),
        });
      },
    };
    const test = await both(true, history);
    const real = test.real;
    if (!real) throw new Error("The real Event manager was not built.");
    await enrolled(test);
    await test.outbox.startCatchup(START - 3 * hour, signal);
    test.start(inMemoryCore(test).dial);
    const inquiry = new InquiryManager({
      state: real.state,
      settings: test.settings,
      clock: test.clock,
      homeOfflineAfterMs: OFFLINE_AFTER_MS,
      ...inquiryEventParts(real.layer, test.clock),
    });
    await driveUntil(
      test.clock,
      async () =>
        Boolean(
          await real.layer.get(
            {
              sql: "SELECT seq FROM event WHERE kind='bridge.events_recovered'",
              params: {},
            },
            signal,
          ),
        ) && (await outboxEmpty(test)),
    );
    const reply = await inquiry.getEvents(
      { location_id: STANDARD_LOCATION_ID },
      undefined,
      signal,
    );
    expect(reply.data.events).toMatchObject([
      {
        seq: 1,
        kind: "doorbell.ding",
        late: true,
        location_id: STANDARD_LOCATION_ID,
      },
      {
        seq: 2,
        kind: "doorbell.ding",
        late: true,
        location_id: STANDARD_LOCATION_ID,
      },
      {
        seq: 3,
        kind: "bridge.events_recovered",
        priority: "HIGH",
        location_id: STANDARD_LOCATION_ID,
        recovered: {
          count: 2,
          seq_from: 1,
          seq_to: 2,
          oldest_at: new Date(START - 2 * hour).toISOString(),
          newest_at: new Date(START - hour).toISOString(),
        },
      },
    ]);
  });

  it("with the real Event manager and State: a session whose start cannot be recorded closes, the next opens, and the inventory lands in State (T018)", async () => {
    const test = await both(true);
    await enrolled(test);
    const core = inMemoryCore(test);
    const real = test.real;
    if (real === undefined) {
      throw new Error("The real Event manager was not built.");
    }
    real.failNextTransaction();
    test.start(core.dial);

    await driveUntil(
      test.clock,
      async () =>
        (await real.state.devices({}, signal)).length > 0 &&
        (await outboxEmpty(test)),
    );

    expect(core.pairs.length).toBeGreaterThanOrEqual(2);
    await expect(real.state.devices({}, signal)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          device_id: HEBREW_DEVICE_ID,
          name: HEBREW_DEVICE_NAME,
        }),
      ]),
    );
  });

  it("with the real Event manager, State and Inquiry: Ring down at home shows as stale within 2 minutes, and fresh again once Ring is back (T021, SC-005)", async () => {
    const test = await both(true);
    await enrolled(test);
    const core = inMemoryCore(test);
    const real = test.real;
    if (real === undefined) {
      throw new Error("The real Event manager was not built.");
    }
    const inquiry = new InquiryManager({
      state: real.state,
      settings: test.settings,
      clock: test.clock,
      homeOfflineAfterMs: OFFLINE_AFTER_MS,
      ...inquiryEventParts(real.layer, test.clock),
    });
    const freshness = async (): Promise<string> =>
      (await inquiry.getOverview({}, signal)).freshness;
    test.start(core.dial);
    await driveUntil(
      test.clock,
      async () =>
        (await real.state.devices({}, signal)).length > 0 &&
        (await outboxEmpty(test)),
    );
    expect(await freshness()).toBe("cached");

    test.engine.apply({ kind: "fault", fault: { kind: "ring_down" } });
    const tookMs = await driveUntil(
      test.clock,
      async () => (await freshness()) === "stale",
    );

    expect(tookMs).toBeLessThanOrEqual(STALE_GOAL_MS);
    const stale = await inquiry.getOverview({}, signal);
    expect(stale.stale_since).toBeDefined();
    expect(stale.data.health.ring_session.status).toBe("unavailable");
    expect(stale.data.health.home_link.status).toBe("up");
    await expect(
      inquiry.getDevice({ device_id: HEBREW_DEVICE_ID }, signal),
    ).resolves.toMatchObject({
      freshness: "stale",
      data: { device: { name: HEBREW_DEVICE_NAME } },
    });

    test.engine.apply({ kind: "recover" });
    await driveUntil(test.clock, async () => (await freshness()) === "cached");
  });

  it("with the real Event manager, State and Inquiry: a home back from away stays stale until its session's own inventory is stored, even when the first try fails (CP-14 review round 3)", async () => {
    const test = await both(true);
    await enrolled(test);
    const core = inMemoryCore(test);
    const real = test.real;
    if (real === undefined) {
      throw new Error("The real Event manager was not built.");
    }
    const inquiry = new InquiryManager({
      state: real.state,
      settings: test.settings,
      clock: test.clock,
      homeOfflineAfterMs: OFFLINE_AFTER_MS,
      ...inquiryEventParts(real.layer, test.clock),
    });
    const freshness = async (): Promise<string> =>
      (await inquiry.getOverview({}, signal)).freshness;
    test.start(core.dial);
    await driveUntil(
      test.clock,
      async () =>
        (await real.state.devices({}, signal)).length > 0 &&
        (await outboxEmpty(test)),
    );
    await driveUntil(test.clock, async () => (await freshness()) === "cached");

    core.down = true;
    core.returnAt = test.clock.now() + CORE_AWAY_MS;
    lastOf(core.pairs).drop();
    // Exercise each scheduler tick, but read the full overview only once the offline
    // threshold has elapsed. The core stays down for another minute.
    await driveFor(test.clock, OFFLINE_AFTER_MS + STEP_MS);
    expect(await freshness()).toBe("stale");
    real.failNextInventory();
    await driveUntil(test.clock, () => real.inventoriesRefused() === 1);

    const back = await inquiry.getOverview({}, signal);
    expect(back.data.health.home_link.status).toBe("up");
    expect(back.freshness).toBe("stale");

    await driveUntil(test.clock, async () => (await freshness()) === "cached");
    expect(real.inventoriesRefused()).toBe(1);
  });

  it("with the real Event manager, State and Inquiry: a change the home cannot write to its outbox shows as stale until the inventory after it is stored (CP-14 review round 5)", async () => {
    const test = await both(true);
    await enrolled(test);
    const core = inMemoryCore(test);
    const real = test.real;
    if (real === undefined) {
      throw new Error("The real Event manager was not built.");
    }
    const inquiry = new InquiryManager({
      state: real.state,
      settings: test.settings,
      clock: test.clock,
      homeOfflineAfterMs: OFFLINE_AFTER_MS,
      ...inquiryEventParts(real.layer, test.clock),
    });
    const freshness = async (): Promise<string> =>
      (await inquiry.getOverview({}, signal)).freshness;
    const doorOpen = async (): Promise<unknown> =>
      (await real.state.device(HEBREW_DEVICE_ID, signal))?.state;
    test.start(core.dial);
    await driveUntil(
      test.clock,
      async () =>
        (await real.state.devices({}, signal)).length > 0 &&
        (await outboxEmpty(test)),
    );
    await driveUntil(test.clock, async () => (await freshness()) === "cached");
    const before = await doorOpen();

    test.disk.full = true;
    test.engine.apply({
      kind: "device",
      deviceId: HEBREW_DEVICE_ID,
      changes: { state: { open: true } },
    });
    const tookMs = await driveUntil(
      test.clock,
      async () => (await freshness()) === "stale",
    );

    expect(tookMs).toBeLessThanOrEqual(HEARTBEAT_EVERY_MS);
    await driveFor(test.clock, 60_000);
    expect(await freshness()).toBe("stale");
    expect(await doorOpen()).toEqual(before);

    test.disk.full = false;
    await driveUntil(test.clock, async () => (await freshness()) === "cached");
    expect(await doorOpen()).toEqual({ open: true });
    expect(test.homeLines.join("\n")).toContain("ingest_state_not_queued");
  });

  it("acks a duplicated message each time it arrives, and the home clears it once", async () => {
    const test = await both();
    await enrolled(test);
    const core = inMemoryCore(test);
    test.start(core.dial);
    await driveUntil(test.clock, () => test.slot.current !== undefined);
    await driveUntil(test.clock, () => outboxEmpty(test));

    lastOf(core.channels).duplicateNext(1);
    test.engine.apply({
      kind: "device",
      deviceId: HEBREW_DEVICE_ID,
      changes: { battery_pct: 6 },
    });
    await driveUntil(
      test.clock,
      async () =>
        deviceStateIds(test).length === 2 && (await outboxEmpty(test)),
    );

    const [first, second] = deviceStateIds(test);
    expect(second).toBe(first);
    expect(test.homeLines.join("\n")).not.toContain("core_link_work_failed");
  });

  it("commits a message delayed past the home's resend time, and its resend, once each", async () => {
    const test = await both();
    await enrolled(test);
    const core = inMemoryCore(test);
    test.start(core.dial);
    await driveUntil(test.clock, () => test.slot.current !== undefined);
    await driveUntil(test.clock, () => outboxEmpty(test));

    lastOf(core.channels).delayBy(DELAY_PAST_RESEND_MS);
    test.engine.apply({
      kind: "device",
      deviceId: HEBREW_DEVICE_ID,
      changes: { battery_pct: 5 },
    });
    await driveUntil(test.clock, () => deviceStateIds(test).length >= 2);
    lastOf(core.channels).delayBy(0);
    await driveUntil(test.clock, () => outboxEmpty(test));

    expect(new Set(deviceStateIds(test)).size).toBe(1);
    expect(test.slot.current).toBeDefined();
  });

  it("resends what was not acked after a dropped connection, on the next session", async () => {
    const test = await both();
    await enrolled(test);
    const core = inMemoryCore(test);
    test.intake.heldMethod = "inventory";
    test.start(core.dial);
    await driveUntil(test.clock, () =>
      test.intake.methods().includes("inventory"),
    );

    lastOf(core.pairs).drop();
    test.intake.release();
    await driveUntil(
      test.clock,
      () =>
        test.intake.methods().filter((method) => method === "homeSessionOpened")
          .length === 2,
    );
    await driveUntil(test.clock, () => outboxEmpty(test));

    expect(core.pairs).toHaveLength(2);
    expect(intakeBodies(test, "inventory").length).toBeGreaterThanOrEqual(2);
  });

  it("is back within 60 s of the core's return, even when it returns just after a failed dial", async () => {
    const test = await both();
    await enrolled(test);
    const core = inMemoryCore(test);
    test.start(core.dial);
    await driveUntil(test.clock, () => test.slot.current !== undefined);

    core.down = true;
    core.returnAt = test.clock.now() + CORE_AWAY_MS;
    lastOf(core.pairs).drop();
    await driveUntil(test.clock, () => core.returnedAt !== undefined);
    const returnedAt = core.returnedAt ?? 0;
    expect(test.slot.current).toBeUndefined();

    await driveUntil(test.clock, () => test.slot.current !== undefined);
    expect(test.clock.now() - returnedAt).toBeLessThanOrEqual(
      RECONNECT_GOAL_MS,
    );
  });
});

describe.skipIf(!OPENSSL_AVAILABLE)(
  "the link, version 1, over real WSS with TLS on localhost",
  () => {
    let certificate: ThrowawayCertificate;

    beforeAll(async () => {
      certificate = await makeThrowawayCertificate();
    }, CERTIFICATE_TIMEOUT_MS);

    async function listen(server: TlsServer): Promise<number> {
      await new Promise<void>((resolve) =>
        server.listen(0, "127.0.0.1", resolve),
      );
      stops.push(
        () =>
          new Promise<void>((resolve) => {
            server.closeAllConnections();
            server.close(() => {
              resolve();
            });
          }),
      );
      return (server.address() as AddressInfo).port;
    }

    it("opens a session, takes a duplicate and a delay over the socket, and is back within 60 s of the core's restart", async () => {
      const test = await both();
      await enrolled(test);
      const realWaitMs = 1;
      const channels: FaultyChannel<LinkFrame>[] = [];
      const newLinkServer = (): LinkServer =>
        new LinkServer({
          clock: test.clock,
          logger: test.logger,
          onLink: (accepted) => {
            const { link, channel } = withFaults(accepted, test.clock);
            channels.push(channel);
            test.connectorLink.accept(link);
          },
        });
      const core = {
        linkServer: newLinkServer(),
        up: true,
        returnAt: undefined as number | undefined,
        returnedAt: undefined as number | undefined,
      };
      const server = createTlsServer({
        cert: certificate.cert,
        key: certificate.key,
      });
      server.on("upgrade", (request, socket, head) => {
        if (!core.up || request.url !== LINK_PATH) {
          // The core returns just after this dial fails: the worst moment for the home.
          if (
            !core.up &&
            core.returnAt !== undefined &&
            test.clock.now() >= core.returnAt
          ) {
            core.linkServer = newLinkServer();
            core.up = true;
            core.returnedAt = test.clock.now();
          }
          socket.destroy();
          return;
        }
        core.linkServer.handleUpgrade(request, socket, head);
      });
      const port = await listen(server);
      stops.push(() => {
        core.linkServer.close("test over");
      });
      const url = `wss://localhost:${String(port)}${LINK_PATH}`;
      test.start((dialSignal) =>
        dialLink(url, { clock: test.clock, logger: test.logger }, dialSignal, {
          trustedCertificates: certificate.cert,
        }),
      );

      await driveUntil(
        test.clock,
        async () =>
          intakeBodies(test, "inventory").length > 0 &&
          (await outboxEmpty(test)),
        realWaitMs,
      );
      expect(intakeBodies(test, "inventory")[0]?.devices).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: HEBREW_DEVICE_NAME }),
        ]),
      );

      lastOf(channels).duplicateNext(1);
      test.engine.apply({
        kind: "device",
        deviceId: HEBREW_DEVICE_ID,
        changes: { battery_pct: 6 },
      });
      await driveUntil(
        test.clock,
        async () =>
          deviceStateIds(test).length === 2 && (await outboxEmpty(test)),
        realWaitMs,
      );

      lastOf(channels).delayBy(DELAY_PAST_RESEND_MS);
      test.engine.apply({
        kind: "device",
        deviceId: HEBREW_DEVICE_ID,
        changes: { battery_pct: 5 },
      });
      await driveUntil(
        test.clock,
        () => deviceStateIds(test).length >= 4,
        realWaitMs,
      );
      lastOf(channels).delayBy(0);
      await driveUntil(test.clock, () => outboxEmpty(test), realWaitMs);
      expect(new Set(deviceStateIds(test)).size).toBe(2);

      core.up = false;
      core.returnAt = test.clock.now() + CORE_AWAY_MS;
      core.linkServer.close("core restarting");
      await driveUntil(
        test.clock,
        () => test.slot.current === undefined,
        realWaitMs,
      );
      await driveUntil(
        test.clock,
        () => core.returnedAt !== undefined,
        realWaitMs,
      );
      const returnedAt = core.returnedAt ?? 0;

      await driveUntil(
        test.clock,
        () => test.slot.current !== undefined,
        realWaitMs,
      );
      expect(test.clock.now() - returnedAt).toBeLessThanOrEqual(
        RECONNECT_GOAL_MS,
      );
      await driveUntil(test.clock, () => outboxEmpty(test), realWaitMs);
    }, 120_000);
  },
);
