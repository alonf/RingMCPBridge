// Ingest's state path (T014), over the simulated home and a real outbox: `inventory` at session
// start and on request, `device_state` with the full entry on a change, versions that only rise.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FakeClock, formatUtc } from "../../../utilities/clock/index.ts";
import { Logger } from "../../../utilities/logging/index.ts";
import {
  createLinkPair,
  LinkSlot,
} from "../../../utilities/link-transport/index.ts";
import type {
  LinkConnection,
  LinkFrame,
  LinkMessage,
  SendOutcome,
} from "../../../utilities/link-transport/index.ts";
import {
  OutboxStore,
  OutboxStoreError,
} from "../../access/outbox-store/index.ts";
import type { OutboxItem } from "../../access/outbox-store/index.ts";
import { RingAdapterError } from "../../access/ring-adapter/index.ts";
import type {
  RingChange,
  RingDevice,
  RingHistoryEntry,
  CameraHousehold,
  HistoryStart,
  RingHistoryPort,
  RingLocation,
  RingPort,
  RingPush,
  RingSessionStatus,
  StopWatching,
} from "../../access/ring-adapter/index.ts";
import { eventSchema } from "../../../core/clients/connector-link/messages/index.ts";
import {
  HEBREW_DEVICE_ID,
  HEBREW_DEVICE_NAME,
  ScenarioEngine,
  STANDARD_LOCATION_ID,
  standardHome,
} from "../../../../test/scenarios/index.ts";
import { driveFakeClock } from "../../../../test/support/fake-ring-client.ts";
import { Ingest } from "./index.ts";
import type { IngestOptions, InventoryOutcome } from "./index.ts";

const START = Date.UTC(2026, 10, 6, 9, 0, 0);
const DEVICE_COUNT = 100;
const SLOW_MS = 2_000;
const signal = new AbortController().signal;

interface LocationEntry extends RingLocation {
  readonly as_of: string;
  readonly state_version: number;
}

interface DeviceEntry extends RingDevice {
  readonly as_of: string;
  readonly state_version: number;
}

interface InventoryBody {
  readonly snapshot_version: number;
  readonly session_id?: string;
  readonly locations: readonly LocationEntry[];
  readonly devices: readonly DeviceEntry[];
}

let folder: string;
let clock: FakeClock;
let lines: string[];
const stores: OutboxStore[] = [];
const ingests: Ingest[] = [];

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "ingest-"));
  clock = new FakeClock(START);
  lines = [];
});

afterEach(async () => {
  for (const ingest of ingests.splice(0)) {
    await ingest.stop();
  }
  for (const store of stores.splice(0)) {
    await store.close();
  }
  await rm(folder, { recursive: true, force: true });
});

async function openStore(path = ":memory:"): Promise<OutboxStore> {
  const store = await OutboxStore.open({ path, clock }, signal);
  stores.push(store);
  return store;
}

function startIngest(ring: RingPort, outbox: OutboxStore): Ingest {
  const ingest = new Ingest({
    ring,
    outbox,
    link: new LinkSlot(),
    clock,
    logger: new Logger({
      sink: (line) => lines.push(line),
      now: () => clock.now(),
      minLevel: "debug",
    }),
  });
  ingest.start();
  ingests.push(ingest);
  return ingest;
}

async function setup(): Promise<{
  readonly engine: ScenarioEngine;
  readonly store: OutboxStore;
  readonly ingest: Ingest;
}> {
  const engine = new ScenarioEngine(clock);
  const store = await openStore();
  return { engine, store, ingest: startIngest(engine, store) };
}

function takeAll(store: OutboxStore): Promise<readonly OutboxItem[]> {
  return store.takeDue(1_000, signal);
}

function inventoryOf(item: OutboxItem | undefined): InventoryBody {
  expect(item?.kind).toBe("inventory");
  return item?.body as unknown as InventoryBody;
}

function deviceStateOf(item: OutboxItem | undefined): DeviceEntry {
  expect(item?.kind).toBe("device_state");
  return item?.body as unknown as DeviceEntry;
}

function versionsOf(inventory: InventoryBody): number[] {
  return [...inventory.locations, ...inventory.devices].map(
    (entry) => entry.state_version,
  );
}

function standardDevice(deviceId: string): RingDevice {
  const device = standardHome().devices.find(
    (entry) => entry.device_id === deviceId,
  );
  if (device === undefined) {
    throw new Error(`The standard home has no ${deviceId}.`);
  }
  return device;
}

function openDoor(engine: ScenarioEngine, open = true): void {
  engine.apply({
    kind: "device",
    deviceId: HEBREW_DEVICE_ID,
    changes: { state: { open } },
  });
}

/** A Ring whose device reads answer `delayMs` after they were taken, so the answer is stale. */
class StaleReads implements RingPort {
  readonly #engine: ScenarioEngine;
  readonly #delayMs: number;

  constructor(engine: ScenarioEngine, delayMs: number) {
    this.#engine = engine;
    this.#delayMs = delayMs;
  }

  sessionStatus(): RingSessionStatus {
    return this.#engine.sessionStatus();
  }

  locations(readSignal: AbortSignal): Promise<readonly RingLocation[]> {
    return this.#engine.locations(readSignal);
  }

  async devices(
    locationId: string,
    readSignal: AbortSignal,
  ): Promise<readonly RingDevice[]> {
    const taken = await this.#engine.devices(locationId, readSignal);
    await clock.sleep(this.#delayMs, readSignal);
    return taken;
  }

  watch(listener: (change: RingChange) => void): StopWatching {
    return this.#engine.watch(listener);
  }
}

describe("Ingest", () => {
  it("queues one inventory at session start, every entry in the link's names with its own rising version", async () => {
    const { store, ingest } = await setup();

    expect(await ingest.inventoryRequested(signal)).toBe("queued");

    const items = await takeAll(store);
    expect(items).toHaveLength(1);
    const inventory = inventoryOf(items[0]);
    const asOf = formatUtc(START);
    expect(inventory.locations).toEqual([
      {
        location_id: STANDARD_LOCATION_ID,
        name: "Test home",
        time_zone: "Asia/Tokyo",
        alarm_mode: "disarmed",
        ownership: "owned",
        as_of: asOf,
        state_version: 2,
      },
    ]);
    expect(inventory.devices).toHaveLength(DEVICE_COUNT);
    expect(inventory.devices[0]).toEqual({
      ...standardDevice(HEBREW_DEVICE_ID),
      as_of: asOf,
      state_version: 3,
    });
    // The snapshot's own version comes first, so every entry's is higher (CP-14 review round 3).
    expect(inventory.snapshot_version).toBe(1);
    expect(versionsOf(inventory)).toEqual(
      Array.from({ length: DEVICE_COUNT + 1 }, (_, index) => index + 2),
    );
    expect(inventory).not.toHaveProperty("session_id");
  });

  it("queues a fresh inventory on inventory_request, with higher versions and a later as_of", async () => {
    const { store, ingest } = await setup();
    await ingest.inventoryRequested(signal);
    await clock.advance(5_000);

    expect(await ingest.inventoryRequested(signal)).toBe("queued");

    const [first, second] = (await takeAll(store)).map(inventoryOf);
    expect(Math.min(...versionsOf(second ?? fail()))).toBeGreaterThan(
      Math.max(...versionsOf(first ?? fail())),
    );
    expect(second?.devices[0]?.as_of).toBe(formatUtc(START + 5_000));
  });

  it("queues a changed device's full current entry, never only the changed field", async () => {
    const { engine, store, ingest } = await setup();
    await ingest.inventoryRequested(signal);
    await takeAll(store);
    await clock.advance(1_000);

    openDoor(engine);
    await ingest.flush();

    const items = await takeAll(store);
    expect(items).toHaveLength(1);
    expect(deviceStateOf(items[0])).toEqual({
      ...standardDevice(HEBREW_DEVICE_ID),
      state: { open: true },
      as_of: formatUtc(START + 1_000),
      // After the inventory's own version and its entries' versions.
      state_version: DEVICE_COUNT + 3,
    });
    expect(deviceStateOf(items[0]).name).toBe(HEBREW_DEVICE_NAME);
  });

  it("queues changes in the order they happened, the later with the higher version", async () => {
    const { engine, store, ingest } = await setup();

    openDoor(engine, true);
    openDoor(engine, false);
    await ingest.flush();

    const [opened, closed] = (await takeAll(store)).map(deviceStateOf);
    expect(opened?.state).toEqual({ open: true });
    expect(closed?.state).toEqual({ open: false });
    expect(closed?.state_version).toBeGreaterThan(opened?.state_version ?? 0);
  });

  it("sends the whole inventory again when an alarm mode changes, with the new mode", async () => {
    const { engine, store, ingest } = await setup();
    await ingest.inventoryRequested(signal);
    openDoor(engine);
    await ingest.flush();
    const before = await takeAll(store);
    await clock.advance(1_000);

    engine.apply({
      kind: "alarm_mode",
      locationId: STANDARD_LOCATION_ID,
      mode: "away",
    });
    await ingest.flush();

    const items = await takeAll(store);
    expect(items).toHaveLength(1);
    const inventory = inventoryOf(items[0]);
    expect(inventory.locations[0]).toMatchObject({
      alarm_mode: "away",
      as_of: formatUtc(START + 1_000),
    });
    expect(inventory.devices).toHaveLength(DEVICE_COUNT);
    expect(inventory.devices[0]?.state).toEqual({ open: true });
    const highest = Math.max(
      ...before.map((item) =>
        item.kind === "inventory"
          ? Math.max(...versionsOf(inventoryOf(item)))
          : deviceStateOf(item).state_version,
      ),
    );
    expect(Math.min(...versionsOf(inventory))).toBeGreaterThan(highest);
  });

  it("queues nothing for an alarm mode change before the first inventory", async () => {
    const { engine, store, ingest } = await setup();

    engine.apply({
      kind: "alarm_mode",
      locationId: STANDARD_LOCATION_ID,
      mode: "home",
    });
    await ingest.flush();

    expect(await store.depth(signal)).toBe(0);
  });

  it("puts a change that arrives during a slow read into that inventory, under the higher version", async () => {
    const engine = new ScenarioEngine(clock);
    const store = await openStore();
    const ingest = startIngest(new StaleReads(engine, SLOW_MS), store);

    const outcome = ingest.inventoryRequested(signal);
    await clock.advance(SLOW_MS / 2);
    openDoor(engine);
    expect(await driveFakeClock(clock, outcome)).toBe("queued");
    await ingest.flush();

    const [changed, snapshot] = await takeAll(store);
    const inventory = inventoryOf(snapshot);
    expect(inventory.devices[0]?.state).toEqual({ open: true });
    expect(inventory.devices[0]?.state_version).toBeGreaterThan(
      deviceStateOf(changed).state_version,
    );
  });

  it.each<[string, InventoryOutcome]>([
    ["ring_down", "ring_unavailable"],
    ["blocked", "ring_unavailable"],
    ["session_lost", "session_lost"],
  ])("answers %s with %s and queues nothing", async (fault, expected) => {
    const { engine, store, ingest } = await setup();
    engine.apply({
      kind: "fault",
      fault: { kind: fault as "ring_down" | "blocked" | "session_lost" },
    });

    expect(await ingest.inventoryRequested(signal)).toBe(expected);
    expect(await store.depth(signal)).toBe(0);
  });

  it("answers outbox_unavailable when the outbox is down, and logs a lost change without Ring's text", async () => {
    const { engine, store, ingest } = await setup();
    await store.close();

    expect(await ingest.inventoryRequested(signal)).toBe("outbox_unavailable");
    openDoor(engine);
    await ingest.flush();

    const warning = lines.find((line) =>
      line.includes("ingest_state_not_queued"),
    );
    expect(warning).toContain("device_state");
    expect(warning).toContain(HEBREW_DEVICE_ID);
    expect(lines.join("\n")).not.toContain(HEBREW_DEVICE_NAME);
  });

  it("passes an unexpected failure and a caller's abort through to the caller", async () => {
    const store = await openStore();
    const broken = new Error("not a Ring Adapter error");
    const engine = new ScenarioEngine(clock);
    const ring: RingPort = {
      sessionStatus: () => engine.sessionStatus(),
      locations: () => Promise.reject(broken),
      devices: (locationId, readSignal) =>
        engine.devices(locationId, readSignal),
      watch: (listener) => engine.watch(listener),
    };
    await expect(
      startIngest(ring, store).inventoryRequested(signal),
    ).rejects.toBe(broken);

    const controller = new AbortController();
    const reason = new Error("the caller left");
    controller.abort(reason);
    await expect(
      startIngest(engine, store).inventoryRequested(controller.signal),
    ).rejects.toBe(reason);
    expect(await store.depth(signal)).toBe(0);
  });

  it("queues nothing after it stops", async () => {
    const { engine, store, ingest } = await setup();
    await ingest.stop();

    openDoor(engine);
    await ingest.flush();

    expect(await store.depth(signal)).toBe(0);
  });

  it("keeps versions rising across a restart of the connector", async () => {
    const path = join(folder, "outbox.db");
    const engine = new ScenarioEngine(clock);
    const before = await openStore(path);
    const first = startIngest(engine, before);
    await first.inventoryRequested(signal);
    const firstVersions = versionsOf(inventoryOf((await takeAll(before))[0]));
    await first.stop();
    await before.close();

    const after = await openStore(path);
    await startIngest(engine, after).inventoryRequested(signal);

    const secondVersions = versionsOf(inventoryOf((await takeAll(after))[0]));
    expect(Math.min(...secondVersions)).toBeGreaterThan(
      Math.max(...firstVersions),
    );
  });
});

function fail(): never {
  throw new Error("A queued message was missing.");
}

describe("Ingest's heartbeat", () => {
  it("reports the outbox as unreadable and counts it, and sends nothing without a session", async () => {
    const engine = new ScenarioEngine(clock);
    const store = await openStore();
    const slot = new LinkSlot();
    const pair = createLinkPair(
      new Logger({ sink: () => undefined, now: () => 0, minLevel: "debug" }),
    );
    const frames: LinkFrame[] = [];
    pair.acceptor.onFrame((frame) => frames.push(frame));
    const ingest = new Ingest({
      ring: engine,
      outbox: store,
      link: slot,
      clock,
      logger: new Logger({
        sink: (line) => lines.push(line),
        now: () => clock.now(),
        minLevel: "debug",
      }),
    });
    await ingest.sendHeartbeat(signal);
    await ingest.sendDue(signal);
    slot.put(pair.dialer);
    await store.close();
    await ingest.sendHeartbeat(signal);
    await new Promise((resolve) => setImmediate(resolve));
    expect(frames).toEqual([
      {
        kind: "message",
        type: "heartbeat",
        body: {
          ring_session: "ok",
          push: "off",
          outbox_depth: null,
          event_backlog: null,
          inventory_owed_after: null,
          last_ring_event_at: null,
          error_counts: { outbox_unavailable: 1 },
          as_of: formatUtc(START),
        },
      },
    ]);
    expect(lines.join("\n")).toContain("ingest_depth_not_read");
  });
});

describe("Ingest at a session's start", () => {
  it("sends nothing until every unacked message is due again, so older messages go first", async () => {
    const engine = new ScenarioEngine(clock);
    const store = await openStore();
    const slot = new LinkSlot();
    const pair = createLinkPair(
      new Logger({ sink: () => undefined, now: () => 0, minLevel: "debug" }),
    );
    const frames: LinkFrame[] = [];
    pair.acceptor.onFrame((frame) => frames.push(frame));
    const ingest = new Ingest({
      ring: engine,
      outbox: store,
      link: slot,
      clock,
      logger: new Logger({
        sink: () => undefined,
        now: () => 0,
        minLevel: "debug",
      }),
    });
    const older = await store.append(
      () => ({ kind: "device_state", body: { order: "older" } }),
      signal,
    );
    await store.takeDue(10, signal);
    const newer = await store.append(
      () => ({ kind: "device_state", body: { order: "newer" } }),
      signal,
    );

    const queuedBefore = ingest.sendDue(signal);
    slot.put(pair.dialer);
    await Promise.all([
      queuedBefore,
      ingest.sessionOpened("session-one", signal),
    ]);
    await new Promise((resolve) => setImmediate(resolve));
    const sent = frames
      .filter((frame) => frame.type === "device_state")
      .map((frame) =>
        frame.kind === "message"
          ? (frame.body as { message_id: string }).message_id
          : "",
      );
    expect(sent.slice(0, 2)).toEqual([older, newer]);
  });
});

/** The real outbox, whose writes fail while `failing` is set: a full disk, or a lock that lasts. */
function failingWrites(store: OutboxStore): {
  outbox: OutboxStore;
  failing: { value: boolean };
} {
  const failing = { value: false };
  const outbox = new Proxy(store, {
    get(target, property) {
      if (property === "append" && failing.value) {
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
  return { outbox, failing };
}

/** A link whose writes finish only when the test lets each one go: a slow socket. */
function slowLink(): {
  link: LinkConnection;
  writes: { message: LinkMessage; finish: (outcome: SendOutcome) => void }[];
} {
  const writes: {
    message: LinkMessage;
    finish: (outcome: SendOutcome) => void;
  }[] = [];
  const link: LinkConnection = {
    send: (message) =>
      new Promise((finish) => {
        writes.push({ message, finish });
      }),
    sendChunk: () => Promise.resolve("closed"),
    onFrame: () => () => undefined,
    onClose: () => () => undefined,
    close: () => undefined,
    closed: undefined,
  };
  return { link, writes };
}

describe("Ingest after review round 3", () => {
  it("sends a fresh inventory on the next tick after a change it could not queue, with no other change", async () => {
    const engine = new ScenarioEngine(clock);
    const store = await openStore();
    const { outbox, failing } = failingWrites(store);
    const slot = new LinkSlot();
    const pair = createLinkPair(
      new Logger({ sink: () => undefined, now: () => 0, minLevel: "debug" }),
    );
    const frames: LinkFrame[] = [];
    pair.acceptor.onFrame((frame) => frames.push(frame));
    const ingest = new Ingest({
      ring: engine,
      outbox,
      link: slot,
      clock,
      logger: new Logger({
        sink: (line) => lines.push(line),
        now: () => clock.now(),
        minLevel: "debug",
      }),
    });
    ingest.start();
    ingests.push(ingest);
    slot.put(pair.dialer);
    await ingest.sessionOpened("session-one", signal);
    await new Promise((resolve) => setImmediate(resolve));
    for (const item of await store.takeDue(10, signal)) {
      await store.acknowledge(item.messageId, signal);
    }
    for (const frame of frames.splice(0)) {
      if (frame.kind === "message") {
        await store.acknowledge(
          (frame.body as { message_id: string }).message_id,
          signal,
        );
      }
    }

    failing.value = true;
    openDoor(engine);
    await ingest.flush();
    expect(lines.join("\n")).toContain("ingest_state_not_queued");
    failing.value = false;
    await ingest.sendDue(signal);
    await new Promise((resolve) => setImmediate(resolve));

    const inventories = frames.filter((frame) => frame.type === "inventory");
    expect(inventories).toHaveLength(1);
    const devices = (
      inventories[0]?.kind === "message"
        ? (inventories[0].body as { devices: DeviceEntry[] }).devices
        : []
    ).filter((device) => device.device_id === HEBREW_DEVICE_ID);
    expect(devices.map((device) => device.state)).toEqual([{ open: true }]);
  });

  it("writes the outbox's backlog one message at a time, leaving the rest on disk, and never queues copies", async () => {
    const engine = new ScenarioEngine(clock);
    const store = await openStore();
    const slot = new LinkSlot();
    const { link, writes } = slowLink();
    const ingest = new Ingest({
      ring: engine,
      outbox: store,
      link: slot,
      clock,
      logger: new Logger({
        sink: (line) => lines.push(line),
        now: () => clock.now(),
        minLevel: "debug",
      }),
    });
    ingests.push(ingest);
    for (let index = 0; index < 5; index += 1) {
      await store.append(
        () => ({ kind: "device_state", body: { index } }),
        signal,
      );
    }
    slot.put(link);

    const first = ingest.sendDue(signal);
    await new Promise((resolve) => setImmediate(resolve));
    expect(writes).toHaveLength(1);
    await clock.advance(10_000);
    const tick = ingest.sendDue(signal);
    await new Promise((resolve) => setImmediate(resolve));
    expect(writes).toHaveLength(1);

    for (let index = 0; index < 5; index += 1) {
      for (let round = 0; writes.length <= index; round += 1) {
        if (round > 500) {
          throw new Error(`Write ${String(index + 1)} never started.`);
        }
        await new Promise((resolve) => setImmediate(resolve));
      }
      expect(writes).toHaveLength(index + 1);
      writes[index]?.finish("sent");
    }
    await Promise.all([first, tick]);
    const ids = writes.map(
      (write) => (write.message.body as { message_id: string }).message_id,
    );
    expect(ids).toHaveLength(5);
    expect(new Set(ids).size).toBe(5);
  });
});

describe("Ingest after CP-14 review round 3", () => {
  it("stamps the session's inventory with that session, and one composed with no link in the slot with none", async () => {
    const engine = new ScenarioEngine(clock);
    const store = await openStore();
    const slot = new LinkSlot();
    const pair = createLinkPair(
      new Logger({ sink: () => undefined, now: () => 0, minLevel: "debug" }),
    );
    const frames: LinkFrame[] = [];
    pair.acceptor.onFrame((frame) => frames.push(frame));
    const ingest = new Ingest({
      ring: engine,
      outbox: store,
      link: slot,
      clock,
      logger: new Logger({
        sink: (line) => lines.push(line),
        now: () => clock.now(),
        minLevel: "debug",
      }),
    });
    ingest.start();
    ingests.push(ingest);

    slot.put(pair.dialer);
    await ingest.sessionOpened("session-one", signal);
    await new Promise((resolve) => setImmediate(resolve));
    const [sent] = frames
      .filter((frame) => frame.type === "inventory")
      .map((frame) =>
        frame.kind === "message" ? (frame.body as InventoryBody) : undefined,
      );
    expect(sent?.session_id).toBe("session-one");
    expect(sent?.snapshot_version).toBeLessThan(
      Math.min(...versionsOf(sent ?? fail())),
    );

    slot.clear(pair.dialer);
    engine.apply({
      kind: "alarm_mode",
      locationId: STANDARD_LOCATION_ID,
      mode: "away",
    });
    await ingest.flush();
    const queued = (await takeAll(store)).filter(
      (item) => item.kind === "inventory",
    );
    expect(queued.at(-1)?.body).not.toHaveProperty("session_id");
  });
});

/** A Ring whose reads each wait, once Ring has answered, until the test lets them go. */
class GatedReads implements RingPort {
  readonly #engine: ScenarioEngine;
  readonly waiting: {
    readonly release: () => void;
    readonly fail: (error: Error) => void;
  }[] = [];

  constructor(engine: ScenarioEngine) {
    this.#engine = engine;
  }

  sessionStatus(): RingSessionStatus {
    return this.#engine.sessionStatus();
  }

  async locations(readSignal: AbortSignal): Promise<readonly RingLocation[]> {
    const taken = await this.#engine.locations(readSignal);
    await new Promise<void>((release, failRead) => {
      this.waiting.push({ release, fail: failRead });
    });
    return taken;
  }

  devices(
    locationId: string,
    readSignal: AbortSignal,
  ): Promise<readonly RingDevice[]> {
    return this.#engine.devices(locationId, readSignal);
  }

  watch(listener: (change: RingChange) => void): StopWatching {
    return this.#engine.watch(listener);
  }
}

/** Lets the work already started run until `ready` holds. */
async function until(ready: () => boolean): Promise<void> {
  for (let turn = 0; turn < 500 && !ready(); turn += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  expect(ready()).toBe(true);
}

/** A link from home whose core end records each inventory it receives. */
function recordedLink(): {
  readonly dialer: LinkConnection;
  readonly inventories: InventoryBody[];
} {
  const pair = createLinkPair(
    new Logger({ sink: () => undefined, now: () => 0, minLevel: "debug" }),
  );
  const inventories: InventoryBody[] = [];
  pair.acceptor.onFrame((frame) => {
    if (frame.kind === "message" && frame.type === "inventory") {
      inventories.push(frame.body as InventoryBody);
    }
  });
  return { dialer: pair.dialer, inventories };
}

function namesOf(
  inventories: readonly InventoryBody[],
): (string | undefined)[] {
  return inventories.map((inventory) => inventory.session_id);
}

/** Ingest over gated reads, with session one open and its first inventory read. */
async function afterFirstSession(): Promise<{
  readonly engine: ScenarioEngine;
  readonly ring: GatedReads;
  readonly store: OutboxStore;
  readonly slot: LinkSlot;
  readonly ingest: Ingest;
  readonly first: ReturnType<typeof recordedLink>;
}> {
  const engine = new ScenarioEngine(clock);
  const ring = new GatedReads(engine);
  const store = await openStore();
  const slot = new LinkSlot();
  const ingest = new Ingest({
    ring,
    outbox: store,
    link: slot,
    clock,
    logger: new Logger({
      sink: (line) => lines.push(line),
      now: () => clock.now(),
      minLevel: "debug",
    }),
  });
  ingest.start();
  ingests.push(ingest);
  const first = recordedLink();
  slot.put(first.dialer);
  const opened = ingest.sessionOpened("session-one", signal);
  await until(() => ring.waiting.length === 1);
  ring.waiting[0]?.release();
  await opened;
  return { engine, ring, store, slot, ingest, first };
}

describe("Ingest after CP-14 review round 4", () => {
  it("does not name the new session on an inventory sent on an alarm mode change while that session's own read runs", async () => {
    const { engine, ring, slot, ingest, first } = await afterFirstSession();
    slot.clear(first.dialer);
    const second = recordedLink();
    slot.put(second.dialer);
    const reopened = ingest.sessionOpened("session-two", signal);
    await until(() => ring.waiting.length === 2);

    engine.apply({
      kind: "alarm_mode",
      locationId: STANDARD_LOCATION_ID,
      mode: "away",
    });
    await ingest.flush();
    ring.waiting[1]?.release();
    await reopened;
    await until(() => second.inventories.length === 3);

    // Session one's unacked inventory goes again first, still naming session one.
    expect(namesOf(second.inventories)).toEqual([
      "session-one",
      undefined,
      "session-two",
    ]);
    expect(second.inventories[2]?.locations[0]?.alarm_mode).toBe("away");
  });

  it("does not name the new session on an inventory read before it opened, and still owes that session its own", async () => {
    const { ring, slot, ingest, first } = await afterFirstSession();
    const asked = ingest.inventoryRequested(signal);
    await until(() => ring.waiting.length === 2);
    slot.clear(first.dialer);
    const second = recordedLink();
    slot.put(second.dialer);
    const reopened = ingest.sessionOpened("session-two", signal);
    await until(() => ring.waiting.length === 3);
    ring.waiting[2]?.fail(
      new RingAdapterError("ring_unavailable", "Ring is down."),
    );
    await reopened;

    ring.waiting[1]?.release();
    expect(await asked).toBe("queued");
    const tick = ingest.sendDue(signal);
    await until(() => ring.waiting.length === 4);
    ring.waiting[3]?.release();
    await tick;
    await until(() => second.inventories.length === 3);

    expect(namesOf(second.inventories)).toEqual([
      "session-one",
      undefined,
      "session-two",
    ]);
  });

  it("drops a read that finishes after one begun later, whose picture is newer", async () => {
    const engine = new ScenarioEngine(clock);
    const ring = new GatedReads(engine);
    const store = await openStore();
    const ingest = startIngest(ring, store);
    const earlier = ingest.inventoryRequested(signal);
    await until(() => ring.waiting.length === 1);
    const later = ingest.inventoryRequested(signal);
    await until(() => ring.waiting.length === 2);

    ring.waiting[1]?.release();
    expect(await later).toBe("queued");
    ring.waiting[0]?.release();
    expect(await earlier).toBe("superseded");
    await ingest.flush();

    const items = await takeAll(store);
    expect(items.filter((item) => item.kind === "inventory")).toHaveLength(1);
    expect(lines.join("\n")).not.toContain("superseded");
  });
});

/** Ingest in an open session, with what it sent read back: the heartbeat's debt and the inventories. */
interface InSession {
  readonly ingest: Ingest;
  /** Sends a heartbeat and answers its `inventory_owed_after`. */
  readonly owed: () => Promise<unknown>;
  readonly inventories: () => InventoryBody[];
}

async function inSession(
  ring: RingPort,
  outbox: OutboxStore,
): Promise<InSession> {
  const slot = new LinkSlot();
  const pair = createLinkPair(
    new Logger({ sink: () => undefined, now: () => 0, minLevel: "debug" }),
  );
  const frames: LinkFrame[] = [];
  pair.acceptor.onFrame((frame) => frames.push(frame));
  const ingest = new Ingest({
    ring,
    outbox,
    link: slot,
    clock,
    logger: new Logger({
      sink: (line) => lines.push(line),
      now: () => clock.now(),
      minLevel: "debug",
    }),
  });
  ingest.start();
  ingests.push(ingest);
  slot.put(pair.dialer);
  await ingest.sessionOpened("session-one", signal);
  return {
    ingest,
    owed: async () => {
      await ingest.sendHeartbeat(signal);
      await new Promise((resolve) => setImmediate(resolve));
      const last = frames.filter((frame) => frame.type === "heartbeat").at(-1);
      return last?.kind === "message"
        ? (last.body as { inventory_owed_after: unknown }).inventory_owed_after
        : "no heartbeat";
    },
    inventories: () =>
      frames.flatMap((frame) =>
        frame.kind === "message" && frame.type === "inventory"
          ? [frame.body as InventoryBody]
          : [],
      ),
  };
}

describe("Ingest after CP-14 review round 5", () => {
  it("says in its heartbeat that it owes an inventory above the newest version written before a change it could not write, the latest such, until the session's own inventory is queued", async () => {
    const engine = new ScenarioEngine(clock);
    const store = await openStore();
    const { outbox, failing } = failingWrites(store);
    const { ingest, owed, inventories } = await inSession(engine, outbox);
    expect(await owed()).toBeNull();
    const written = Math.max(...versionsOf(inventories()[0] ?? fail()));

    failing.value = true;
    openDoor(engine);
    await ingest.flush();
    expect(await owed()).toBe(written);

    failing.value = false;
    openDoor(engine, false);
    await ingest.flush();
    failing.value = true;
    openDoor(engine);
    await ingest.flush();
    expect(await owed()).toBe(written + 1);

    failing.value = false;
    await ingest.sendDue(signal);
    await new Promise((resolve) => setImmediate(resolve));
    expect(await owed()).toBeNull();
    const paying = inventories().at(-1) ?? fail();
    expect(paying.session_id).toBe("session-one");
    expect(paying.snapshot_version).toBeGreaterThan(written + 1);
    expect(
      paying.devices.find((device) => device.device_id === HEBREW_DEVICE_ID)
        ?.state,
    ).toEqual({ open: true });
  });
});

// A device added or removed at Ring is reported as a change of the location's device list, and only
// a fresh read lists the devices as they are now (DRIFT-001-41).
describe("Ingest after a device is added or removed at Ring (CP-16 review follow-up)", () => {
  const addedId = "added-sensor";

  function addedDevice(): RingDevice {
    return {
      ...standardDevice(HEBREW_DEVICE_ID),
      device_id: addedId,
      name: "חיישן חדש",
    };
  }

  function idsOf(inventory: InventoryBody): string[] {
    return inventory.devices.map((device) => device.device_id);
  }

  it("reads the home again when Ring adds a device, and queues an inventory that lists it", async () => {
    const { engine, store, ingest } = await setup();
    await ingest.inventoryRequested(signal);
    await takeAll(store);
    await clock.advance(1_000);

    engine.apply({ kind: "device_added", device: addedDevice() });
    await ingest.flush();

    const items = await takeAll(store);
    expect(items).toHaveLength(1);
    const inventory = inventoryOf(items[0]);
    expect(inventory.devices).toHaveLength(DEVICE_COUNT + 1);
    expect(
      inventory.devices.find((device) => device.device_id === addedId),
    ).toMatchObject({ name: "חיישן חדש", as_of: formatUtc(START + 1_000) });
  });

  it("reads the home again when Ring removes a device, and the inventory leaves it out", async () => {
    const { engine, store, ingest } = await setup();
    await ingest.inventoryRequested(signal);
    await takeAll(store);

    engine.apply({ kind: "device_removed", deviceId: HEBREW_DEVICE_ID });
    await ingest.flush();

    const items = await takeAll(store);
    expect(items).toHaveLength(1);
    const inventory = inventoryOf(items[0]);
    expect(inventory.devices).toHaveLength(DEVICE_COUNT - 1);
    expect(idsOf(inventory)).not.toContain(HEBREW_DEVICE_ID);
  });

  it("logs and counts a read that fails unexpectedly, and reads again on the next change", async () => {
    const store = await openStore();
    const engine = new ScenarioEngine(clock);
    let broken = true;
    const ring: RingPort = {
      sessionStatus: () => engine.sessionStatus(),
      locations: (readSignal) =>
        broken
          ? Promise.reject(new Error("not a Ring Adapter error"))
          : engine.locations(readSignal),
      devices: (locationId, readSignal) =>
        engine.devices(locationId, readSignal),
      watch: (listener) => engine.watch(listener),
    };
    const ingest = startIngest(ring, store);

    engine.apply({ kind: "device_removed", deviceId: HEBREW_DEVICE_ID });
    await ingest.flush();
    expect(await store.depth(signal)).toBe(0);
    expect(lines.join("\n")).toContain("ingest_inventory_not_read");

    broken = false;
    engine.apply({ kind: "device_added", device: addedDevice() });
    await ingest.flush();
    const items = await takeAll(store);
    expect(items).toHaveLength(1);
    expect(idsOf(inventoryOf(items[0]))).toContain(addedId);
  });

  it("reads once more for the changes that came during a read, not once for each", async () => {
    const engine = new ScenarioEngine(clock);
    const store = await openStore();
    const ingest = startIngest(new StaleReads(engine, SLOW_MS), store);
    await driveFakeClock(clock, ingest.inventoryRequested(signal));
    await takeAll(store);
    const readsPerInventory = engine.reads;

    engine.apply({ kind: "device_removed", deviceId: HEBREW_DEVICE_ID });
    engine.apply({ kind: "device_added", device: addedDevice() });
    engine.apply({ kind: "device_removed", deviceId: addedId });
    await driveFakeClock(clock, ingest.flush());

    expect(engine.reads).toBe(3 * readsPerInventory);
    const inventories = (await takeAll(store)).map(inventoryOf);
    expect(inventories).toHaveLength(2);
    const latest = inventories.at(-1);
    expect(latest === undefined ? [] : idsOf(latest)).not.toContain(
      HEBREW_DEVICE_ID,
    );
    expect(latest?.devices).toHaveLength(DEVICE_COUNT - 1);
  });

  // CP-06's review: the core heard nothing of a device list change whose fresh read never reached
  // the outbox, and kept serving the old list as current.
  const faults = [
    "the inventory cannot be written",
    "Ring cannot be read",
    "the read fails unexpectedly",
  ] as const;

  it.each(faults)(
    "says in its heartbeat that it owes an inventory when %s after a device is added, until the next tick queues one that lists it",
    async (fault) => {
      const engine = new ScenarioEngine(clock);
      const store = await openStore();
      const { outbox, failing } = failingWrites(store);
      let broken = false;
      const ring: RingPort = {
        sessionStatus: () => engine.sessionStatus(),
        locations: (readSignal) => {
          if (broken && fault === "Ring cannot be read") {
            return Promise.reject(
              new RingAdapterError("ring_unavailable", "Ring is down."),
            );
          }
          if (broken && fault === "the read fails unexpectedly") {
            return Promise.reject(new Error("not a Ring Adapter error"));
          }
          return engine.locations(readSignal);
        },
        devices: (locationId, readSignal) =>
          engine.devices(locationId, readSignal),
        watch: (listener) => engine.watch(listener),
      };
      const { ingest, owed, inventories } = await inSession(ring, outbox);
      expect(await owed()).toBeNull();
      const written = Math.max(...versionsOf(inventories()[0] ?? fail()));

      broken = true;
      failing.value = fault === "the inventory cannot be written";
      engine.apply({ kind: "device_added", device: addedDevice() });
      await ingest.flush();
      expect(await owed()).toBe(written);

      broken = false;
      failing.value = false;
      await ingest.sendDue(signal);
      await new Promise((resolve) => setImmediate(resolve));
      expect(await owed()).toBeNull();
      const paying = inventories().at(-1) ?? fail();
      expect(paying.session_id).toBe("session-one");
      expect(paying.snapshot_version).toBeGreaterThan(written);
      expect(idsOf(paying)).toContain(addedId);
    },
  );
});

// T044: Ring's push through Ingest. The path to the core is in bridge/test/host/event-path.test.ts.
describe("Ingest: Ring's push", () => {
  const pushDevice = "523456789";

  function doorbellPush(ringEventId: string, triggeredAt = START): RingPush {
    return {
      device_id: pushDevice,
      location_id: "loc-1",
      device_type: "doorbell",
      payload: {
        android_config: { category: "com.ring.pn.live-event.ding" },
        analytics: { triggered_at: triggeredAt },
        data: {
          device: { name: "Front Door" },
          event: { ding: { id: ringEventId, subtype: "ding" } },
        },
      },
    };
  }

  function pushIngest(
    store: OutboxStore,
    slot: LinkSlot,
    paired = false,
  ): Ingest {
    const ingest = new Ingest({
      ring: new ScenarioEngine(clock),
      outbox: store,
      link: slot,
      clock,
      logger: new Logger({
        sink: (line) => lines.push(line),
        now: () => clock.now(),
        minLevel: "debug",
      }),
      pushOn: true,
      ...(paired && {
        pairedCameras: [
          {
            activeFrom: new Date(START).toISOString(),
            accountId: "owner",
            ringDeviceId: "provider",
            ringHouseholdId: "home",
            locationId: "loc-1",
            deviceId: pushDevice,
          },
        ],
      }),
    });
    ingests.push(ingest);
    return ingest;
  }

  it("suppresses the paired doorbell push while another camera still reaches the outbox", async () => {
    const store = await openStore();
    const ingest = pushIngest(store, new LinkSlot(), true);
    ingest.pushReceived(doorbellPush("before", START - 1));
    ingest.pushReceived(doorbellPush("paired"));
    ingest.pushReceived({
      ...doorbellPush("unpaired"),
      device_id: "other-camera",
    });
    await ingest.flush();
    expect((await store.takeDueEvents(signal)).map((e) => e.eventId)).toEqual([
      "before-d",
      "unpaired-d",
    ]);
  });

  it("writes a push to the outbox as the core's event message, under Ring's event id", async () => {
    const store = await openStore();
    const ingest = pushIngest(store, new LinkSlot());

    ingest.pushReceived(doorbellPush("7400000000000000001"));
    await ingest.flush();

    const [event] = await store.takeDueEvents(signal);
    expect(event?.eventId).toBe("7400000000000000001-d");
    expect(eventSchema.safeParse(event?.body).success).toBe(true);
    expect(event?.body).toMatchObject({
      kind: "doorbell.ding",
      device_id: pushDevice,
      occurred_at: formatUtc(START),
      received_at: formatUtc(START),
      from_history: false,
    });
    expect(lines.join("\n")).not.toContain("Front Door");
  });

  it("queues a doorbell press with receipt time when Ring's time is out of range", async () => {
    const store = await openStore();
    const ingest = pushIngest(store, new LinkSlot());
    ingest.pushReceived(doorbellPush("123", Number.MAX_SAFE_INTEGER));
    await ingest.flush();

    const [queued] = await store.takeDueEvents(signal);
    expect(queued?.eventId).toBe("123-d");
    expect(eventSchema.parse(queued?.body)).toMatchObject({
      kind: "doorbell.ding",
      occurred_at: formatUtc(START),
      received_at: formatUtc(START),
    });
  });

  it("logs and counts a push it cannot use, by its device only, and queues nothing", async () => {
    const store = await openStore();
    const slot = new LinkSlot();
    const ingest = pushIngest(store, slot);

    ingest.pushReceived({
      device_id: pushDevice,
      location_id: "loc-1",
      device_type: "doorbell",
      payload: { note: "Front Door ajar" },
    });
    await ingest.flush();

    await expect(store.eventBacklog(signal)).resolves.toMatchObject({
      count: 0,
    });
    const logged = lines.join("\n");
    expect(logged).toContain("ingest_push_unusable");
    expect(logged).toContain("unknown_format");
    expect(logged).not.toContain("Front Door");
    const pair = createLinkPair(
      new Logger({ sink: () => undefined, now: () => 0, minLevel: "debug" }),
    );
    const frames: LinkFrame[] = [];
    pair.acceptor.onFrame((frame) => frames.push(frame));
    slot.put(pair.dialer);
    await ingest.sendHeartbeat(signal);
    await new Promise((resolve) => setImmediate(resolve));
    expect(frames[0]).toMatchObject({
      body: { error_counts: { push_unusable: 1 } },
    });
  });

  it("says in the heartbeat that push is on, when the last push came, and how many events wait", async () => {
    const store = await openStore();
    const slot = new LinkSlot();
    const ingest = pushIngest(store, slot);
    ingest.pushReceived(doorbellPush("7400000000000000001"));
    await ingest.flush();
    await clock.advance(30_000);
    const pair = createLinkPair(
      new Logger({ sink: () => undefined, now: () => 0, minLevel: "debug" }),
    );
    const frames: LinkFrame[] = [];
    pair.acceptor.onFrame((frame) => frames.push(frame));
    slot.put(pair.dialer);

    await ingest.sendHeartbeat(signal);
    await new Promise((resolve) => setImmediate(resolve));

    expect(frames[0]).toMatchObject({
      type: "heartbeat",
      body: {
        push: "ok",
        last_ring_event_at: formatUtc(START),
        event_backlog: { count: 1, oldest_age_ms: 30_000 },
      },
    });
  });
});

// T062 (FR-008, FR-009; DRIFT-002-20): the alarm hub's changes become events, from transitions
// only, never from a read; none from a shared home until T063 opens its alarms.
describe("Ingest: the alarm hub's events", () => {
  const door = "device-002";

  async function queuedEvents(
    store: OutboxStore,
  ): Promise<Record<string, unknown>[]> {
    const items = await store.takeDueEvents(signal);
    for (const item of items) {
      expect(eventSchema.safeParse(item.body).success).toBe(true);
    }
    return items.map((item) => item.body as Record<string, unknown>);
  }

  it("queues an event when a contact opens after the first read, with the arm state the home saw", async () => {
    const { engine, store, ingest } = await setup();
    await ingest.inventoryRequested(signal);

    engine.apply({
      kind: "alarm_mode",
      locationId: STANDARD_LOCATION_ID,
      mode: "away",
    });
    engine.apply({
      kind: "device",
      deviceId: door,
      changes: { state: { open: true } },
    });
    await ingest.flush();

    const events = await queuedEvents(store);
    expect(
      events.map((event) => [event.kind, event.device_id, event.armed]),
    ).toEqual([
      ["mode.changed", undefined, true],
      ["contact.open", door, true],
    ]);
    expect(events[1]).toMatchObject({
      device_type: "contact",
      summary: "Contact 2 opened.",
      from_history: false,
    });
    expect(lines.join("\n")).not.toContain("Contact 2");
  });

  it("queues nothing for a change before the first read, or one that changes no value it reports", async () => {
    const { engine, store, ingest } = await setup();

    engine.apply({
      kind: "device",
      deviceId: door,
      changes: { state: { open: true } },
    });
    await ingest.inventoryRequested(signal);
    engine.apply({
      kind: "device",
      deviceId: door,
      changes: { battery_pct: 50 },
    });
    await ingest.flush();

    await expect(queuedEvents(store)).resolves.toEqual([]);
  });

  it("stamps a door opened during the exit delay as not armed", async () => {
    const { engine, store, ingest } = await setup();
    await ingest.inventoryRequested(signal);

    engine.apply({
      kind: "alarm_mode",
      locationId: STANDARD_LOCATION_ID,
      mode: "away",
    });
    engine.apply({
      kind: "panel",
      panel: {
        location_id: STANDARD_LOCATION_ID,
        faulted_device_ids: [],
        delay_until: START + 60_000,
      },
    });
    engine.apply({
      kind: "device",
      deviceId: door,
      changes: { state: { open: true } },
    });
    await ingest.flush();

    const events = await queuedEvents(store);
    expect(events.map((event) => [event.kind, event.armed])).toEqual([
      ["mode.changed", true],
      ["contact.open", false],
    ]);
  });

  it("queues the alarm going off under Ring's id, naming what set it off, and nothing for the entry delay", async () => {
    const { engine, store, ingest } = await setup();
    await ingest.inventoryRequested(signal);

    engine.apply({
      kind: "panel",
      panel: {
        location_id: STANDARD_LOCATION_ID,
        alarm_state: "entry-delay",
        faulted_device_ids: [door],
        delay_until: START + 30_000,
      },
    });
    engine.apply({
      kind: "panel",
      panel: {
        location_id: STANDARD_LOCATION_ID,
        alarm_state: "burglar-alarm",
        alarm_id: "uuid-1",
        faulted_device_ids: [door],
      },
    });
    await ingest.flush();

    const events = await queuedEvents(store);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      event_id: "alarm-uuid-1-burglar-alarm",
      kind: "alarm.triggered",
      summary: "The burglar alarm is going off: Contact 2.",
      armed: true,
    });
  });

  // T063 (FR-036, US8; DRIFT-002-20): from a shared home, only the kinds a shared home may send,
  // named by the home, since devices in different homes share names. The core keeps or withholds
  // them by its policy.
  it("queues a shared home's sensors and alarm changes, named by the home", async () => {
    const home = standardHome();
    const shared: RingLocation = {
      location_id: "loc-shared",
      name: "Shared home",
      time_zone: "Asia/Tokyo",
      alarm_mode: "away",
      ownership: "shared",
    };
    const sharedDoor: RingDevice = {
      device_id: "shared-door",
      location_id: "loc-shared",
      name: "Front Door",
      type: "contact",
      power_mode: "battery",
      online: true,
      state: { open: false },
    };
    const sharedWater: RingDevice = {
      ...sharedDoor,
      device_id: "shared-water",
      name: "Laundry",
      type: "flood",
      state: { flood: false },
    };
    const engine = new ScenarioEngine(clock, {
      locations: [...home.locations, shared],
      devices: [...home.devices, sharedDoor, sharedWater],
    });
    const store = await openStore();
    const ingest = startIngest(engine, store);
    await ingest.inventoryRequested(signal);

    engine.apply({
      kind: "device",
      deviceId: "shared-door",
      changes: { state: { open: true } },
    });
    engine.apply({
      kind: "alarm_mode",
      locationId: "loc-shared",
      mode: "disarmed",
    });
    engine.apply({
      kind: "panel",
      panel: {
        location_id: "loc-shared",
        alarm_state: "burglar-alarm",
        alarm_id: "uuid-shared",
        faulted_device_ids: ["shared-door"],
      },
    });
    engine.apply({
      kind: "device",
      deviceId: "shared-water",
      changes: { state: { flood: true } },
    });
    await ingest.flush();

    const events = await queuedEvents(store);
    expect(
      events.map((event) => [event.kind, event.location_id, event.summary]),
    ).toEqual([
      ["contact.open", "loc-shared", "Shared home: Front Door opened."],
      [
        "mode.changed",
        "loc-shared",
        "Shared home: The alarm mode changed from away to disarmed.",
      ],
      [
        "alarm.triggered",
        "loc-shared",
        "Shared home: The burglar alarm is going off: Front Door.",
      ],
      ["flood", "loc-shared", "Shared home: Water detected at Laundry."],
    ]);
    expect(lines.join("\n")).not.toContain("Shared home");
  });
});

// T053 (FR-013, FR-042): after a gap, Ring's history is read from the catch-up mark, and the events
// the gap lost go to the outbox as late ones, under the ids their pushes would have had.
describe("Ingest: the catch-up", () => {
  const hour = 3_600_000;

  function entry(
    id: string,
    at: number,
    changes: Partial<RingHistoryEntry> = {},
  ): RingHistoryEntry {
    return {
      device_id: "42",
      location_id: "loc-1",
      device_type: "doorbell",
      ring_event_id: id,
      kind: "motion",
      person: false,
      occurred_at: at,
      name: "Front Door",
      ...changes,
    };
  }

  class FakeHistory implements RingHistoryPort {
    entries: readonly RingHistoryEntry[] = [];
    truncated = false;
    fails = false;
    /** The cameras whose own history cannot be read. */
    unread: readonly string[] = [];
    readonly asked: number[] = [];
    household: CameraHousehold = { location_id: "loc-1" };

    cameraHistory(
      sinceMs: number | HistoryStart,
    ): ReturnType<RingHistoryPort["cameraHistory"]> {
      const cameras = new Set([
        "42",
        ...this.entries.map((entry) => entry.device_id),
      ]);
      const marks = new Map<string, number>();
      for (const camera of cameras) {
        const mark =
          typeof sinceMs === "number"
            ? sinceMs
            : sinceMs(camera, this.household).from;
        this.asked.push(mark);
        marks.set(camera, mark);
      }
      if (this.fails) {
        return Promise.reject(
          new RingAdapterError("ring_unavailable", "Ring is down."),
        );
      }
      const isRead = (id: string) => !this.unread.includes(id);
      return Promise.resolve({
        entries: this.entries.filter(
          (found) =>
            isRead(found.device_id) &&
            found.occurred_at > (marks.get(found.device_id) ?? 0),
        ),
        truncated: this.truncated || this.unread.length > 0,
        completeCameras: this.truncated ? [] : [...cameras].filter(isRead),
        incompleteCameras: this.unread,
      });
    }
  }

  function catchUpIngest(
    store: OutboxStore,
    history: RingHistoryPort,
    paired = false,
    link = new LinkSlot(),
    changes: Partial<IngestOptions> = {},
  ): Ingest {
    const ingest = new Ingest({
      ...(paired && pairedSince(0)),
      ring: new ScenarioEngine(clock),
      outbox: store,
      link,
      clock,
      logger: new Logger({
        sink: (line) => lines.push(line),
        now: () => clock.now(),
        minLevel: "debug",
      }),
      pushOn: true,
      history,
      ...changes,
    });
    ingests.push(ingest);
    return ingest;
  }

  function pairedSince(activeFrom: number): Partial<IngestOptions> {
    return {
      pairedCameras: [
        {
          activeFrom: new Date(activeFrom).toISOString(),
          accountId: "owner",
          ringDeviceId: "provider",
          ringHouseholdId: "home",
          locationId: "loc-1",
          deviceId: "42",
        },
      ],
    };
  }

  /** One run over a shared outbox and history, as after a restart with these settings. */
  async function runWith(
    changes: Partial<IngestOptions>,
    { store, history }: { store: OutboxStore; history: FakeHistory },
  ): Promise<string[]> {
    const ingest = catchUpIngest(store, history, false, undefined, changes);
    await ingest.catchUp(signal);
    await ingest.stop();
    const events = await store.takeDueEvents(signal);
    for (const { eventId } of events) await store.acknowledge(eventId, signal);
    return events.map(({ eventId }) => eventId);
  }

  /** A home that read its camera for the first time an hour ago, under these settings. */
  async function homeReadBefore(
    changes: Partial<IngestOptions> = {},
    household: CameraHousehold = { location_id: "loc-1" },
  ) {
    clock = new FakeClock(START - hour);
    const home = { store: await openStore(), history: new FakeHistory() };
    home.history.household = household;
    await home.store.startCatchup(START - 3 * hour, signal);
    expect(await runWith(changes, home)).toEqual([]);
    await clock.advance(hour);
    return home;
  }

  it("counts a signed callback it cannot keep: refused until it knows the camera, dropped by a rule (K8)", async () => {
    const store = await openStore();
    const ingest = catchUpIngest(store, new FakeHistory(), true);
    const [device] = standardHome().devices.filter(
      (d) => d.type === "doorbell",
    );
    if (!device) throw new Error("The standard home has a doorbell.");
    const intake = (deviceId: string) => ({
      pair: {
        activeFrom: new Date(0).toISOString(),
        accountId: "owner",
        ringDeviceId: "provider",
        ringHouseholdId: "home",
        locationId: device.location_id,
        deviceId,
      },
      receipt: {
        account: "owner",
        deviceId: "provider",
        eventId: "press",
        kind: "ding" as const,
        time: START,
        components: [],
      },
      linkedAt: 0,
      eventId: "ring-recording-press",
      remember: () => undefined,
    });
    await expect(ingest.pairedRecording(intake("42"))).rejects.toThrow();
    ingest.start();
    await ingest.inventoryRequested(signal);
    await expect(ingest.pairedRecording(intake("no-such"))).rejects.toThrow();
    ingest.applyEventRules([
      {
        location_id: device.location_id,
        camera_id: device.device_id,
        action: "drop",
      },
    ]);
    await ingest.pairedRecording(intake(device.device_id));
    expect((await store.eventBacklog(signal)).count).toBe(0);
    const codes = lines.filter((l) => l.includes("ingest_callback_discarded"));
    expect(codes).toHaveLength(3);
    expect(codes[1]).toContain("camera_unknown");
    expect(codes[2]).toContain("dropped_by_rule");
  });

  it("finds a press from an outage that began before the first catch-up", async () => {
    const store = await openStore();
    const history = new FakeHistory();
    const first = catchUpIngest(store, history);
    first.start();
    await clock.advance(30_000);
    await first.stop();
    history.entries = [entry("9000001", START + 2 * 60_000)];
    await clock.advance(5 * 60_000);
    const second = catchUpIngest(store, history);
    second.start();
    await second.catchUp(signal);
    expect((await store.eventBacklog(signal)).count).toBe(1);
    await second.stop();
  });

  it("starts tracking at its first run, and recovers nothing then", async () => {
    const store = await openStore();
    const history = new FakeHistory();
    history.entries = [entry("9000001", START - hour)];
    const ingest = catchUpIngest(store, history);

    await expect(ingest.catchUp(signal)).resolves.toEqual({
      outcome: "started",
    });

    expect(await store.catchupStart(signal)).toBe(START);
    await expect(store.eventBacklog(signal)).resolves.toMatchObject({
      count: 0,
    });
    expect(history.asked).toEqual([]);
  });

  it("recovers what a 3-hour gap lost, oldest first, as late events under their push ids, and moves the mark", async () => {
    const store = await openStore();
    const history = new FakeHistory();
    const ingest = catchUpIngest(store, history);
    await store.startCatchup(START - 3 * hour, signal);
    history.entries = [
      entry("9000003", START - 10 * 60_000, { kind: "ding" }),
      entry("9000002", START - hour, { person: true }),
      entry("9000001", START - 2 * hour),
      entry("9000000", START - 4 * hour),
    ];

    const result = await ingest.catchUp(signal);

    expect(result).toEqual({
      outcome: "recovered",
      recovered: 3,
      duplicates: 0,
      limited: false,
      incompleteCameras: [],
    });
    const events = await store.takeDueEvents(signal);
    expect(events.map((event) => event.eventId)).toEqual([
      "9000001-m",
      "9000002-p",
      "9000003-d",
    ]);
    for (const event of events) {
      expect(eventSchema.safeParse(event.body).success).toBe(true);
      expect(event.body).toMatchObject({
        from_history: true,
        received_at: formatUtc(START),
      });
    }
    expect(events[1]?.body).toMatchObject({
      kind: "motion",
      person: true,
      device_type: "doorbell",
      occurred_at: formatUtc(START - hour),
    });
    expect(history.asked).toEqual([START - 3 * hour]);
    expect((await store.cameraCheckpoints(signal)).get("42")).toBe(START);
    expect(lines.join("\n")).not.toContain("Front Door");
  });

  it("tries again when one camera could not be read, keeps the batch open, and repeats no other camera's event", async () => {
    const store = await openStore();
    const history = new FakeHistory();
    const slot = new LinkSlot();
    const ingest = catchUpIngest(store, history, false, slot);
    await store.startCatchup(START - hour, signal);
    const quiet = { sink: () => undefined, now: () => 0 };
    slot.put(
      createLinkPair(new Logger({ ...quiet, minLevel: "debug" })).dialer,
    );
    await ingest.sessionOpened("session-one", signal);
    history.entries = [
      entry("read", START - 2),
      entry("missed", START - 1, { device_id: "other-camera", kind: "ding" }),
    ];
    history.unread = ["other-camera"];
    const written: string[] = [];
    const markers: string[] = [];
    const collect = async () => {
      await store.markAllUnsent(signal);
      for (const { eventId } of await store.takeDueEvents(signal)) {
        written.push(eventId);
        await store.acknowledge(eventId, signal);
      }
      for (const { kind, messageId } of await store.takeDue(100, signal)) {
        if (kind === "catchup_done") markers.push(kind);
        await store.acknowledge(messageId, signal);
      }
    };

    await ingest.catchUpIfDue(signal);
    await collect();
    expect(written).toEqual(["read-m"]);
    expect(markers).toEqual([]);
    expect([...(await store.cameraCheckpoints(signal)).keys()]).toEqual(["42"]);

    history.unread = [];
    await clock.advance(5 * 60_000);
    await ingest.catchUpIfDue(signal);
    await collect();
    expect(markers).toEqual(["catchup_done"]);
    // No regular read of this camera ever finished, so only the next regular one tells its press.
    expect(written).toEqual(["read-m"]);
    await clock.advance(54 * 60_000);
    await ingest.catchUpIfDue(signal);
    await collect();
    expect(written).toEqual(["read-m"]);
    await clock.advance(60_000);
    await ingest.catchUpIfDue(signal);
    await collect();
    expect(written).toEqual(["read-m", "missed-d"]);
  });

  it("keeps community catch-up for the unpaired camera only", async () => {
    const store = await openStore(),
      history = new FakeHistory();
    const ingest = catchUpIngest(store, history, true);
    await store.startCatchup(START - hour, signal);
    history.entries = [
      entry("paired", START - 1),
      entry("unpaired", START - 1, { device_id: "other-camera" }),
    ];
    await ingest.catchUp(signal);
    expect((await store.takeDueEvents(signal)).map((e) => e.eventId)).toEqual([
      "unpaired-m",
    ]);
  });

  describe("after a camera's pairing or its rules changed", () => {
    const minute = 60_000;
    const press = (id: string, minutesAgo: number) =>
      entry(id, START - minutesAgo * minute, { kind: "ding" });
    const unpaired: Partial<IngestOptions> = {};
    const later = pairedSince(START + 5 * hour);
    let home: { store: OutboxStore; history: FakeHistory };
    beforeEach(async () => {
      home = { store: await openStore(), history: new FakeHistory() };
      await home.store.startCatchup(START - 3 * hour, signal);
    });

    it.each([
      ["removed", unpaired],
      ["set to start later", later],
    ])(
      "does not tell a press again that its callback told, when the pairing was %s",
      async (_change, next) => {
        home = await homeReadBefore(pairedSince(0));
        home.history.entries = [press("told", 10)];
        expect(await runWith(pairedSince(0), home)).toEqual([]);
        await clock.advance(minute);
        // Ring lists this one only now. Its callback came while the pairing held.
        home.history.entries = [press("told", 10), press("listed-late", 40)];
        expect(await runWith(next, home)).toEqual([]);
        await clock.advance(minute);
        home.history.entries = [
          entry("new", START + minute + 1, { kind: "ding" }),
        ];
        expect(await runWith(next, home)).toEqual(["new-d"]);
      },
    );

    it("still finds a press from before a pairing that Ring lists late, while nothing changes", async () => {
      const pairing = pairedSince(START - 5 * minute);
      home = await homeReadBefore(pairing);
      expect(await runWith(pairing, home)).toEqual([]);
      await clock.advance(minute);
      home.history.entries = [press("before", 10), press("during", 4)];
      expect(await runWith(pairing, home)).toEqual(["before-d"]);
    });

    it("still tells a press when the camera's history could not be read while it was paired", async () => {
      home.history.truncated = true;
      home.history.entries = [press("unsure", 10)];
      expect(await runWith(pairedSince(0), home)).toEqual([]);
      home.history.truncated = false;
      expect(await runWith(unpaired, home)).toEqual(["unsure-d"]);
    });

    it("keeps silent about what a rule dropped, also after the rule is gone", async () => {
      const eventRules = [
        {
          location_id: "loc-1",
          camera_id: "42",
          kind: "doorbell.ding",
          action: "drop",
        },
      ] satisfies IngestOptions["eventRules"];
      home = await homeReadBefore({ eventRules });
      home.history.entries = [press("dropped", 10)];
      expect(await runWith({ eventRules }, home)).toEqual([]);
      await clock.advance(minute);
      // Ring lists this one only now. The rule held when the hour was read.
      home.history.entries = [press("dropped", 10), press("listed-late", 40)];
      expect(await runWith({}, home)).toEqual([]);
      await clock.advance(minute);
      expect(await runWith({}, home)).toEqual([]);
    });
  });

  it.each<[string, CameraHousehold, CameraHousehold, string[]]>([
    ["moved", { location_id: "loc-1" }, { location_id: "loc-2" }, ["known-d"]],
    [
      "was shared before",
      { location_id: "loc-1", ownership: "shared" },
      { location_id: "loc-1" },
      [],
    ],
  ])(
    "does not tell a household about the time before it had a camera that %s",
    async (_change, before, after, told) => {
      const home = await homeReadBefore({}, before);
      const press = (id: string, at: number, household: CameraHousehold) =>
        entry(id, at, { kind: "ding", ...household });
      const known = START - 10 * 60_000;
      home.history.entries = [press("known", known, before)];
      expect(await runWith({}, home)).toEqual(told);
      home.history.household = after;
      home.history.entries = [
        press("known", known, after),
        press("listed-late", START - 40 * 60_000, after),
      ];
      for (let read = 0; read < 2; read += 1) {
        await clock.advance(60_000);
        expect(await runWith({}, home)).toEqual([]);
      }
      home.history.entries = [press("new", clock.now() + 1, after)];
      await clock.advance(60_000);
      expect(await runWith({}, home)).toEqual(["new-d"]);
    },
  );

  // DRIFT-002-17: Ring keeps one ID for a doorbell's whole visit.
  it.each(["live", "history"])(
    "tells a press that Ring lists late under the ID of a person told from %s",
    async (source) => {
      const home = await homeReadBefore();
      const person = entry("visit", START - 10 * 60_000, { person: true });
      if (source === "live") {
        const ingest = catchUpIngest(home.store, home.history);
        ingest.pushReceived({
          device_id: "42",
          location_id: "loc-1",
          device_type: "doorbell",
          payload: {
            android_config: { category: "com.ring.pn.live-event.motion" },
            analytics: { triggered_at: person.occurred_at },
            data: { event: { ding: { id: "visit", subtype: "human" } } },
          },
        });
        await ingest.flush();
        await ingest.stop();
      } else home.history.entries = [person];
      expect(await runWith({}, home)).toEqual(["visit-p"]);
      await clock.advance(60_000);
      const press = entry("visit", START - 9 * 60_000, { kind: "ding" });
      home.history.entries = [person, press];
      expect(await runWith({}, home)).toEqual(["visit-d"]);
    },
  );

  describe("the reads between two regular ones", () => {
    const minute = 60_000;
    const eventRules = [
      {
        location_id: "loc-1",
        camera_id: "42",
        kind: "motion",
        action: "store_only",
      },
    ] satisfies IngestOptions["eventRules"];
    let store: OutboxStore;
    let history: FakeHistory;
    beforeEach(async () => {
      store = await openStore();
      history = new FakeHistory();
      await store.startCatchup(START - hour, signal);
    });
    async function openHome(changes: Partial<IngestOptions> = {}) {
      const slot = new LinkSlot();
      const logger = new Logger({
        sink: () => undefined,
        now: () => 0,
        minLevel: "debug",
      });
      slot.put(createLinkPair(logger).dialer);
      const ingest = catchUpIngest(store, history, false, slot, changes);
      await ingest.sessionOpened("session", signal);
      return ingest;
    }
    /** Runs the scheduler's check each minute and gives the events it sent. */
    async function ticks(ingest: Ingest, minutes: number): Promise<string[]> {
      const told: string[] = [];
      for (let n = 0; n < minutes; n += 1) {
        await ingest.catchUpIfDue(signal);
        await store.markAllUnsent(signal);
        for (const { eventId } of await store.takeDueEvents(signal)) {
          told.push(eventId);
          await store.acknowledge(eventId, signal);
        }
        for (const { messageId } of await store.takeDue(100, signal))
          await store.acknowledge(messageId, signal);
        await clock.advance(minute);
      }
      return told;
    }

    it("lose no press that Ring lists after them, when a rule then changes", async () => {
      // The camera's history fails at first, so it is read again within minutes.
      history.unread = ["42"];
      let ingest = await openHome();
      expect(await ticks(ingest, 1)).toEqual([]);
      history.unread = [];
      expect(await ticks(ingest, 5)).toEqual([]);
      await ingest.stop();
      history.entries = [entry("late", START + 5_000, { kind: "ding" })];
      ingest = await openHome({ eventRules });
      expect(await ticks(ingest, 1)).toEqual(["late-d"]);
    });

    it("do not move the regular ones", async () => {
      const ingest = await openHome();
      const minutes: number[] = [];
      for (let n = 0; n <= 70; n += 1) {
        const before = history.asked.length;
        await ticks(ingest, 1);
        if (history.asked.length > before) minutes.push(n);
      }
      // The batch ends after 15 minutes without an inventory; the session is then no longer new.
      expect(minutes).toContain(60);
      expect(minutes.filter((n) => n > 0 && n < 60).length).toBeGreaterThan(0);
      expect(await store.cameraCheckpoints(signal)).toEqual(
        new Map([["42", START + 60 * minute]]),
      );
    });

    it.each([
      ["half a minute", 0.5],
      ["3 minutes", 3],
      ["14 minutes", 14],
    ])("leave a press to its push for %s", async (_title, minutes) => {
      const ingest = await openHome();
      await ticks(ingest, 1);
      const pressAt = (id: string, at: number) =>
        entry(id, at, { kind: "ding" });
      const pushed = pressAt("pushed", clock.now());
      await clock.advance(minutes * minute);
      history.entries = [pushed];
      await ingest.catchUp(signal, false);
      ingest.pushReceived({
        device_id: "42",
        location_id: "loc-1",
        device_type: "doorbell",
        payload: {
          android_config: { category: "com.ring.pn.live-event.ding" },
          analytics: { triggered_at: pushed.occurred_at },
          data: { event: { ding: { id: "pushed", subtype: "ding" } } },
        },
      });
      await ingest.flush();
      await store.markAllUnsent(signal);
      const events = await store.takeDueEvents(signal);
      expect(events.map(({ eventId }) => eventId)).toEqual(["pushed-d"]);
      expect(events[0]?.body.from_history).not.toBe(true);
    });

    it("find a press whose push was lost, as soon as no push is expected", async () => {
      const ingest = await openHome();
      expect(await ticks(ingest, 8)).toEqual([]);
      history.entries = [entry("not-pushed", clock.now(), { kind: "ding" })];
      // The session is no longer new when the wait ends.
      expect(await ticks(ingest, 15)).toEqual([]);
      expect(await ticks(ingest, 1)).toEqual(["not-pushed-d"]);
      expect(await ticks(ingest, 60)).toEqual([]);
    });

    it("leave a press that a rule dropped to the regular read, when the rule is gone", async () => {
      const ingest = await openHome();
      await ticks(ingest, 1);
      const rules = [
        {
          location_id: "loc-1",
          camera_id: "42",
          kind: "doorbell.ding",
          action: "drop" as const,
        },
      ];
      await ingest.updateEventRules(rules);
      history.entries = [entry("dropped", clock.now(), { kind: "ding" })];
      await clock.advance(minute);
      await ingest.updateEventRules([]);
      await clock.advance(20 * minute);
      await ingest.catchUp(signal, false);
      expect(await store.takeDueEvents(signal)).toEqual([]);
      // The release before reads only then, and by the rules of that time.
      await ingest.updateEventRules(rules);
      expect(await ticks(ingest, 60)).toEqual([]);
    });

    it("find a press, and leave a motion to the regular read, when its label is final", async () => {
      ({ store, history } = await homeReadBefore());
      const ingest = await openHome();
      await ticks(ingest, 1);
      const press = entry("press", START - minute, { kind: "ding" });
      const motion = (person: boolean) =>
        entry("motion", START - 2 * minute, { person });
      history.entries = [press, motion(false)];
      expect(await ticks(ingest, 15)).toEqual(["press-d"]);
      history.entries = [press, motion(true)];
      expect(await ticks(ingest, 60)).toEqual(["motion-p"]);
    });
  });

  describe("when Ring changes whether a motion shows a person", () => {
    const motion = (person: boolean) =>
      entry("one", START - 10 * 60_000, { person });
    const labels = [
      ["a person, then plain", true, "one-p"],
      ["plain, then a person", false, "one-m"],
    ] as const;

    it.each(labels)(
      "tells it once from two reads: %s",
      async (_order, first, told) => {
        const home = await homeReadBefore();
        home.history.entries = [motion(first)];
        expect(await runWith({}, home)).toEqual([told]);
        await clock.advance(60_000);
        home.history.entries = [motion(!first)];
        expect(await runWith({}, home)).toEqual([]);
      },
    );

    it.each(labels)(
      "tells it once from a read of the last release and one of this: %s",
      async (_order, first) => {
        const home = { store: await openStore(), history: new FakeHistory() };
        await home.store.startCatchup(START - 3 * hour, signal);
        // The release before kept only the place it had read to.
        await home.store.checkpointCamera("42", START, signal);
        home.history.entries = [motion(!first)];
        await clock.advance(60_000);
        expect(await runWith({}, home)).toEqual([]);
        await clock.advance(60_000);
        expect(await runWith({}, home)).toEqual([]);
      },
    );

    it("does not add a row that Ring lists late to the live event", async () => {
      const store = await openStore();
      const history = new FakeHistory();
      await store.startCatchup(START - 3 * hour, signal);
      const ingest = catchUpIngest(store, history);
      ingest.pushReceived({
        device_id: "42",
        location_id: "loc-1",
        device_type: "doorbell",
        payload: {
          android_config: { category: "com.ring.pn.live-event.motion" },
          analytics: { triggered_at: START - 10 * 60_000 },
          data: { event: { ding: { id: "one", subtype: "human" } } },
        },
      });
      await ingest.flush();
      await ingest.catchUp(signal);
      await clock.advance(60_000);
      history.entries = [motion(false)];
      await ingest.catchUp(signal);
      const events = await store.takeDueEvents(signal);
      expect(events.map(({ eventId }) => eventId)).toEqual(["one-p"]);
    });
  });

  it("finds a press that Ring lists almost an hour late", async () => {
    const { store, history } = await homeReadBefore();
    const ingest = catchUpIngest(store, history);
    await ingest.catchUp(signal);
    history.entries = [entry("late", START - 59 * 60_000, { kind: "ding" })];
    await clock.advance(60_000);
    expect(await ingest.catchUp(signal)).toMatchObject({ recovered: 1 });
  });

  it("stores an event seen both by push and by catch-up once, even when the mark did not move with the push", async () => {
    const store = await openStore();
    const history = new FakeHistory();
    const ingest = catchUpIngest(store, history);
    await store.startCatchup(START - hour, signal);
    // The push was written, but the process ended before the mark moved.
    await store.appendEvent(
      "9000005-m",
      () => ({ event_id: "9000005-m" }),
      signal,
    );
    history.entries = [
      entry("9000005", START - 30 * 60_000),
      entry("9000004", START - 40 * 60_000),
    ];

    const result = await ingest.catchUp(signal);

    expect(result).toMatchObject({ recovered: 1, duplicates: 1 });
    const events = await store.takeDueEvents(signal);
    expect(events.map((event) => event.eventId).sort()).toEqual([
      "9000004-m",
      "9000005-m",
    ]);
  });

  it.each([
    ["regular reads", [true, true]],
    ["the reads between them", [false, false]],
    ["a regular read and one after it", [true, false]],
  ])(
    "reports a camera's gap of more than 24 hours once: %s",
    async (_title, reads) => {
      const store = await openStore();
      const history = new FakeHistory();
      const ingest = catchUpIngest(store, history);
      const camera = standardHome().devices.find(
        ({ type }) => type === "camera",
      );
      if (!camera) throw new Error("The simulated home has no camera.");
      history.entries = [entry("1", 0, { device_id: camera.device_id })];
      const reports = async () =>
        (await store.takeDueEvents(signal)).filter(
          ({ body }) => body.kind === "health.history_incomplete",
        );
      await store.startCatchup(START - 90 * hour, signal);
      await ingest.catchUp(signal);
      // A camera that was never read has no gap that this home knows of.
      expect(await reports()).toEqual([]);
      await clock.advance(30 * hour);
      // Before the inventory, nobody knows whom to tell. The gap must not be forgotten.
      await ingest.catchUp(signal);
      expect(await reports()).toEqual([]);
      await ingest.inventoryRequested(signal);
      for (const isRegular of reads) {
        await ingest.catchUp(signal, isRegular);
        await store.endRecoveryBatch([], signal);
      }
      const places = await store.cameraCheckpoints(signal);
      expect(places.get(camera.device_id)).toBe(clock.now());
      expect(await reports()).toMatchObject([
        { body: { location_id: camera.location_id } },
      ]);
    },
  );

  it("recovers only 24 hours of a 30-hour gap and says so", async () => {
    const store = await openStore();
    const history = new FakeHistory();
    const ingest = catchUpIngest(store, history);
    await store.startCatchup(START - 30 * hour, signal);

    const result = await ingest.catchUp(signal);

    expect(history.asked).toEqual([START - 24 * hour]);
    expect(result).toMatchObject({ outcome: "recovered", limited: true });
    expect(lines.join("\n")).toContain("ingest_catchup_limited");
  });

  it("says so when Ring's history stopped short, keeps what it found, and recovers the older unread event on retry", async () => {
    const store = await openStore();
    const history = new FakeHistory();
    history.truncated = true;
    history.entries = [entry("9000001", START - hour)];
    const ingest = catchUpIngest(store, history);
    await store.startCatchup(START - 2 * hour, signal);

    const result = await ingest.catchUp(signal);

    expect(result).toMatchObject({ recovered: 1, limited: true });
    history.truncated = false;
    history.entries = [
      entry("9000002", START - 1.5 * hour),
      ...history.entries,
    ];
    expect(await ingest.catchUp(signal)).toMatchObject({
      recovered: 1,
      duplicates: 1,
    });
  });

  it("recovers an earlier missed event on another camera", async () => {
    const store = await openStore();
    const history = new FakeHistory();
    const ingest = catchUpIngest(store, history);
    await store.startCatchup(START - 2 * hour, signal);
    history.entries = [entry("9000001", START - hour)];
    await ingest.catchUp(signal);
    history.entries = [
      entry("9000002", START - 1.5 * hour, { device_id: "43" }),
    ];
    expect(await ingest.catchUp(signal)).toMatchObject({ recovered: 1 });
  });

  it("changes nothing when Ring is down, so the next run reads the same gap", async () => {
    const store = await openStore();
    const history = new FakeHistory();
    history.fails = true;
    const ingest = catchUpIngest(store, history);
    await store.startCatchup(START - hour, signal);

    await expect(ingest.catchUp(signal)).resolves.toEqual({
      outcome: "ring_unavailable",
    });

    expect(await store.catchupStart(signal)).toBe(START - hour);
    await expect(store.eventBacklog(signal)).resolves.toMatchObject({
      count: 0,
    });
  });

  it("leaves the history checkpoint alone when a live push arrives", async () => {
    const store = await openStore();
    const ingest = catchUpIngest(store, new FakeHistory());

    ingest.pushReceived({
      device_id: "42",
      location_id: "loc-1",
      device_type: "doorbell",
      payload: {
        android_config: { category: "com.ring.pn.live-event.motion" },
        analytics: { triggered_at: START - 5_000 },
        data: { event: { ding: { id: "9000009" } } },
      },
    });
    await ingest.flush();

    expect(await store.catchupStart(signal)).toBeUndefined();
    expect((await store.cameraCheckpoints(signal)).size).toBe(0);
  });

  it("runs when due: at the first check, then at most once an hour", async () => {
    const store = await openStore();
    const history = new FakeHistory();
    const ingest = catchUpIngest(store, history);
    await store.startCatchup(START - hour, signal);

    await ingest.catchUpIfDue(signal);
    await clock.advance(30 * 60_000);
    await ingest.catchUpIfDue(signal);
    expect(history.asked).toHaveLength(1);

    await clock.advance(31 * 60_000);
    await ingest.catchUpIfDue(signal);
    expect(history.asked).toHaveLength(2);
  });
});
