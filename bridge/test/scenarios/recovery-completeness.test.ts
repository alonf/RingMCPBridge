// V03 (iteration 005; SC-002, FR-013, FR-036, FR-042): whatever happens to Ring's evidence, to the
// link or to either process around an outage, two readers with saved cursors find every press once,
// and each summary counts exactly the late events it closes. Where the evidence cannot decide, the
// bridge says so.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { driveFor, driveUntil } from "../support/index.ts";
import { PAIRED, startPairedBridge, UNPAIRED } from "./paired-bridge.ts";
import type { PairedBridge, Reader, ReadEvent } from "./paired-bridge.ts";
import type { CloudPress } from "./simulated-ring-cloud.ts";

const START = Date.UTC(2026, 11, 7, 9, 0, 0);
const MINUTE_MS = 60_000;
const NEVER_LISTED = 24 * 60 * MINUTE_MS;
const LONG_ENOUGH_MS = 5 * MINUTE_MS;
const SCENARIO_TIMEOUT_MS = 60_000;

let bridge: PairedBridge;
let agents: Reader[];
beforeEach(async () => {
  bridge = await startPairedBridge(START);
  agents = ["agent-a", "agent-b"].map((id) => bridge.reader(id));
  for (const agent of agents) await agent.read();
});
afterEach(() => bridge.stop());

const wait = (ms: number) => driveFor(bridge.clock, ms, undefined, 1_000);
const isPress = (event: ReadEvent) => event.kind === "doorbell.ding";
const isSummary = (event: ReadEvent) =>
  event.kind === "bridge.events_recovered";
const utc = (ms: number) => new Date(ms).toISOString();
const timesOf = (events: readonly ReadEvent[]) =>
  events
    .filter(isPress)
    .map((event) => Date.parse(event.occurred_at))
    .sort((a, b) => a - b);

/** The notices about the home's own connection, which every outage brings. */
const isConnection = (event: ReadEvent) =>
  event.kind.startsWith("health.home_");

/** What both readers found since the last call. They must agree on every event. */
async function readBoth(): Promise<readonly ReadEvent[]> {
  const [first, second] = await Promise.all(agents.map((a) => a.read()));
  expect(second).toEqual(first);
  return (first ?? []).filter((event) => !isConnection(event));
}

/** Each summary counts the late events between its bounds, and every late event is in one. */
function expectExactSummaries(events: readonly ReadEvent[]): void {
  const late = events.filter((event) => event.late);
  const summaries = events.filter(isSummary);
  const counted = summaries.flatMap(({ recovered, priority }) => {
    const members = late.filter(
      ({ seq }) =>
        seq >= (recovered?.seq_from ?? 0) && seq <= (recovered?.seq_to ?? 0),
    );
    const times = members.map((m) => Date.parse(m.occurred_at));
    expect(recovered).toEqual({
      count: members.length,
      seq_from: members[0]?.seq,
      seq_to: members.at(-1)?.seq,
      oldest_at: utc(Math.min(...times)),
      newest_at: utc(Math.max(...times)),
    });
    expect(priority).toBe(
      members.some((m) => m.priority === "HIGH") ? "HIGH" : "LOW",
    );
    return members.map((m) => m.event_id);
  });
  expect(counted).toEqual(late.map((event) => event.event_id));
}

/** Cuts the link for 4 minutes, with the given presses in it. */
async function outage<T>(during: () => Promise<T> | T): Promise<T> {
  bridge.cutLink();
  await wait(MINUTE_MS);
  const result = await during();
  await wait(3 * MINUTE_MS);
  bridge.restoreLink();
  return result;
}
async function recovered(ms = LONG_ENOUGH_MS): Promise<readonly ReadEvent[]> {
  await bridge.settled();
  await wait(ms);
  await bridge.settled();
  return readBoth();
}
const press = (options?: Parameters<PairedBridge["cloud"]["press"]>[1]) =>
  bridge.cloud.press(PAIRED, options);

describe("the evidence for one press in an outage", () => {
  it(
    "is its callback, kept at home: the exact time, and no estimate",
    async () => {
      const made = await outage(async () => {
        const one = press();
        expect(await bridge.postAtHome(bridge.cloud.callback(one))).toBe(200);
        return one;
      });
      const events = await recovered(20 * MINUTE_MS);
      expect(events).toHaveLength(2);
      expect(events[0]).toMatchObject({
        kind: "doorbell.ding",
        priority: "HIGH",
        late: true,
        occurred_at: utc(made.pressedAt),
      });
      expect(events[0]).not.toHaveProperty("time_estimated");
      expectExactSummaries(events);
    },
    SCENARIO_TIMEOUT_MS,
  );

  it(
    "is its recording: an estimated time, which a later callback does not change",
    async () => {
      const made = await outage(() => press());
      const events = await recovered();
      expect(events).toHaveLength(2);
      expect(events[0]).toMatchObject({
        kind: "doorbell.ding",
        priority: "HIGH",
        late: true,
        time_estimated: true,
        occurred_at: utc(made.startedAt),
        recording: {
          started_at: utc(made.startedAt),
          ended_at: utc(made.endedAt),
        },
      });
      expectExactSummaries(events);
      expect(await bridge.post(bridge.cloud.callback(made))).toBe(200);
      expect(await recovered(20 * MINUTE_MS)).toEqual([]);
      const newcomer = await bridge.reader("newcomer").read();
      expect(newcomer.filter((event) => !isConnection(event))).toEqual(events);
    },
    SCENARIO_TIMEOUT_MS,
  );

  it(
    "is a recording that Ring lists 12 minutes after the reconnect (K5)",
    async () => {
      await outage(() => press({ listedAfterMs: 15 * MINUTE_MS }));
      expect((await recovered()).filter(isPress)).toEqual([]);
      const events = await recovered(15 * MINUTE_MS);
      expect(events.filter(isPress)).toHaveLength(1);
      expectExactSummaries(events);
      expect(await recovered(60 * MINUTE_MS)).toEqual([]);
    },
    SCENARIO_TIMEOUT_MS,
  );
});

describe("more than one press in an outage", () => {
  it(
    "keeps two presses in one recording, when Ring retries both callbacks later",
    async () => {
      const [first, second] = await outage(async () => {
        const one = press();
        await wait(10_000);
        return [one, press({ listedAfterMs: NEVER_LISTED })] as const;
      });
      const events = [...(await recovered())];
      expect(events.filter(isPress)).toHaveLength(1);
      for (const each of [first, second])
        expect(await bridge.post(bridge.cloud.callback(each))).toBe(200);
      events.push(...(await recovered()));
      expect(timesOf(events)).toEqual([first.startedAt, second.pressedAt]);
      expectExactSummaries(events);
    },
    SCENARIO_TIMEOUT_MS,
  );

  it(
    "says that it cannot tell which overlapping recording a callback belongs to, until the other callback comes",
    async () => {
      const [first, second] = await outage(async () => {
        const one = press();
        await wait(10_000);
        const two = press();
        // It is in both recordings.
        const callback = bridge.cloud.callback(two);
        expect(await bridge.postAtHome(callback)).toBe(200);
        return [one, two] as const;
      });
      const events = [...(await recovered())];
      expect(timesOf(events)).toEqual([second.pressedAt]);
      expect(
        events.filter((e) => e.kind === "health.history_incomplete"),
      ).toHaveLength(1);
      expect(await bridge.post(bridge.cloud.callback(first))).toBe(200);
      events.push(...(await recovered()));
      expect(timesOf(events)).toEqual([first.pressedAt, second.pressedAt]);
      expectExactSummaries(events);
    },
    SCENARIO_TIMEOUT_MS,
  );

  it.each([
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ])(
    "keeps three presses in two overlapping recordings, when Ring retries their callbacks in the order %i, %i, %i",
    async (...order) => {
      const made = await outage(async () => {
        const one = press();
        await wait(10_000);
        const two = press();
        // Both recordings contain it, and it has none of its own.
        await wait(10_000);
        return [one, two, press({ listedAfterMs: NEVER_LISTED })];
      });
      const events = [...(await recovered())];
      expect(events.filter(isPress)).toHaveLength(2);
      for (const n of order) {
        const each = made[n];
        if (!each) throw new Error("Expected a press.");
        expect(await bridge.post(bridge.cloud.callback(each))).toBe(200);
      }
      events.push(...(await recovered()));
      expect(events.filter(isPress)).toHaveLength(3);
      expectExactSummaries(events);
      expect(await recovered(60 * MINUTE_MS)).toEqual([]);
    },
    SCENARIO_TIMEOUT_MS,
  );

  it(
    "finds a press behind a page that is older than the last read",
    async () => {
      bridge.cloud.pageSize = 1;
      const old = press();
      expect(await bridge.post(bridge.cloud.callback(old))).toBe(200);
      expect((await recovered(90 * MINUTE_MS)).filter(isPress)).toHaveLength(1);
      const made = await outage(() => press());
      const events = await recovered();
      expect(timesOf(events)).toEqual([made.startedAt]);
      expectExactSummaries(events);
    },
    SCENARIO_TIMEOUT_MS,
  );

  it(
    "finds three presses on reordered pages, behind an empty one, in one summary",
    async () => {
      bridge.cloud.pageSize = 1;
      const made = await outage(async () => {
        const all: CloudPress[] = [];
        for (let n = 0; n < 3; n += 1) {
          all.push(press());
          await wait(40_000);
        }
        return all;
      });
      const events = await recovered();
      expect(timesOf(events)).toEqual(made.map((p) => p.startedAt));
      expect(events.filter(isSummary)).toMatchObject([
        { priority: "HIGH", recovered: { count: 3 } },
      ]);
      expectExactSummaries(events);
      expect(await recovered(60 * MINUTE_MS)).toEqual([]);
    },
    SCENARIO_TIMEOUT_MS,
  );
});

describe("a revoked grant", () => {
  it(
    "gives no press, and one event that says the history is incomplete",
    async () => {
      await outage(async () => {
        press();
        await bridge.restartHome({ isUnlinked: true });
      });
      const events = await recovered(20 * MINUTE_MS);
      expect(events).toMatchObject([{ kind: "health.history_incomplete" }]);
    },
    SCENARIO_TIMEOUT_MS,
  );
});

describe("an interrupted recovery", () => {
  const stored = (kind: string) => () =>
    bridge.stored.some(({ event }) => event.kind === kind);

  it.each([
    ["the link is cut", "the press", "doorbell.ding"],
    ["the link is cut", "the summary", "bridge.events_recovered"],
    ["the home restarts", "the press", "doorbell.ding"],
    ["the home restarts", "the summary", "bridge.events_recovered"],
    ["the core restarts", "the press", "doorbell.ding"],
    ["the core restarts", "the summary", "bridge.events_recovered"],
  ])(
    "gives the press and its summary once when %s just after the core stored %s",
    async (interruption, _what, kind) => {
      await outage(() => press());
      await driveUntil(bridge.clock, stored(kind));
      if (interruption === "the link is cut") {
        bridge.cutLink();
        await wait(30_000);
        bridge.restoreLink();
      } else if (interruption === "the home restarts") {
        await bridge.restartHome();
      } else {
        await bridge.stopCore();
        await bridge.startCore();
      }
      const events = await recovered(20 * MINUTE_MS);
      expect(events.map((event) => event.kind)).toEqual([
        "doorbell.ding",
        "bridge.events_recovered",
      ]);
      expectExactSummaries(events);
    },
    SCENARIO_TIMEOUT_MS,
  );
});

describe("a pairing left out of the settings for less than a minute", () => {
  it.each([
    ["the home has run with it", false],
    ["the home has just been upgraded", true],
  ])(
    "gives a press of that time once, from its push, when %s",
    async (_title, fromLastRelease) => {
      await recovered();
      await bridge.restartHome({ isUnpaired: true, fromLastRelease });
      await bridge.settled();
      const made = press();
      await driveUntil(bridge.clock, () =>
        bridge.stored.some(({ event }) => event.kind === "doorbell.ding"),
      );
      expect(bridge.clock.now() - made.pressedAt).toBeLessThan(MINUTE_MS / 2);
      await bridge.restartHome();
      const events = await recovered(20 * MINUTE_MS);
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        kind: "doorbell.ding",
        occurred_at: utc(made.pressedAt),
      });
      expect(events[0]).not.toHaveProperty("late");
    },
    SCENARIO_TIMEOUT_MS,
  );
});

describe("a press that a household rule drops", () => {
  const noPresses = [
    {
      location_id: PAIRED.locationId,
      camera_id: PAIRED.deviceId,
      kind: "doorbell.ding",
      action: "drop",
    },
  ] as const;

  it.each([
    ["before", 7 * MINUTE_MS],
    ["after", 0],
  ])(
    "stays untold when the rule is removed %s Ring lists it, and a later press is told",
    async (_title, listedAfterMs) => {
      await recovered();
      await bridge.setRules(noPresses);
      const dropped = press({ listedAfterMs });
      await wait(30_000);
      expect(await bridge.post(bridge.cloud.callback(dropped))).toBe(200);
      await wait(MINUTE_MS);
      await bridge.setRules([]);
      expect(await recovered(70 * MINUTE_MS)).toEqual([]);

      const allowed = press();
      expect(await bridge.post(bridge.cloud.callback(allowed))).toBe(200);
      expect(timesOf(await recovered())).toEqual([allowed.pressedAt]);
    },
    SCENARIO_TIMEOUT_MS,
  );
});

describe("a press under a rule, whose callback never comes", () => {
  const noPresses = [
    {
      location_id: PAIRED.locationId,
      camera_id: PAIRED.deviceId,
      kind: "doorbell.ding",
      action: "drop",
    },
  ] as const;

  it.each([
    ["the home keeps running", false],
    ["the home restarts", true],
  ])(
    "stays untold when the rule is removed and %s, but one from before the rule is told",
    async (_title, isRestarted) => {
      await recovered();
      const listedAfterMs = 7 * MINUTE_MS;
      const before = press({ listedAfterMs });
      await wait(2 * MINUTE_MS);
      await bridge.setRules(noPresses);
      press({ listedAfterMs });
      await wait(2 * MINUTE_MS);
      await bridge.setRules([]);
      if (isRestarted) await bridge.restartHome();
      const events = await recovered(70 * MINUTE_MS);
      expect(timesOf(events)).toEqual([before.startedAt]);
      expectExactSummaries(events);
    },
    SCENARIO_TIMEOUT_MS,
  );
});

describe("an upgrade from the last release (K1)", () => {
  it(
    "adds nothing for the presses of the last day, whose callbacks that release already sent",
    async () => {
      for (let n = 0; n < 2; n += 1) {
        expect(await bridge.post(bridge.cloud.callback(press()))).toBe(200);
        await wait(MINUTE_MS);
      }
      expect((await recovered()).filter(isPress)).toHaveLength(2);
      const before = bridge.stored.length;
      await bridge.restartHome({ fromLastRelease: true });
      expect(await recovered(20 * MINUTE_MS)).toEqual([]);
      expect(bridge.stored).toHaveLength(before);
    },
    SCENARIO_TIMEOUT_MS,
  );

  it(
    "adds nothing for an unpaired camera's press, which that release already sent",
    async () => {
      bridge.cloud.press(UNPAIRED);
      expect((await recovered()).filter(isPress)).toHaveLength(1);
      const before = bridge.stored.length;
      const reads = bridge.cloud.reads.community;
      await bridge.restartHome({ fromLastRelease: true });
      expect(await recovered(20 * MINUTE_MS)).toEqual([]);
      expect(bridge.cloud.reads.community).toBeGreaterThan(reads);
      expect(bridge.stored).toHaveLength(before);
    },
    SCENARIO_TIMEOUT_MS,
  );
});
