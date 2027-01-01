// The event path end to end (T044 with T047; FR-008, FR-042, SC-002): the home part and the core in
// one process, the simulated home's doorbell pushing through the real Push Listener, Normalize,
// Ingest, the outbox, the link, Connector Link and the Event manager into the core's Event Log.
// The three independent tests of tasks.md Phase 3:
//   1. a doorbell press appears in the core's log exactly once, with its priority from the policy;
//   2. the same event sent again, as when the core stopped between its commit and its ack, leaves
//      one event in the log and an empty backlog at home;
//   3. a link down for a minute loses nothing: every event arrives, in order per location.
import { afterEach, describe, expect, it } from "vitest";
import { setTimeout as delay } from "node:timers/promises";
import { Delivery } from "../../src/core/clients/delivery/index.ts";
import {
  clientWantsEvent,
  savePushRule,
} from "../../src/core/access/settings/index.ts";
import {
  DeliveryKeySource,
  SubscriptionsStore,
} from "../../src/core/access/subscriptions/index.ts";
import { memorySecrets } from "./core-fixture.ts";
import { OutboxStore } from "../../src/connector/access/outbox-store/index.ts";
import type {
  RingPush,
  RingPushPort,
} from "../../src/connector/access/ring-adapter/index.ts";
import { assembleCore } from "../../src/host/core-assembly.ts";
import type { CoreAssembly } from "../../src/host/core-assembly.ts";
import { assembleHome } from "../../src/host/home-assembly.ts";
import type { HomeAssembly } from "../../src/host/home-assembly.ts";
import { FakeClock, formatUtc } from "../../src/utilities/clock/index.ts";
import type { CommonSettings } from "../../src/utilities/config/index.ts";
import { createLinkPair } from "../../src/utilities/link-transport/index.ts";
import type {
  DialOutcome,
  LinkPair,
} from "../../src/utilities/link-transport/index.ts";
import { Logger } from "../../src/utilities/logging/index.ts";
import {
  CORE_MIGRATIONS,
  openSqliteQueryLayer,
  runMigrations,
} from "../../src/utilities/query-layer/index.ts";
import type { QueryLayer } from "../../src/utilities/query-layer/index.ts";
import {
  generateSigningKeyPair,
  generateSealingKey,
  Secret,
  signingKeyId,
} from "../../src/utilities/security/index.ts";
import type { SigningKeyPair } from "../../src/utilities/security/index.ts";
import {
  ScenarioEngine,
  STANDARD_LOCATION_ID,
  standardHome,
} from "../scenarios/index.ts";
import { driveFor, driveUntil } from "../support/index.ts";

const START = Date.UTC(2026, 10, 18, 9, 0, 0);
const CODE = "home-code-1";
const DOWN_MS = 60_000;
const DOOR_NAME = "דלת כניסה";
const SETTINGS: CommonSettings = {
  mode: "all-in-one",
  logLevel: "debug",
  readsPerHour: 600,
  batteryThresholdPct: 20,
  staleAfterMs: 120_000,
  eventRetentionDays: 30,
};

function never(): AbortSignal {
  return new AbortController().signal;
}

/** Ring's push for the simulated home: the doorbells' notifications, sent by the test. */
class DoorbellPush implements RingPushPort {
  readonly #listeners = new Set<(push: RingPush) => void>();

  watchPush(listener: (push: RingPush) => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /** A press of `deviceId`, as Ring's version 2 notification, with Ring's own event id. */
  press(deviceId: string, ringEventId: string, at: number): void {
    const payload = {
      version: "2.0.0",
      android_config: {
        category: "com.ring.pn.live-event.ding",
        body: "There is someone at your door",
      },
      analytics: { triggered_at: at, referring_item_id: ringEventId },
      data: {
        device: { id: Number(deviceId), kind: "doorbell_v4", name: DOOR_NAME },
        event: {
          ding: {
            id: ringEventId,
            created_at: new Date(at).toISOString(),
            subtype: "ding",
          },
        },
        location: { id: STANDARD_LOCATION_ID },
      },
    };
    for (const listener of this.#listeners) {
      listener({
        device_id: deviceId,
        location_id: STANDARD_LOCATION_ID,
        device_type: "doorbell",
        payload,
      });
    }
  }
}

interface StoredRow {
  readonly event_id: string;
  readonly location_id: string;
  readonly seq: number;
  readonly kind: string;
  readonly priority: string;
  readonly late: number | boolean;
}

interface Rig {
  readonly logger: Logger;
  readonly clock: FakeClock;
  readonly layer: QueryLayer;
  readonly lines: string[];
  readonly push: DoorbellPush;
  readonly core: CoreAssembly;
  readonly home: HomeAssembly;
  readonly outbox: OutboxStore;
  /** The links dialled so far; the last is the current one. */
  readonly pairs: LinkPair[];
  /** While true, the home's dial finds the core unreachable. */
  readonly link: { down: boolean };
  readonly doorbellId: string;
  events(): Promise<readonly StoredRow[]>;
}

const cleanups: (() => Promise<void>)[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }
});

async function enroll(core: CoreAssembly, key: SigningKeyPair): Promise<void> {
  await core.settings.requestEnrollment(
    { public_key: key.publicKey, code: CODE },
    never(),
  );
  await core.settings.approveEnrollment(signingKeyId(key.publicKey), never());
}

async function rig(): Promise<Rig> {
  const clock = new FakeClock(START);
  const layer = openSqliteQueryLayer(":memory:", { clock });
  await runMigrations(layer, CORE_MIGRATIONS, { clock }, never());
  cleanups.push(() => layer.close());
  const lines: string[] = [];
  const logger = new Logger({
    sink: (line) => lines.push(line),
    now: () => clock.now(),
    minLevel: "debug",
  });
  const key = await generateSigningKeyPair();
  const core = assembleCore({
    store: layer,
    clock,
    logger: logger.with({ component: "core" }),
    settings: SETTINGS,
    leaseHolder: "core-a",
  });
  cleanups.push(() => core.stop());
  await enroll(core, key);
  core.start();
  await driveUntil(clock, () => core.links.serving);

  const pairs: LinkPair[] = [];
  const link = { down: false };
  const dial = (): Promise<DialOutcome> => {
    if (link.down) {
      return Promise.resolve({ kind: "unreachable" });
    }
    const pair = createLinkPair(logger);
    pairs.push(pair);
    core.links.accept(pair.acceptor);
    return Promise.resolve({ kind: "connected", link: pair.dialer });
  };
  const outbox = await OutboxStore.open(
    { path: ":memory:", clock, random: () => 0.5 },
    never(),
  );
  const push = new DoorbellPush();
  const home = assembleHome({
    ring: new ScenarioEngine(clock, {
      ...standardHome(),
      devices: standardHome().devices.map((d) =>
        d.power_mode === "battery"
          ? { ...d, battery_pct: 90, battery_low: false }
          : d,
      ),
    }),
    push,
    outbox,
    dial,
    identity: { key, enrollmentCode: CODE, connectorVersion: "0.2.0" },
    clock,
    logger: logger.with({ component: "home" }),
  });
  cleanups.push(async () => {
    await home.stop();
    await outbox.close();
  });
  home.start();
  const devices = standardHome().devices;
  await driveUntil(
    clock,
    async () =>
      (await core.state.devices({}, never())).length === devices.length,
  );
  const doorbell = devices.find((device) => device.type === "doorbell");
  if (doorbell === undefined) {
    throw new Error("The standard home has no doorbell.");
  }
  return {
    logger,
    clock,
    layer,
    lines,
    push,
    core,
    home,
    outbox,
    pairs,
    link,
    doorbellId: doorbell.device_id,
    events: async () =>
      (await layer.all(
        {
          sql: "SELECT event_id, location_id, seq, kind, priority, late FROM event ORDER BY location_id, seq",
          params: {},
        },
        never(),
      )) as unknown as StoredRow[],
  };
}

async function backlog(test: Rig): Promise<number> {
  return (await test.outbox.eventBacklog(never())).count;
}

// D02 measures dispatch after persistence. No network or real subscription is used.
it.each([0, 1, 2])(
  "measures sensor bursts with %i LOW webhook opt-ins",
  async (optIns) => {
    const test = await rig();
    const readers = ["reader-a", "reader-b"];
    const batches = 32;
    const sensors = 10;
    let preferenceReads = 0;
    let labelReads = 0;
    let bytes = 0;
    const starts = new Map<string, number>();
    const lowStarts = new Map<string, number>();
    const lowSamples: number[] = [];
    const samples: number[] = [];
    const received = new Set<string>();
    const delivery = new Delivery({
      leaseTerm: () => undefined,
      subscriptions: new SubscriptionsStore({
        store: test.layer,
        clock: test.clock,
        key: new DeliveryKeySource({
          secrets: memorySecrets(
            Buffer.from(generateSealingKey()).toString("base64"),
          ),
        }),
      }),
      allowedHosts: ["callback.example.test"],
      transport: (request) => {
        const data = JSON.parse(request.body) as {
          challenge?: string;
          eventId: string;
        };
        if (data.challenge)
          return Promise.resolve({
            status: 200,
            body: JSON.stringify({ challenge: data.challenge }),
          });
        const begin = starts.get(data.eventId);
        if (begin !== undefined) samples.push(performance.now() - begin);
        const lowBegin = lowStarts.get(data.eventId);
        if (lowBegin !== undefined)
          lowSamples.push(performance.now() - lowBegin);
        received.add(String(request.url) + "/" + data.eventId);
        bytes += Buffer.byteLength(request.body);
        return Promise.resolve({ status: 204, body: "" });
      },
      clientWants: (client, event, fallback, signal) => {
        if (event.priority === "LOW") preferenceReads++;
        return clientWantsEvent(test.layer, client, event, fallback, signal);
      },
      pushedFrom: () => Promise.resolve("allowed"),
      clientAllowed: () => Promise.resolve(true),
      deviceLabel: (id, signal) => {
        labelReads++;
        return test.core.state.device(id, signal);
      },
      clock: test.clock,
      logger: test.logger,
    });
    cleanups.push(() => delivery.stop());
    for (const [index, clientId] of readers.entries()) {
      if (index < optIns)
        await savePushRule(
          test.layer,
          clientId,
          { location_id: "fixture", priority: "LOW", enabled: true },
          START,
          never(),
        );
      await delivery.subscribe(
        {
          clientId,
          name: "ring.event",
          mode: "webhook",
          url: "https://callback.example.test/" + clientId,
          secret: new Secret(
            "whsec_" + Buffer.from(generateSealingKey()).toString("base64"),
          ),
        },
        never(),
      );
    }
    const before = process.cpuUsage();
    for (let batch = 0; batch < batches; batch++) {
      for (let sensor = 0; sensor <= sensors; sensor++) {
        const high = sensor === sensors;
        const seq = batch * (sensors + 1) + sensor + 1;
        const id = String(seq);
        if (high) starts.set(id, performance.now());
        else lowStarts.set(id, performance.now());
        delivery.eventStored({
          epoch: 1,
          event: {
            event_id: id,
            seq,
            location_id: "fixture",
            device_id: "sensor-" + String(sensor),
            kind: high ? "doorbell.ding" : "motion",
            priority: high ? "HIGH" : "LOW",
            summary: high ? "Doorbell" : "Motion",
            occurred_at: START,
            received_at: START,
            stored_at: START,
            late: false,
          },
        });
      }
      await new Promise<void>((resolve) => setImmediate(resolve));
    }
    const cpu = process.cpuUsage(before);
    expect(preferenceReads).toBe(batches * sensors * readers.length);
    expect(labelReads).toBe(batches * (sensors + 1));
    expect(samples).toHaveLength(batches * readers.length);
    expect(lowSamples).toHaveLength(batches * sensors * optIns);
    for (const [index, reader] of readers.entries()) {
      const prefix = "https://callback.example.test/" + reader + "/";
      for (const id of lowStarts.keys())
        expect(received.has(prefix + id)).toBe(index < optIns);
      for (const id of starts.keys())
        expect(received.has(prefix + id)).toBe(true);
    }
    expect(received.size).toBe(samples.length + batches * sensors * optIns);
    const p95 = samples.sort((a, b) => a - b)[
      Math.ceil(samples.length * 0.95) - 1
    ];
    const lowP95 = lowSamples.sort((a, b) => a - b)[
      Math.ceil(lowSamples.length * 0.95) - 1
    ];
    console.info("D02 dispatch", {
      optIns,
      preferenceReads,
      labelReads,
      posts: received.size,
      bytes,
      p95,
      lowP95,
      cpuMs: (cpu.user + cpu.system) / 1000,
    });
    expect(p95).toBeLessThanOrEqual(500);
    if (optIns > 0) expect(lowP95).toBeLessThanOrEqual(500);
  },
);

describe("the event path, home to core", () => {
  it("meets the 500 ms receive-to-webhook p95 with two stream readers and a slow preference lookup", async () => {
    const test = await rig();
    const started = new Map<string, number>();
    const latencies = new Map<string, number>();
    const slowReaderEvents: string[] = [];
    const fastReaderEvents: string[] = [];
    const delivery = new Delivery({
      leaseTerm: () => undefined,
      subscriptions: new SubscriptionsStore({
        store: test.layer,
        clock: test.clock,
        key: new DeliveryKeySource({
          secrets: memorySecrets(
            Buffer.from(generateSealingKey()).toString("base64"),
          ),
        }),
      }),
      allowedHosts: ["callback.example.test"],
      transport: (request) => {
        const body = JSON.parse(request.body) as {
          challenge?: string;
          eventId?: string;
        };
        if (body.challenge)
          return Promise.resolve({
            status: 200,
            body: JSON.stringify({ challenge: body.challenge }),
          });
        const id = body.eventId ?? "";
        const begin = started.get(id);
        if (begin === undefined || latencies.has(id))
          throw new Error("Unexpected webhook event");
        latencies.set(id, performance.now() - begin);
        return Promise.resolve({ status: 204, body: "" });
      },
      clientWants: async (client, event, fallback, signal) => {
        if (client === "slow-reader") await delay(750);
        return clientWantsEvent(test.layer, client, event, fallback, signal);
      },
      pushedFrom: async ({ locationId }, signal) =>
        (await test.core.state.location(locationId, signal))?.ownership ===
        "owned"
          ? "allowed"
          : "refused",
      clientAllowed: () => Promise.resolve(true),
      deviceLabel: (id, signal) => test.core.state.device(id, signal),
      clock: test.clock,
      logger: test.logger,
    });
    cleanups.push(() => delivery.stop());
    test.core.events.subscribe("event.stored", (message) => {
      delivery.eventStored(message);
    });
    delivery.listen(
      (event) => slowReaderEvents.push(event.event_id),
      "slow-reader",
    );
    delivery.listen(
      (event) => fastReaderEvents.push(event.event_id),
      "fast-reader",
    );
    await delivery.subscribe(
      {
        clientId: "webhook-reader",
        name: "ring.event",
        mode: "webhook",
        url: "https://callback.example.test/events",
        secret: new Secret(
          "whsec_" + Buffer.from(generateSealingKey()).toString("base64"),
        ),
      },
      never(),
    );
    for (let sample = 0; sample < 24; sample++) {
      const id = String(810000 + sample);
      started.set(id + "-d", performance.now());
      test.push.press(test.doorbellId, id, test.clock.now());
      await driveUntil(
        test.clock,
        async () => (await test.events()).length === sample + 1,
      );
    }
    await expect.poll(() => latencies.size).toBe(started.size);
    const p95 = [...latencies.values()].sort((a, b) => a - b)[
      Math.ceil(0.95 * latencies.size) - 1
    ];
    console.info(
      "Local receive-to-webhook p95 (ms):",
      p95,
      "samples:",
      latencies.size,
    );
    expect(p95).toBeLessThanOrEqual(500);
    await expect
      .poll(() => slowReaderEvents.length, { timeout: 3000 })
      .toBe(started.size);
    expect(new Set(slowReaderEvents)).toEqual(new Set(started.keys()));
    expect(new Set(fastReaderEvents)).toEqual(new Set(started.keys()));
  });

  it("stores a doorbell press exactly once, HIGH by the policy, and clears it from the home's outbox", async () => {
    const test = await rig();

    test.push.press(test.doorbellId, "7400000000000000001", test.clock.now());

    await driveUntil(
      test.clock,
      async () => (await test.events()).length === 1,
    );
    await driveUntil(test.clock, async () => (await backlog(test)) === 0);
    expect(await test.events()).toEqual([
      expect.objectContaining({
        event_id: "7400000000000000001-d",
        location_id: STANDARD_LOCATION_ID,
        seq: 1,
        kind: "doorbell.ding",
        priority: "HIGH",
      }),
    ]);
    await driveFor(test.clock, 60_000);
    expect(await test.events()).toHaveLength(1);
    expect(test.lines.join("\n")).not.toContain(DOOR_NAME);
  });

  it("writes an event once when the home sends it again after the core committed it, and empties the home's backlog", async () => {
    const test = await rig();
    test.push.press(test.doorbellId, "7400000000000000002", test.clock.now());
    await driveUntil(
      test.clock,
      async () => (await test.events()).length === 1,
    );
    await driveUntil(test.clock, async () => (await backlog(test)) === 0);

    // Ring repeats the push: the home knows it, and sends nothing (iteration 005).
    test.push.press(test.doorbellId, "7400000000000000002", test.clock.now());
    await driveFor(test.clock, 1_000);
    expect(await backlog(test)).toBe(0);

    // The ack never reached the home: the same event is in its outbox again, as before the ack.
    const at = formatUtc(test.clock.now());
    await test.outbox.appendEvent(
      "7400000000000000002-d",
      () => ({
        event_id: "7400000000000000002-d",
        location_id: STANDARD_LOCATION_ID,
        device_id: test.doorbellId,
        device_type: "doorbell",
        kind: "doorbell.ding",
        occurred_at: at,
        received_at: at,
        summary: "The doorbell was pressed.",
        from_history: false,
      }),
      never(),
    );

    await driveUntil(test.clock, () =>
      test.lines.some((line) =>
        line.includes("connector_link_event_duplicate"),
      ),
    );
    await driveUntil(test.clock, async () => (await backlog(test)) === 0);
    expect(await test.events()).toHaveLength(1);
  });

  it("loses nothing while the link is down for a minute: every event arrives, in order", async () => {
    const test = await rig();
    const read = (client: string, cursor?: string) =>
      test.core.inquiry.getEvents(
        { kind: "doorbell.ding", ...(cursor && { cursor }) },
        client,
        never(),
      );
    const first = (await read("reader-one")).data.next_cursor;
    test.push.press(test.doorbellId, "7400000000000000010", test.clock.now());
    await driveUntil(
      test.clock,
      async () => (await test.events()).length === 1,
    );
    await driveUntil(test.clock, async () => (await backlog(test)) === 0);
    const second = (await read("reader-two")).data.next_cursor;
    expect(first).toBeTruthy();
    expect(second).toBeTruthy();
    expect(second).not.toEqual(first);
    test.link.down = true;
    test.pairs.at(-1)?.drop();
    await driveUntil(test.clock, () => !test.home.linkUp());

    const ids = [
      "7400000000000000011",
      "7400000000000000012",
      "7400000000000000013",
    ];
    for (const id of ids) {
      test.push.press(test.doorbellId, id, test.clock.now());
      await driveFor(test.clock, 5_000);
    }
    await driveFor(test.clock, DOWN_MS - 15_000);
    expect(await test.events()).toHaveLength(1);
    expect(await backlog(test)).toBe(3);

    test.link.down = false;
    await driveUntil(
      test.clock,
      async () => (await test.events()).length === 4,
    );
    await driveUntil(test.clock, async () => (await backlog(test)) === 0);
    const replay = ids.map((id) => id + "-d");
    for (const [client, cursor, expected] of [
      ["reader-one", first, ["7400000000000000010-d", ...replay]],
      ["reader-two", second, replay],
    ] as const) {
      const page = await read(client, cursor);
      expect(page.data.events.map((event) => event.event_id)).toEqual(expected);
      expect((await read(client, page.data.next_cursor)).data.events).toEqual(
        [],
      );
    }
  });
});
