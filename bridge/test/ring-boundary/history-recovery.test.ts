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
  const events = await store.takeDueEvents(signal);
  for (const { eventId } of events) await store.acknowledge(eventId, signal);
  return events.map((e) => e.eventId).filter((id) => id.endsWith("-d"));
}

type Page = Awaited<ReturnType<FakeCamera["getEvents"]>>;
it.each<[string, () => Page]>([
  [
    "fails",
    () => {
      throw new Error("Ring said 503.");
    },
  ],
  [
    "has an entry that cannot be read",
    () => ({ events: [{ created_at: "no time", kind: "motion" }] }),
  ],
])(
  "never tells a press that a rule dropped, when a page of the hour before %s",
  async (_what, secondPage) => {
    await store.startCatchup(START - 2 * HOUR, signal);
    for (let read = 0; read < 2; read += 1) {
      expect(await pressesTold(NO_PRESSES)).toEqual([]);
      await clock.advance(HOUR);
    }
    // The last read ended an hour ago. The first page goes back past it, into the hour before.
    const now = clock.now();
    camera.history = [
      row("dropped", now - 30 * MINUTE, "ding"),
      ...Array.from({ length: 2 * PAGE }, (_, n) =>
        row("motion-" + String(n), now - (31 + n) * MINUTE),
      ),
    ];
    const getEvents = camera.getEvents.bind(camera);
    camera.getEvents = (options) =>
      options?.pagination_key === undefined
        ? getEvents(options)
        : Promise.resolve().then(secondPage);
    expect(await pressesTold(NO_PRESSES)).toEqual([]);

    camera.getEvents = getEvents;
    await clock.advance(MINUTE);
    expect(await pressesTold([])).toEqual([]);
  },
);
