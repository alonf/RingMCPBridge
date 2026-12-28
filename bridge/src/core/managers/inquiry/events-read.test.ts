// T052 (FR-011, FR-013): get_events over the real log, cursors and read marks, on SQLite.
import { afterEach, describe, expect, it } from "vitest";
import { clientWantsEvent } from "../../access/settings/index.ts";
import { EventLog } from "../../access/event-log/index.ts";
import { SettingsStore } from "../../access/settings/index.ts";
import { StateStore } from "../../access/state/index.ts";
import type { DeviceState, LocationState } from "../../access/state/index.ts";
import { CursorStore } from "../../access/subscriptions/index.ts";
import {
  afterHeartbeat,
  afterRefresh,
  afterSessionOpened,
} from "../../engines/health/index.ts";
import { FakeClock } from "../../../utilities/clock/index.ts";
import {
  CORE_MIGRATIONS,
  openSqliteQueryLayer,
  QueryLayerError,
  runMigrations,
} from "../../../utilities/query-layer/index.ts";
import type { QueryLayer } from "../../../utilities/query-layer/index.ts";
import { decodeCursor } from "./events-read.ts";
import { InquiryError, InquiryManager } from "./index.ts";

const START = Date.UTC(2026, 10, 7, 9, 0, 0);
const never = new AbortController().signal;
const AGENT_A = "https://agent-a.example.test/client.json";
const AGENT_B = "https://agent-b.example.test/client.json";

const HOME: LocationState = {
  location_id: "loc-1",
  name: "בית",
  ownership: "owned",
  time_zone: "Asia/Jerusalem",
  alarm_mode: "home",
  as_of: START,
  state_version: 1,
};

const DOOR: DeviceState = {
  device_id: "d-door",
  location_id: "loc-1",
  name: "דלת כניסה",
  type: "contact",
  room: "כניסה",
  power_mode: "battery",
  online: true,
  battery_pct: 80,
  state: { open: true },
  as_of: START,
  state_version: 2,
};

interface Harness {
  readonly inquiry: InquiryManager;
  readonly layer: QueryLayer;
  readonly events: EventLog;
  readonly cut: () => void;
}

const stops: (() => Promise<void>)[] = [];

afterEach(async () => {
  for (const stop of stops.splice(0).reverse()) {
    await stop();
  }
});

async function harness(
  locations: readonly LocationState[] = [HOME],
): Promise<Harness> {
  const clock = new FakeClock(START);
  const layer = openSqliteQueryLayer(":memory:", { clock });
  stops.push(() => layer.close());
  await runMigrations(layer, CORE_MIGRATIONS, { clock }, never);
  let down = false;
  const store = new Proxy(layer, {
    get(target, property) {
      if (down && (property === "get" || property === "all")) {
        return () =>
          Promise.reject(new QueryLayerError("store_down", "The test cut it."));
      }
      const value: unknown = Reflect.get(target, property, target);
      return typeof value === "function"
        ? (value as (...args: unknown[]) => unknown).bind(target)
        : value;
    },
  });
  const state = new StateStore({ store });
  const settings = new SettingsStore({
    store,
    clock,
    defaultBatteryThresholdPct: 20,
  });
  await state.applyInventory(
    { snapshot_version: 0, locations, devices: [DOOR] },
    never,
  );
  await state.saveHealth(
    afterHeartbeat(
      afterRefresh(afterSessionOpened(undefined, "0.1.0", START)),
      { ring_session: "ok", outbox_depth: 0, inventory_owed: false },
      START,
    ),
    never,
  );
  const events = new EventLog({ clock });
  return {
    inquiry: new InquiryManager({
      state,
      settings,
      clock,
      homeOfflineAfterMs: 120_000,
      store,
      eventLog: events,
      cursors: new CursorStore({ store, clock }),
    }),
    layer,
    events,
    cut: () => {
      down = true;
    },
  };
}

type Changes = Partial<{
  priority: "HIGH" | "MEDIUM" | "LOW";
  kind: string;
  device_id: string;
  location_id: string;
  late: boolean;
  summary: string;
  ringKind: string;
  occurred_at: number;
  data: Readonly<Record<string, unknown>>;
}>;

async function store(
  test: Harness,
  id: string,
  changes: Changes = {},
): Promise<void> {
  await test.layer.transaction(
    (session) =>
      test.events.append(
        session,
        {
          event_id: id,
          location_id: changes.location_id ?? "loc-1",
          kind: changes.kind ?? "motion",
          priority: changes.priority ?? "LOW",
          occurred_at: changes.occurred_at ?? START,
          received_at: START,
          ...(changes.device_id === undefined
            ? {}
            : { device_id: changes.device_id }),
          ...(changes.ringKind
            ? { data: { ring_kind: changes.ringKind } }
            : {}),
          ...(changes.data && { data: changes.data }),
          summary: changes.summary ?? `Event ${id}`,
          late: changes.late ?? false,
        },
        never,
      ),
    never,
  );
}

async function withEvents(count: number): Promise<Harness> {
  const test = await harness();
  for (let n = 1; n <= count; n += 1) {
    await store(test, `e-${String(n)}`);
  }
  return test;
}

const idsOf = (reply: { data: { events: readonly { event_id: string }[] } }) =>
  reply.data.events.map((event) => event.event_id);

async function rejection(work: Promise<unknown>): Promise<InquiryError> {
  const error: unknown = await work.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  if (!(error instanceof InquiryError)) {
    throw new Error("The call did not fail with an InquiryError.");
  }
  return error;
}

it("marks an estimated time with its recording, and shows nothing of the home's batch (P01)", async () => {
  const t = await harness();
  const recording = {
    started_at: "2026-11-07T08:59:56Z",
    ended_at: "2026-11-07T09:00:25Z",
  };
  const recovery = { batch_id: "internal" };
  await store(t, "exact", { data: { recovery } });
  await store(t, "estimated", { data: { recovery, recording } });
  const reply = await t.inquiry.getEvents({ limit: 10 }, AGENT_A, never);
  const [exact, estimated] = reply.data.events;
  expect(exact).not.toHaveProperty("time_estimated");
  expect(estimated).toMatchObject({ time_estimated: true, recording });
  expect(JSON.stringify(reply)).not.toContain("internal");
});

it.each([
  ["the log's limit", 1_500, {}],
  ["the page's limit", 900, { ringKind: "a".repeat(24_000) }],
])(
  "still says that a time is estimated when a long summary is cut to %s",
  async (_title, length, { ringKind }: { ringKind?: string }) => {
    const t = await harness();
    const recording = {
      started_at: "2026-11-07T08:59:56Z",
      ended_at: "2026-11-07T09:00:25Z",
    };
    const summary = `The doorbell ${"x".repeat(length)} was pressed. (time estimated)`;
    await store(t, "estimated", {
      kind: "ring.other",
      summary,
      data: { recording, ...(ringKind && { ring_kind: ringKind }) },
    });
    const reply = await t.inquiry.getEvents({}, AGENT_A, never);
    const [event] = reply.data.events;
    expect(event?.summary.length).toBeLessThan(summary.length);
    expect(event?.summary).toMatch(/^The doorbell x+…? \(time estimated\)$/);
  },
);

it("reports motion inside the requested window and household, with unknown occupancy when empty", async () => {
  const other = { ...HOME, location_id: "other", ownership: "shared" as const };
  const t = await harness([HOME, other]);
  await store(t, "before", { occurred_at: START - 60_001 });
  await store(t, "inside", {
    device_id: DOOR.device_id,
    occurred_at: START - 60_000,
  });
  await store(t, "future", { occurred_at: START + 1 });
  await store(t, "elsewhere", { location_id: "other" });
  const result = await t.inquiry.getMotion(
    { location_id: "loc-1", minutes: 1 },
    never,
  );
  expect(result.data.motion.map((row) => row.event_id)).toEqual(["inside"]);
  expect(result.data.active_rooms).toEqual([DOOR.room]);
  expect(
    (await t.inquiry.getMotion({ location_id: "other", minutes: 1 }, never))
      .data.active_rooms,
  ).toEqual([]);
});
it.each([
  [
    "may have been",
    -90,
    -30,
    "Motion may have been detected during the window. Its exact time and current occupancy are unknown.",
  ],
  [
    "was",
    -50,
    -30,
    "Motion was detected during the window. Current occupancy is unknown.",
  ],
])(
  "says that motion %s detected when only its recording is known",
  async (_title, from, to, expected) => {
    const t = await harness();
    const at = (seconds: number) =>
      new Date(START + seconds * 1_000).toISOString();
    await store(t, "recorded", {
      device_id: DOOR.device_id,
      occurred_at: START + from * 1_000,
      data: { recording: { started_at: at(from), ended_at: at(to) } },
    });
    const { data } = await t.inquiry.getMotion({ minutes: 1 }, never);
    expect(data.motion).toMatchObject([
      {
        event_id: "recorded",
        at: at(from),
        time_estimated: true,
        recording: { ended_at: at(to) },
      },
    ]);
    expect(data.active_rooms).toEqual([DOOR.room]);
    expect(data.occupancy_summary).toBe(expected);
  },
);

it("scopes delivery preferences to the caller and household while preserving retained reads", async () => {
  const t = await harness([
    HOME,
    { ...HOME, location_id: "other", ownership: "shared" },
  ]);
  const event = {
    location_id: "loc-1",
    device_id: DOOR.device_id,
    kind: "contact.open",
    priority: "LOW" as const,
  };
  await t.inquiry.setPushFilter({ ...event, enabled: true }, AGENT_A, never);
  expect(await clientWantsEvent(t.layer, AGENT_A, event, false, never)).toBe(
    true,
  );
  expect(await clientWantsEvent(t.layer, AGENT_B, event, false, never)).toBe(
    false,
  );
  expect(
    await clientWantsEvent(
      t.layer,
      AGENT_A,
      { ...event, location_id: "other" },
      false,
      never,
    ),
  ).toBe(false);
  await t.inquiry.setPushFilter(
    { location_id: "loc-1", enabled: false },
    AGENT_A,
    never,
  );
  await expect(
    t.inquiry.setPushFilter(
      { ...event, priority: "HIGH", enabled: false },
      AGENT_A,
      never,
    ),
  ).rejects.toMatchObject({ kind: "invalid_argument" });
  expect(
    await clientWantsEvent(
      t.layer,
      AGENT_A,
      { ...event, priority: "HIGH" },
      true,
      never,
    ),
  ).toBe(true);
  await t.inquiry.setPushFilter({ ...event, enabled: false }, AGENT_A, never);
  expect(await clientWantsEvent(t.layer, AGENT_A, event, false, never)).toBe(
    false,
  );
  await expect(
    t.inquiry.setPushFilter(
      { ...event, location_id: "other", enabled: true },
      AGENT_B,
      never,
    ),
  ).rejects.toMatchObject({ kind: "not_found" });
  await store(t, "kept", { device_id: DOOR.device_id, kind: "contact.open" });
  expect(
    (await t.inquiry.getEvents({ location_id: "loc-1" }, AGENT_A, never)).data
      .events,
  ).toHaveLength(1);
});
it("pages retained household history across equal timestamps and binds the cursor to its window", async () => {
  const t = await harness([
    HOME,
    { ...HOME, location_id: "other", ownership: "shared" },
  ]);
  for (let i = 0; i < 80; i++)
    await store(t, "shared-" + String(i), { location_id: "other" });
  await store(t, "private");
  const req = {
    from: new Date(START - 1000).toISOString(),
    location_id: "other",
  };
  const first = await t.inquiry.getHistory(req, never);
  expect(first.data.entries).toHaveLength(75);
  const cursor = first.data.next_cursor;
  if (!cursor) throw new Error("Missing continuation.");
  const second = await t.inquiry.getHistory({ ...req, cursor }, never);
  expect(second.data.entries).toHaveLength(5);
  expect(
    new Set(
      [...first.data.entries, ...second.data.entries].map((e) => e.summary),
    ).size,
  ).toBe(80);
  await expect(
    t.inquiry.getHistory({ ...req, cursor, location_id: "loc-1" }, never),
  ).rejects.toMatchObject({ kind: "invalid_argument" });
  await expect(
    t.inquiry.getHistory(
      { ...req, cursor, from: new Date(START - 2000).toISOString() },
      never,
    ),
  ).rejects.toMatchObject({ kind: "invalid_argument" });
});
it("includes previously recorded controls only for the requested household", async () => {
  const loc = { ...HOME, location_id: "other", ownership: "shared" as const };
  const t = await harness([HOME, loc]);
  const req = {
    location_id: loc.location_id,
    from: new Date(START - 60000).toISOString(),
  };
  for (const [i, home] of [loc.location_id, HOME.location_id].entries()) {
    await t.layer.run(
      {
        sql: "INSERT INTO audit_entry(chain,seq,kind,location_id,client_id,action,ts) VALUES('audit-90d',@seq,'control',@home,'test-agent','arm_home',@ts)",
        params: { seq: i + 1, home, ts: START },
      },
      never,
    );
  }
  const first = await t.inquiry.getHistory(req, never);
  const cursor = first.data.next_cursor;
  if (!cursor) throw new Error("Missing control continuation.");
  const controls = await t.inquiry.getHistory({ ...req, cursor }, never);
  expect(controls.data.entries).toEqual([
    {
      at: new Date(START).toISOString(),
      source: "bridge",
      kind: "control",
      summary: "arm_home",
      client_id: "test-agent",
    },
  ]);
  expect(controls.data.next_cursor).toBeUndefined();
});
describe("the Inquiry manager: get_events", () => {
  it("reads from the start on a first read, in order, with the device's name and local times", async () => {
    const test = await harness();
    await store(test, "e-1", { device_id: "d-door", kind: "contact.open" });
    await store(test, "e-2", { priority: "HIGH", late: true });

    const reply = await test.inquiry.getEvents({}, AGENT_A, never);

    expect(idsOf(reply)).toEqual(["e-1", "e-2"]);
    expect(reply.data.events[0]).toMatchObject({
      seq: 1,
      kind: "contact.open",
      occurred_at: "2026-11-07T09:00:00.000Z",
      occurred_at_local: "2026-11-07T11:00:00.000+02:00",
      device: { id: "d-door", name: "דלת כניסה", room: "כניסה" },
      summary: "Event e-1",
    });
    expect(reply.data.events[0]).not.toHaveProperty("late");
    expect(reply.data.events[1]).toMatchObject({ late: true });
    expect(reply.data.has_more).toBe(false);
  });

  it("pages to the end with next_cursor, never repeating or skipping an event", async () => {
    const test = await withEvents(5);

    const first = await test.inquiry.getEvents({ limit: 2 }, undefined, never);
    const second = await test.inquiry.getEvents(
      { limit: 2, cursor: first.data.next_cursor },
      undefined,
      never,
    );
    const third = await test.inquiry.getEvents(
      { limit: 2, cursor: second.data.next_cursor },
      undefined,
      never,
    );
    const done = await test.inquiry.getEvents(
      { limit: 2, cursor: third.data.next_cursor },
      undefined,
      never,
    );

    expect([first, second, third].map(idsOf)).toEqual([
      ["e-1", "e-2"],
      ["e-3", "e-4"],
      ["e-5"],
    ]);
    expect([first, second, third].map((page) => page.data.has_more)).toEqual([
      true,
      true,
      false,
    ]);
    expect(done.data.events).toEqual([]);
    expect(done.data.next_cursor).toBe(third.data.next_cursor);
  });

  it("moves the cursor past every event it examined, so a filter that matches nothing does not repeat them", async () => {
    const test = await withEvents(3);

    const none = await test.inquiry.getEvents(
      { min_priority: "HIGH" },
      undefined,
      never,
    );
    await store(test, "e-4", { priority: "HIGH" });
    const next = await test.inquiry.getEvents(
      { min_priority: "HIGH", cursor: none.data.next_cursor },
      undefined,
      never,
    );

    expect(none.data.events).toEqual([]);
    expect(decodeCursor(none.data.next_cursor)?.place.seq).toBe(3);
    expect(idsOf(next)).toEqual(["e-4"]);
  });

  it("filters by priority (that or higher), kind and device", async () => {
    const test = await harness();
    await store(test, "low", { priority: "LOW", device_id: "d-door" });
    await store(test, "med", { priority: "MEDIUM", kind: "motion" });
    await store(test, "high", {
      priority: "HIGH",
      kind: "contact.open",
      device_id: "d-door",
    });
    const ids = async (request: Parameters<InquiryManager["getEvents"]>[0]) =>
      idsOf(await test.inquiry.getEvents(request, undefined, never));

    await expect(ids({ min_priority: "MEDIUM" })).resolves.toEqual([
      "med",
      "high",
    ]);
    await expect(ids({ kind: "contact.open" })).resolves.toEqual(["high"]);
    await expect(ids({ device_id: "d-door" })).resolves.toEqual([
      "low",
      "high",
    ]);
  });

  it("keeps a mark for each client: with no cursor a client reads only what is new to it", async () => {
    const test = await withEvents(2);
    await test.inquiry.getEvents({}, AGENT_A, never);
    await store(test, "e-3");

    const a = await test.inquiry.getEvents({}, AGENT_A, never);
    const b = await test.inquiry.getEvents({}, AGENT_B, never);

    expect(idsOf(a)).toEqual(["e-3"]);
    expect(idsOf(b)).toEqual(["e-1", "e-2", "e-3"]);
  });

  it("answers a cursor from an older epoch from the start of the current epoch, and says so", async () => {
    const test = await withEvents(2);
    const first = await test.inquiry.getEvents({}, undefined, never);
    await test.layer.run(
      {
        sql: "UPDATE log_meta SET epoch = 2 WHERE location_id = @location_id",
        params: { location_id: "loc-1" },
      },
      never,
    );

    const reply = await test.inquiry.getEvents(
      { cursor: first.data.next_cursor },
      undefined,
      never,
    );

    expect(reply.data.epoch_changed).toBe(true);
    expect(idsOf(reply)).toEqual(["e-1", "e-2"]);
    const after = await test.inquiry.getEvents(
      { cursor: reply.data.next_cursor },
      undefined,
      never,
    );
    expect(after.data).not.toHaveProperty("epoch_changed");
  });

  it("refuses a cursor that is not its own, names another location, or is from an epoch it does not hold", async () => {
    const test = await withEvents(1);
    const good = await test.inquiry.getEvents({}, undefined, never);
    const future = Buffer.from(
      JSON.stringify({ v: 1, l: "loc-1", e: 9, s: 0 }),
      "utf8",
    ).toString("base64url");

    for (const request of [
      { cursor: "not a cursor" },
      { cursor: good.data.next_cursor, location_id: "loc-2" },
      { cursor: future },
    ]) {
      const error = await rejection(
        test.inquiry.getEvents(request, undefined, never),
      );
      expect(error.kind).toBe("invalid_argument");
    }
  });

  it("reads a shared household's stored events with their source identity", async () => {
    const shared: LocationState = {
      ...HOME,
      location_id: "loc-shared",
      ownership: "shared",
    };
    const test = await harness([HOME, shared]);
    await store(test, "s-1", { location_id: "loc-shared" });

    const reply = await test.inquiry.getEvents(
      { location_id: "loc-shared" },
      AGENT_A,
      never,
    );
    expect(reply.data.events).toMatchObject([
      { event_id: "s-1", location_id: "loc-shared" },
    ]);
  });

  it("retains the event and device ids when one Ring field alone exceeds the page budget", async () => {
    const test = await harness();
    await store(test, "e-1", {
      device_id: DOOR.device_id,
      kind: "ring.other",
      ringKind: "a".repeat(24_000),
    });
    const page = await test.inquiry.getEvents({}, AGENT_A, never);
    expect(page.data.events[0]).toMatchObject({
      event_id: "e-1",
      device: { id: DOOR.device_id },
    });
    expect(page.data.events[0]?.ring_kind?.endsWith("…")).toBe(true);
    expect(page.data.has_more).toBe(false);
  });

  it("pages verbose events without losing the first omitted event", async () => {
    const test = await harness();
    for (let n = 1; n <= 30; n++) {
      await store(test, String(n), { summary: "שלום".repeat(240) });
    }
    const first = await test.inquiry.getEvents({}, AGENT_A, never);
    expect(first.data.has_more).toBe(true);
    expect(first.data.events.length).toBeGreaterThan(0);
    const json = JSON.stringify(first);
    expect(
      Buffer.byteLength(json) + Buffer.byteLength(JSON.stringify(json)),
    ).toBeLessThanOrEqual(24000);
    const next = await test.inquiry.getEvents(
      { cursor: first.data.next_cursor },
      AGENT_B,
      never,
    );
    expect(next.data.events[0]?.seq).toBe(first.data.events.length + 1);
    expect((await test.inquiry.getEvents({}, AGENT_A, never)).data).toEqual(
      next.data,
    );
  });

  it("caps the limit, and fails as unavailable when the store is down", async () => {
    const test = await withEvents(3);

    const capped = await test.inquiry.getEvents(
      { limit: 100_000 },
      undefined,
      never,
    );
    test.cut();
    const down = await rejection(test.inquiry.getEvents({}, undefined, never));

    expect(capped.data.events).toHaveLength(3);
    expect(down.kind).toBe("unavailable");
  });
});
