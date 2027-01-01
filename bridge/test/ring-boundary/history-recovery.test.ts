// The community catch-up over the real Ring Adapter (iteration 005, RW): what a page that Ring does
// not give, or gives damaged, may change. The adapter reads an hour more than it needs, and only
// the needed part may decide whether a camera's place moves.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  RING_CALL_LIMITS,
  RingCallGate,
} from "../../src/connector/access/ring-adapter/call-limits.ts";
import { RingApiAdapter } from "../../src/connector/access/ring-adapter/ring-api-adapter.ts";
import type { RingPush } from "../../src/connector/access/ring-adapter/index.ts";
import type { RingClientCameraEvent } from "../../src/connector/access/ring-adapter/ring-client.ts";
import { OutboxStore } from "../../src/connector/access/outbox-store/index.ts";
import { Ingest } from "../../src/connector/managers/ingest/index.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import type { EventRule } from "../../src/utilities/config/index.ts";
import { LinkSlot } from "../../src/utilities/link-transport/index.ts";
import { Logger } from "../../src/utilities/logging/index.ts";
import type { FakeCamera } from "../support/fake-ring-client.ts";
import { driveFakeClock, FakeRingClient } from "../support/fake-ring-client.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const START = Date.UTC(2026, 10, 6, 9, 0, 0);
const PAGE = 50;
const signal = new AbortController().signal;
const NO_PRESSES: readonly EventRule[] = [
  {
    location_id: "loc-1",
    camera_id: "42",
    kind: "doorbell.ding",
    action: "drop",
  },
];

let clock: FakeClock;
let store: OutboxStore;
let camera: FakeCamera;
let adapter: RingApiAdapter;
beforeEach(async () => {
  clock = new FakeClock(START);
  store = await OutboxStore.open({ path: ":memory:", clock }, signal);
  const client = new FakeRingClient();
  adapter = new RingApiAdapter({
    client,
    gate: new RingCallGate(clock, RING_CALL_LIMITS, () => 1),
    clock,
    logger: quiet(),
    saveRefreshToken: () => Promise.resolve(),
  });
  await driveFakeClock(clock, adapter.locations(signal));
  camera = client.locationsList[0]?.cameras[0] as FakeCamera;
});
afterEach(() => store.close());

function quiet(): Logger {
  return new Logger({
    sink: () => undefined,
    now: () => clock.now(),
    minLevel: "error",
  });
}

function row(id: string, at: number, kind = "motion"): RingClientCameraEvent {
  return { ding_id_str: id, created_at: new Date(at).toISOString(), kind };
}

function openHome(eventRules: readonly EventRule[] = []): Ingest {
  return new Ingest({
    ring: adapter,
    outbox: store,
    link: new LinkSlot(),
    clock,
    logger: quiet(),
    history: adapter,
    eventRules,
  });
}

/** One read by a home with these rules. Gives the presses it queued. */
async function pressesTold(eventRules: readonly EventRule[]) {
  const ingest = openHome(eventRules);
  const told = await pressesReadBy(ingest);
  await ingest.stop();
  return told;
}

/** One read by this home, a regular one unless told otherwise. Gives the presses it queued. */
async function pressesReadBy(
  ingest: Ingest,
  isRegular = true,
): Promise<string[]> {
  await driveFakeClock(clock, ingest.catchUp(signal, isRegular));
  const told: string[] = [];
  for (;;) {
    const events = await store.takeDueEvents(signal);
    if (events.length === 0) return told.filter((id) => id.endsWith("-d"));
    for (const { eventId } of events) {
      told.push(eventId);
      await store.acknowledge(eventId, signal);
    }
  }
}

/** Makes Ring's second page, which holds only what is older than needed, something else. */
function replaceSecondPage(page: () => ReturnType<FakeCamera["getEvents"]>) {
  const getEvents = camera.getEvents.bind(camera);
  camera.getEvents = (options) =>
    options?.pagination_key === undefined ? getEvents(options) : page();
}
const DAMAGED: RingClientCameraEvent = { created_at: "no time", kind: "ding" };

it.each<[string, () => void]>([
  [
    "a page of the hour before fails",
    () => {
      replaceSecondPage(() => Promise.reject(new Error("Ring said 503.")));
    },
  ],
  [
    "an entry of the hour before cannot be read",
    () => {
      replaceSecondPage(() => Promise.resolve({ events: [DAMAGED] }));
    },
  ],
  [
    "an older entry comes before a newer one and the next page fails",
    () => {
      const [press, next, ...rest] = camera.history.slice(0, PAGE);
      const older = row("older", clock.now() - 2 * HOUR);
      camera.history = [press, older, next, ...rest].flatMap((e) => e ?? []);
      replaceSecondPage(() => Promise.reject(new Error("Ring said 503.")));
    },
  ],
  [
    "two new entries are out of order and the history has no end",
    () => {
      const [press, first, second, ...rest] = camera.history;
      const endless = Array.from({ length: 20 * PAGE }, (_, n) =>
        row("endless-" + String(n), clock.now() - (200 + n) * MINUTE),
      );
      camera.history = [press, second, first, ...rest, ...endless].flatMap(
        (e) => e ?? [],
      );
    },
  ],
  [
    "an empty page comes and the next one fails",
    () => {
      camera.history = camera.history.slice(0, 5);
      const getEvents = camera.getEvents.bind(camera);
      let page = 0;
      camera.getEvents = (options) => {
        page += 1;
        if (page === 1) return getEvents(options);
        return page === 2
          ? Promise.resolve({ events: [], meta: { pagination_key: "more" } })
          : Promise.reject(new Error("Ring said 503."));
      };
    },
  ],
  [
    "a new entry cannot be read",
    () => {
      camera.history = [DAMAGED, ...camera.history];
    },
  ],
])("never tells a press that a rule dropped, when %s", async (_what, spoil) => {
  await readTwice(NO_PRESSES);
  // The first page goes back past the last read, into the hour before it.
  const now = clock.now();
  const history = [
    row("dropped", now - 30 * MINUTE, "ding"),
    ...Array.from({ length: 2 * PAGE }, (_, n) =>
      row("motion-" + String(n), now - (31 + n) * MINUTE),
    ),
  ];
  camera.history = history;
  const getEvents = camera.getEvents.bind(camera);
  spoil();
  expect(await pressesTold(NO_PRESSES)).toEqual([]);

  camera.history = history;
  camera.getEvents = getEvents;
  await clock.advance(MINUTE);
  expect(await pressesTold([])).toEqual([]);
});

it("tells a press once Ring gives its entry undamaged", async () => {
  await readTwice([]);
  const at = clock.now() - 30 * MINUTE;
  camera.history = [DAMAGED, row("motion", at - HOUR)];
  expect(await pressesTold([])).toEqual([]);
  await clock.advance(MINUTE);
  camera.history = [row("repaired", at, "ding"), row("motion", at - HOUR)];
  expect(await pressesTold([])).toEqual(["repaired-d"]);
  expect(await pressesTold([])).toEqual([]);
});

it("does not tell a silenced press in an extra read, when the camera was never read and its rule is gone for a moment", async () => {
  const everything: readonly EventRule[] = [
    { location_id: "loc-1", camera_id: "42", action: "drop" },
  ];
  await store.startCatchup(START - 3 * HOUR, signal);
  const ingest = openHome();
  await ingest.updateEventRules(everything);
  camera.history = [
    row("silenced", clock.now() - 20 * MINUTE, "ding"),
    row("old", START - 5 * HOUR),
  ];
  // The adapter does not even ask Ring for this camera, so no read of it is noted.
  expect(await pressesReadBy(ingest)).toEqual([]);
  await ingest.updateEventRules([]);
  await clock.advance(3 * MINUTE);
  expect(await pressesReadBy(ingest, false)).toEqual([]);
  await ingest.updateEventRules(everything);
  await clock.advance(HOUR);
  expect(await pressesReadBy(ingest)).toEqual([]);

  // Without the rule, the regular read tells a new press, as the release before does.
  await ingest.updateEventRules([]);
  camera.history = [row("new", clock.now(), "ding")];
  await clock.advance(HOUR);
  expect(await pressesReadBy(ingest)).toEqual(["new-d"]);
  await ingest.stop();
});

it("does not bring back a silenced press that Ring lists after the first read of the camera", async () => {
  await store.startCatchup(START - 3 * HOUR, signal);
  const ingest = openHome();
  await ingest.updateEventRules([
    { location_id: "loc-1", camera_id: "42", action: "drop" },
  ]);
  const old = row("old", START - 5 * HOUR);
  camera.history = [old];
  expect(await pressesReadBy(ingest)).toEqual([]);
  await clock.advance(10 * MINUTE);
  const silenced = row("silenced", clock.now(), "ding");
  await clock.advance(10 * MINUTE);
  await ingest.updateEventRules([]);
  await clock.advance(40 * MINUTE);
  expect(await pressesReadBy(ingest)).toEqual([]);
  camera.history = [silenced, old];
  await clock.advance(5 * MINUTE);
  expect(await pressesReadBy(ingest, false)).toEqual([]);
  await clock.advance(55 * MINUTE);
  expect(await pressesReadBy(ingest)).toEqual([]);
  await ingest.stop();
});

/** Two reads an hour apart, so that the next one goes back an hour before the last. */
async function readTwice(eventRules: readonly EventRule[]): Promise<void> {
  await store.startCatchup(START - 2 * HOUR, signal);
  for (let read = 0; read < 2; read += 1) {
    expect(await pressesTold(eventRules)).toEqual([]);
    await clock.advance(HOUR);
  }
}

describe("a rule that drops presses and is removed", () => {
  const pushOf = (id: string, at: number): RingPush => ({
    device_id: "42",
    location_id: "loc-1",
    device_type: "doorbell",
    payload: {
      android_config: { category: "com.ring.pn.live-event.ding" },
      analytics: { triggered_at: at },
      data: { event: { ding: { id, subtype: "ding" } } },
    },
  });
  let ingest: Ingest;
  let droppedAt: number;
  let old: RingClientCameraEvent;
  beforeEach(async () => {
    await store.startCatchup(START - HOUR, signal);
    old = row("old", START - 2 * HOUR);
    camera.history = [old];
    ingest = openHome();
  });
  afterEach(() => ingest.stop());

  /** A press 5 minutes before the next regular read, while a rule drops it. */
  async function dropPress(): Promise<void> {
    expect(await pressesReadBy(ingest)).toEqual([]);
    await clock.advance(50 * MINUTE);
    await ingest.updateEventRules(NO_PRESSES);
    await clock.advance(5 * MINUTE);
    droppedAt = clock.now();
    ingest.pushReceived(pushOf("dropped", droppedAt));
    await ingest.flush();
    await clock.advance(MINUTE);
  }
  const listLate = () => {
    camera.history = [row("dropped", droppedAt, "ding"), old];
  };

  it("does not bring back a press, when Ring listed it late and is just being asked", async () => {
    // A read has seen the rule before the press, so the next ones go back an hour.
    await ingest.updateEventRules(NO_PRESSES);
    await dropPress();
    await clock.advance(4 * MINUTE);
    expect(await pressesReadBy(ingest)).toEqual([]);
    listLate();
    await clock.advance(HOUR);
    const getEvents = camera.getEvents.bind(camera);
    camera.getEvents = async (options) => {
      await ingest.updateEventRules([]);
      return getEvents(options);
    };
    expect(await pressesReadBy(ingest)).toEqual([]);
    await clock.advance(HOUR);
    expect(await pressesReadBy(ingest)).toEqual([]);
  });

  it.each([
    ["the home keeps running", false],
    ["the home restarts", true],
  ])(
    "does not bring back a press, when no regular read saw the rule and %s",
    async (_title, isRestarted) => {
      await dropPress();
      await ingest.updateEventRules([]);
      if (isRestarted) {
        await ingest.stop();
        ingest = openHome();
      }
      await clock.advance(4 * MINUTE);
      expect(await pressesReadBy(ingest)).toEqual([]);
      listLate();
      await clock.advance(HOUR);
      expect(await pressesReadBy(ingest)).toEqual([]);
    },
  );

  it("still tells a press that no read has passed yet, as the release before does", async () => {
    await dropPress();
    await ingest.updateEventRules([]);
    listLate();
    await clock.advance(4 * MINUTE);
    expect(await pressesReadBy(ingest)).toEqual(["dropped-d"]);
  });

  it("costs no other camera a press that Ring lists late", async () => {
    expect(await pressesReadBy(ingest)).toEqual([]);
    await clock.advance(55 * MINUTE);
    const at = clock.now();
    await clock.advance(5 * MINUTE);
    expect(await pressesReadBy(ingest)).toEqual([]);
    await ingest.updateEventRules(
      NO_PRESSES.map((rule) => ({ ...rule, camera_id: "43" })),
    );
    camera.history = [row("late", at, "ding"), old];
    await clock.advance(HOUR);
    expect(await pressesReadBy(ingest)).toEqual(["late-d"]);
  });
});
