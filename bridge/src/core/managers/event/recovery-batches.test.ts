// Recovery batches in the core (iteration 005, R02; K4, K9, K12, K13), over the real Event manager
// and Event Log on SQLite: which late events a marker closes, and a summary's push that survives a
// restart.
import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import type { EventRule } from "../../../utilities/config/index.ts";
import { eventPathParts } from "../../../../test/support/index.ts";
import { StateStore } from "../../access/state/index.ts";
import { FakeClock } from "../../../utilities/clock/index.ts";
import { PubSub } from "../../../utilities/pub-sub/index.ts";
import {
  CORE_MIGRATIONS,
  openSqliteQueryLayer,
  runMigrations,
} from "../../../utilities/query-layer/index.ts";
import { EventManager } from "./index.ts";
import type {
  EventStored,
  EventTopics,
  HomeLinkSession,
  IncomingEvent,
} from "./index.ts";

const START = Date.UTC(2026, 11, 7, 9, 0, 0);
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const never = new AbortController().signal;
const SESSION: HomeLinkSession = {
  session_id: "session-a",
  key_id: "key-aaaaaaaaaaaa",
  connector_version: "0.5.0",
  version: 1,
};

const stops: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const stop of stops.splice(0).reverse()) await stop();
});

async function setUp(eventRules: readonly EventRule[] = []) {
  const clock = new FakeClock(START);
  const layer = openSqliteQueryLayer(":memory:", { clock });
  await runMigrations(layer, CORE_MIGRATIONS, { clock }, never);
  stops.push(() => layer.close());
  const events = new PubSub<EventTopics>(() => undefined);
  const stored: EventStored[] = [];
  const due: EventStored[] = [];
  events.subscribe("event.stored", (message) => {
    stored.push(message);
  });
  events.subscribe("event.push_due", (message) => {
    due.push(message);
  });
  const parts = eventPathParts(layer, clock);
  const manager = new EventManager({
    state: new StateStore({ store: layer }),
    events,
    clock,
    homeOfflineAfterMs: DAY_MS,
    reportFailure: () => undefined,
    eventRules,
    ...parts,
  });
  stops.push(async () => {
    await manager.stop();
    await events.drain();
  });
  await manager.homeSessionOpened(SESSION, never);
  let version = 0;
  const households = (
    ownership: "owned" | "shared",
    locations: readonly string[],
  ) => {
    version += 1;
    return manager.inventory(
      {
        message_id: randomUUID(),
        snapshot_version: version,
        session_id: SESSION.session_id,
        locations: locations.map((id) => ({
          location_id: id,
          name: "Home",
          time_zone: "UTC",
          ownership,
          as_of: clock.now(),
          state_version: version,
        })),
        devices: [],
      },
      SESSION,
      never,
    );
  };
  const test = {
    clock,
    events,
    stored,
    due,
    manager,
    households,
    /** The home's inventory, with these households, all owned. */
    inventory: (...locations: string[]) => households("owned", locations),
    send: (id: string, changes: Partial<IncomingEvent> = {}) =>
      manager.event(
        {
          event_id: id,
          location_id: "loc-1",
          kind: "doorbell.ding",
          occurred_at: START - 60_000,
          received_at: clock.now(),
          arrived_at: clock.now(),
          summary: "Someone rang.",
          from_history: true,
          ...changes,
        },
        SESSION,
        never,
      ),
    close: (marker: string) => manager.catchupDone(marker, SESSION, never),
    /** The count in each summary so far, in order. */
    summaries: async () => {
      await events.drain();
      return stored.flatMap(({ event }) => {
        const recovered = event.data?.recovered as
          { count: number } | undefined;
        return recovered ? [recovered.count] : [];
      });
    },
    /** Changes an audited event, so that the purge finds damage and stops. */
    damageAudit: () =>
      layer.run(
        { sql: "UPDATE audit_entry SET event_seq=999", params: {} },
        never,
      ),
    finishPush: (id: string) =>
      layer.transaction(
        (sql) => parts.eventLog.pushFinished(sql, id, never),
        never,
      ),
  };
  return test;
}

const inBatch = (batchId: string, delayed?: true) => ({
  data: { recovery: { batch_id: batchId, ...(delayed && { delayed }) } },
});

describe("a marker", () => {
  it("closes its own batch and the events without one, never an open batch (K4)", async () => {
    const test = await setUp();
    await test.inventory("loc-1");
    const [first, second] = [randomUUID(), randomUUID()];
    await test.send("first", inBatch(first));
    await test.send("previous-connector");
    await test.send("second", inBatch(second));

    await test.close(first);
    expect(await test.summaries()).toEqual([2]);
    await test.close(first);
    expect(await test.summaries()).toEqual([2]);
    await test.close(second);
    expect(await test.summaries()).toEqual([2, 1]);
  });

  it("closes a late event whose own marker has already passed", async () => {
    const test = await setUp();
    await test.inventory("loc-1");
    const [first, second] = [randomUUID(), randomUUID()];
    await test.close(first);
    await test.send("straggler", inBatch(first));
    await test.close(second);
    expect(await test.summaries()).toEqual([1]);
  });

  it("closes an event whose marker was lost, after an hour", async () => {
    const test = await setUp();
    await test.inventory("loc-1");
    await test.send("orphan", inBatch(randomUUID()));
    await test.clock.advance(HOUR_MS);
    await test.close(randomUUID());
    expect(await test.summaries()).toEqual([]);
    await test.clock.advance(1);
    await test.close(randomUUID());
    expect(await test.summaries()).toEqual([1]);
  });

  it("counts a waiting event of a household that the inventory names later (K13)", async () => {
    const test = await setUp();
    const batch = randomUUID();
    await test.send("before-inventory", inBatch(batch));
    await test.inventory("loc-1");
    await test.close(batch);
    expect(await test.summaries()).toEqual([1]);
  });

  it("gives a household its own summary at once when the inventory comes after the marker", async () => {
    const test = await setUp();
    await test.inventory("loc-1");
    const [closed, open] = [randomUUID(), randomUUID()];
    await test.send("known", inBatch(closed));
    await test.send("new-home", { location_id: "loc-2", ...inBatch(closed) });
    await test.send("next-batch", { location_id: "loc-2", ...inBatch(open) });
    await test.close(closed);
    expect(await test.summaries()).toEqual([1]);

    await test.inventory("loc-1", "loc-2");
    expect(await test.summaries()).toEqual([1, 1]);
    expect(test.stored.at(-1)).toMatchObject({
      pushKept: true,
      event: { location_id: "loc-2", kind: "bridge.events_recovered" },
    });
    // The event of the batch that is still open waits for its own marker.
    await test.inventory("loc-1", "loc-2");
    await test.close(open);
    expect(await test.summaries()).toEqual([1, 1, 1]);
  });

  it("keeps the late events of a household that is missing when their marker comes, and gives its summary once it is back", async () => {
    const test = await setUp();
    await test.inventory("loc-1", "loc-2");
    const batch = randomUUID();
    const away = { location_id: "loc-2" };
    await test.send("known", inBatch(batch));
    await test.send("late", { ...away, ...inBatch(batch) });
    await test.send("previous-connector", away);
    await test.inventory("loc-1");
    await test.close(batch);
    await test.close(randomUUID());
    expect(await test.summaries()).toEqual([1]);

    await test.inventory("loc-1", "loc-2");
    expect(await test.summaries()).toEqual([1, 2]);
    expect(test.stored.at(-1)).toMatchObject({
      pushKept: true,
      event: { location_id: "loc-2", kind: "bridge.events_recovered" },
    });
    await test.inventory("loc-1", "loc-2");
    await test.close(randomUUID());
    expect(await test.summaries()).toEqual([1, 2]);
  });

  it("gives no summary when the missing household comes back as shared (FR-036)", async () => {
    const test = await setUp();
    await test.inventory("loc-1", "loc-2");
    const batch = randomUUID();
    await test.send("late", { location_id: "loc-2", ...inBatch(batch) });
    await test.inventory("loc-1");
    await test.close(batch);
    await test.households("shared", ["loc-2"]);
    expect(await test.summaries()).toEqual([]);
    await test.inventory("loc-1", "loc-2");
    await test.close(randomUUID());
    expect(await test.summaries()).toEqual([]);
  });

  it("does the same for the events without a batch and those that lost their marker", async () => {
    const test = await setUp();
    const away = { location_id: "loc-2" };
    await test.inventory("loc-1");
    await test.send("lost-marker", { ...away, ...inBatch(randomUUID()) });
    await test.clock.advance(HOUR_MS);
    await test.send("previous-connector", away);
    await test.send("open-batch", { ...away, ...inBatch(randomUUID()) });
    await test.clock.advance(1);
    await test.close(randomUUID());
    await test.clock.advance(1);
    await test.send("after-the-marker", away);
    expect(await test.summaries()).toEqual([]);

    await test.inventory("loc-1", "loc-2");
    expect(await test.summaries()).toEqual([2]);
    // The marker says nothing about what came after it.
    await test.close(randomUUID());
    expect(await test.summaries()).toEqual([2, 1]);
  });
});

describe("a late event from a household that turns out to be shared", () => {
  const flood = (batch: string) => ({
    kind: "flood",
    device_type: "flood" as const,
    ...inBatch(batch),
  });

  it("gives no summary when a shared household only stores its kind (FR-036)", async () => {
    const test = await setUp();
    const batch = randomUUID();
    await test.send("before-inventory", flood(batch));
    await test.households("shared", ["loc-1"]);
    await test.close(batch);
    expect(await test.summaries()).toEqual([]);
  });

  it("gives one when a rule asks for it, and always when the household is owned", async () => {
    const rule: EventRule = {
      location_id: "loc-1",
      sensor_type: "flood",
      action: "push",
    };
    for (const [ownership, rules] of [
      ["shared", [rule]],
      ["owned", []],
    ] as const) {
      const test = await setUp(rules);
      const batch = randomUUID();
      await test.send("before-inventory", flood(batch));
      await test.households(ownership, ["loc-1"]);
      await test.close(batch);
      expect(await test.summaries()).toEqual([1]);
    }
  });
});

describe("a delayed callback", () => {
  it("is late although it just arrived, and a batch ID alone is not (K9)", async () => {
    const test = await setUp();
    await test.inventory("loc-1");
    const batch = randomUUID();
    await test.send("live", { from_history: false, ...inBatch(batch) });
    await test.send("delayed", {
      from_history: false,
      ...inBatch(batch, true),
    });
    await test.send("unreadable", {
      from_history: false,
      data: { recovery: { batch_id: "no-uuid", delayed: true } },
    });
    await test.events.drain();
    expect(
      test.stored.map(({ event }) => [event.event_id, event.late]),
    ).toEqual([
      ["live", false],
      ["delayed", true],
      ["unreadable", false],
    ]);
  });
});

describe("a recovery summary's push (K12)", () => {
  async function withSummary() {
    const test = await setUp();
    await test.inventory("loc-1");
    await test.send("late");
    await test.close(randomUUID());
    await test.events.drain();
    const summary = test.stored.at(-1);
    if (!summary) throw new Error("No summary was stored.");
    return { test, summary };
  }

  it("is offered again each minute until it has finished, as the same event", async () => {
    const { test, summary } = await withSummary();
    expect(summary).toMatchObject({ pushKept: true, action: "push" });

    await test.manager.maintenance(never);
    await test.events.drain();
    expect(test.due).toMatchObject([summary]);

    await test.finishPush(summary.event.event_id);
    await test.manager.maintenance(never);
    await test.events.drain();
    expect(test.due).toHaveLength(1);
  });

  it("keeps the ownership it was made under when the household becomes shared", async () => {
    const { test, summary } = await withSummary();
    expect(summary.shared).toBe(false);
    await test.households("shared", ["loc-1"]);
    await test.manager.maintenance(never);
    await test.events.drain();
    // Delivery sends nothing from a shared household that was owned when the event was stored.
    expect(test.due).toMatchObject([{ shared: false }]);
  });

  it("is offered while damage in the audit stops the deletion, but not after a day (006, R01)", async () => {
    const { test, summary } = await withSummary();
    await test.damageAudit();
    await expect(test.manager.maintenance(never)).rejects.toThrow(
      "Audit chain mismatch",
    );
    await test.events.drain();
    expect(test.due).toMatchObject([summary]);

    await test.clock.advance(DAY_MS + 1);
    await expect(test.manager.maintenance(never)).rejects.toThrow(
      "Audit chain mismatch",
    );
    await test.events.drain();
    expect(test.due).toHaveLength(1);
  });

  it("is offered at once when a reconnected home has sent its inventory (006, F01)", async () => {
    const { test, summary } = await withSummary();
    await test.manager.homeSessionOpened(SESSION, never);
    await test.events.drain();
    expect(test.due).toEqual([]);
    await test.inventory("loc-1");
    await test.events.drain();
    expect(test.due).toMatchObject([summary]);
  });

  it("hears once when the inventory that a session owed is stored (006, RW)", async () => {
    const test = await setUp();
    let paid = 0;
    test.events.subscribe("inventory.paid", () => {
      paid += 1;
    });
    await test.inventory("loc-1");
    await test.events.drain();
    expect(paid).toBe(1);
    await test.inventory("loc-1");
    await test.events.drain();
    expect(paid).toBe(1);
    await test.manager.homeSessionOpened(SESSION, never);
    await test.inventory("loc-1");
    await test.events.drain();
    expect(paid).toBe(2);
  });

  it("is given up after a day, and the summary stays readable", async () => {
    const { test } = await withSummary();
    await test.clock.advance(DAY_MS + 1);
    await test.manager.maintenance(never);
    await test.events.drain();
    expect(test.due).toEqual([]);
  });
});

describe("incomplete history", () => {
  it("is a MEDIUM event that is not late", async () => {
    const test = await setUp();
    await test.inventory("loc-1");
    await test.send("gap", {
      kind: "health.history_incomplete",
      from_history: false,
    });
    await test.events.drain();
    expect(test.stored).toMatchObject([
      { event: { priority: "MEDIUM", late: false } },
    ]);
  });
});
