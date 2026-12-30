// The community catch-up over the real Ring Adapter (iteration 005, RW): what a page that Ring does
// not give, or gives damaged, may change. The adapter reads an hour more than it needs, and only
// the needed part may decide whether a camera's place moves.
import { afterEach, beforeEach, expect, it } from "vitest";
import {
  RING_CALL_LIMITS,
  RingCallGate,
} from "../../src/connector/access/ring-adapter/call-limits.ts";
import { RingApiAdapter } from "../../src/connector/access/ring-adapter/ring-api-adapter.ts";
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

/** One read by a home with these rules. Gives the presses it queued. */
async function pressesTold(eventRules: readonly EventRule[]) {
  const ingest = new Ingest({
    ring: adapter,
    outbox: store,
    link: new LinkSlot(),
    clock,
    logger: quiet(),
    history: adapter,
    eventRules,
  });
  await driveFakeClock(clock, ingest.catchUp(signal));
  await ingest.stop();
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

/** Two reads an hour apart, so that the next one goes back an hour before the last. */
async function readTwice(eventRules: readonly EventRule[]): Promise<void> {
  await store.startCatchup(START - 2 * HOUR, signal);
  for (let read = 0; read < 2; read += 1) {
    expect(await pressesTold(eventRules)).toEqual([]);
    await clock.advance(HOUR);
  }
}
