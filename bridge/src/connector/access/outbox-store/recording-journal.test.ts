// The recording journal (iteration 005, R01; K1, K3, K5, K6, K18), on real SQLite files: one press
// stays one event whichever of Ring's two sources comes first, nothing is kept of a write that
// fails half way, and the file upgrades and rolls back with work waiting in it.
import { copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeClock } from "../../../utilities/clock/index.ts";
import {
  openSqliteQueryLayer,
  runMigrations,
} from "../../../utilities/query-layer/index.ts";
import { OutboxStore, OutboxStoreError } from "./index.ts";
import type {
  CallbackObservation,
  HistoryScan,
  OfficialRecording,
  RecordingRoute,
} from "./index.ts";
import { OUTBOX_MIGRATIONS } from "./outbox-migrations.ts";

const START = Date.UTC(2026, 11, 7, 9, 0, 0);
const PRESSED_AT = START + 60_000;
const DAY_MS = 86_400_000;
const LAST_RELEASED_VERSION = 8;
const signal = new AbortController().signal;
const ROUTE: RecordingRoute = {
  account: "ring-account",
  linkedAt: START - DAY_MS,
  householdId: "ring-household",
  deviceId: "ring-camera",
};
const ANY_ID = expect.any(String) as unknown;
const RECORDING: OfficialRecording = {
  sourceId: "ring-recording-id",
  startedAt: PRESSED_AT - 4_000,
  endedAt: PRESSED_AT + 25_000,
};

let folder: string;
let clock: FakeClock;
let remembered: string[];
const opened: OutboxStore[] = [];

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "recording-journal-"));
  clock = new FakeClock(START + 10 * 60_000);
  remembered = [];
});

afterEach(async () => {
  for (const store of opened.splice(0)) await store.close();
  await rm(folder, { recursive: true, force: true });
});

async function open(name = "outbox.db"): Promise<OutboxStore> {
  const store = await OutboxStore.open(
    { path: join(folder, name), clock },
    signal,
  );
  opened.push(store);
  return store;
}

async function closeAll(): Promise<void> {
  for (const store of opened.splice(0)) await store.close();
}

function draft(eventId: string) {
  return {
    eventId,
    body: { event_id: eventId, data: { source: "test" } },
    remember: () => {
      remembered.push(eventId);
    },
  };
}

function callback(
  sourceId: string,
  changes: Partial<CallbackObservation> = {},
): CallbackObservation {
  return {
    route: ROUTE,
    kind: "ding",
    sourceId,
    at: PRESSED_AT,
    delayed: false,
    event: draft("event-" + sourceId),
    ...changes,
  };
}

function scan(
  recordings: readonly OfficialRecording[] = [RECORDING],
  changes: Partial<HistoryScan> = {},
): HistoryScan {
  return {
    route: ROUTE,
    kind: "ding",
    recordings,
    scannedTo: clock.now(),
    holdAfter: clock.now() - 3 * 60_000,
    activeSince: 0,
    hold: ({ sourceId }) => draft("event-" + sourceId),
    publish: ({ sourceId }) => draft("event-" + sourceId),
    publishHeld: ({ eventId }) => draft(eventId),
    unclear: () => undefined,
    ...changes,
  };
}

const NOTHING = { published: 0, matched: 0, held: 0, ambiguous: 0, dropped: 0 };

async function events(store: OutboxStore) {
  await store.markAllUnsent(signal);
  return store.takeDueEvents(signal);
}

async function eventIds(store: OutboxStore): Promise<string[]> {
  return (await events(store)).map((event) => event.eventId);
}

describe("one press from two sources", () => {
  it("keeps the callback's event when history shows the recording afterwards", async () => {
    const store = await open();
    expect(await store.recordings.storeCallback(callback("a"), signal)).toBe(
      "written",
    );
    expect(await store.recordings.storeScan(scan(), signal)).toEqual({
      ...NOTHING,
      matched: 1,
    });
    expect(await store.recordings.storeScan(scan(), signal)).toEqual(NOTHING);
    expect(await eventIds(store)).toEqual(["event-a"]);
  });

  it("keeps the recording's event when the callback comes afterwards, also after the core has it", async () => {
    const store = await open();
    expect(await store.recordings.storeScan(scan(), signal)).toMatchObject({
      published: 1,
    });
    const [published] = await events(store);
    await store.acknowledge("event-ring-recording-id", signal);

    expect(await store.recordings.storeCallback(callback("a"), signal)).toBe(
      "matched",
    );
    expect(await store.recordings.storeCallback(callback("a"), signal)).toBe(
      "known",
    );
    expect(await store.recordings.storeScan(scan(), signal)).toEqual(NOTHING);
    expect(await events(store)).toEqual([]);
    expect(published?.body).toMatchObject({
      data: { source: "test", recovery: { batch_id: ANY_ID } },
    });
    expect(remembered).toEqual(["event-ring-recording-id"]);
  });

  it("keeps a second press during a recording that already has its callback", async () => {
    const store = await open();
    await store.recordings.storeScan(scan(), signal);
    await store.recordings.storeCallback(callback("a"), signal);
    const second = callback("b", { at: PRESSED_AT + 10_000 });
    expect(await store.recordings.storeCallback(second, signal)).toBe(
      "written",
    );
    expect(await eventIds(store)).toEqual([
      "event-ring-recording-id",
      "event-b",
    ]);
  });

  it.each([
    ["another kind", { kind: "motion" }],
    ["another account link", { route: { ...ROUTE, linkedAt: START } }],
    ["another household", { route: { ...ROUTE, householdId: "other" } }],
    ["another camera", { route: { ...ROUTE, deviceId: "other" } }],
    ["another account", { route: { ...ROUTE, account: "other" } }],
    ["a time outside the recording", { at: PRESSED_AT + 26_000 }],
  ] as const)(
    "never joins a callback of %s to the recording",
    async (_title, changes) => {
      const store = await open();
      await store.recordings.storeScan(scan(), signal);
      expect(
        await store.recordings.storeCallback(callback("a", changes), signal),
      ).toBe("written");
      expect(await eventIds(store)).toHaveLength(2);
    },
  );

  it("keeps one Ring id apart when it appears for a press and for a motion", async () => {
    const store = await open();
    const motion = callback("same", {
      kind: "motion",
      event: draft("event-motion"),
    });
    await store.recordings.storeCallback(callback("same"), signal);
    expect(await store.recordings.storeCallback(motion, signal)).toBe(
      "written",
    );
    expect(await eventIds(store)).toEqual(["event-same", "event-motion"]);
  });

  it("does not join another lens", async () => {
    const store = await open();
    await store.recordings.storeScan(
      scan([{ ...RECORDING, lens: "left" }]),
      signal,
    );
    expect(
      await store.recordings.storeCallback(
        callback("a", { lens: "right" }),
        signal,
      ),
    ).toBe("written");
  });
});

describe("a callback that a household rule dropped", () => {
  const dropped = (sourceId: string, at = PRESSED_AT) =>
    callback(sourceId, { at, event: undefined });

  it.each([
    ["listed afterwards", false],
    ["held back already", true],
  ])("explains its recording, %s", async (_title, isHeld) => {
    const store = await open();
    const held = scan([RECORDING], { holdAfter: 0 });
    if (isHeld)
      expect(await store.recordings.storeScan(held, signal)).toMatchObject({
        held: 1,
      });
    expect(await store.recordings.storeCallback(dropped("a"), signal)).toBe(
      "dropped",
    );
    expect(await store.recordings.storeScan(scan(), signal)).toEqual({
      ...NOTHING,
      matched: 1,
    });
    expect(await events(store)).toEqual([]);
  });

  it("does not hide another press", async () => {
    const store = await open();
    const other = {
      sourceId: "other",
      startedAt: PRESSED_AT + 60_000,
      endedAt: PRESSED_AT + 85_000,
    };
    await store.recordings.storeCallback(dropped("a"), signal);
    const later = callback("b", { at: PRESSED_AT + 10_000 });
    expect(await store.recordings.storeCallback(later, signal)).toBe("written");
    await store.recordings.storeScan(scan([RECORDING, other]), signal);
    expect(await eventIds(store)).toEqual(["event-b", "event-other"]);
  });

  it("does not hide the overlapping recording of a press without a callback", async () => {
    const store = await open();
    await store.recordings.storeScan(scan(), signal);
    // Its own recording was published before the rule, so the other one is a further press.
    expect(await store.recordings.storeCallback(dropped("a"), signal)).toBe(
      "matched",
    );
    const other = { ...RECORDING, sourceId: "other" };
    await store.recordings.storeScan(scan([RECORDING, other]), signal);
    expect(await eventIds(store)).toEqual([
      "event-ring-recording-id",
      "event-other",
    ]);
  });

  it("is told when Ring sends it again without the rule, and only once", async () => {
    const store = await open();
    const send = (observation: CallbackObservation) =>
      store.recordings.storeCallback(observation, signal);
    expect(await send(dropped("a"))).toBe("dropped");
    expect(await send(dropped("a"))).toBe("known");
    expect(await send(callback("a"))).toBe("written");
    expect(await send(callback("a"))).toBe("known");
    expect(await send(dropped("a"))).toBe("known");
    expect(await store.recordings.storeScan(scan(), signal)).toMatchObject({
      matched: 1,
    });
    expect(await eventIds(store)).toEqual(["event-a"]);
  });
});

describe("what the evidence cannot decide", () => {
  const overlapping: OfficialRecording = {
    sourceId: "overlapping",
    startedAt: PRESSED_AT - 1_000,
    endedAt: PRESSED_AT + 40_000,
  };

  it("publishes neither of two recordings that share one callback, and reports them once", async () => {
    const store = await open();
    await store.recordings.storeCallback(callback("a"), signal);
    const both = scan([RECORDING, overlapping]);
    expect(await store.recordings.storeScan(both, signal)).toEqual({
      ...NOTHING,
      ambiguous: 2,
    });
    expect(await store.recordings.storeScan(both, signal)).toEqual(NOTHING);
    expect(await eventIds(store)).toEqual(["event-a"]);
  });

  it("writes the notice with the observation, so that a restart cannot lose it", async () => {
    let store = await open();
    await store.recordings.storeCallback(callback("a"), signal);
    const both = scan([RECORDING, overlapping], {
      unclear: () => (batchId) => ({
        eventId: "notice-" + batchId,
        body: { kind: "health.history_incomplete" },
      }),
    });
    await store.recordings.storeScan(both, signal);
    await closeAll();
    store = await open();
    await store.recordings.storeScan(both, signal);
    await store.endRecoveryBatch([], signal);
    const kinds = (await events(store)).map(({ body }) => body.kind);
    expect(kinds).toEqual([undefined, "health.history_incomplete"]);
  });

  it("holds a recent one back, because its callback may still come", async () => {
    const store = await open();
    await store.recordings.storeCallback(callback("a"), signal);
    const recent = scan([RECORDING, overlapping], {
      holdAfter: RECORDING.startedAt,
    });
    expect(await store.recordings.storeScan(recent, signal)).toEqual({
      ...NOTHING,
      held: 2,
      heldSince: RECORDING.startedAt,
    });
  });

  it("gives the same answer when Ring lists the second one later", async () => {
    const store = await open();
    await store.recordings.storeCallback(callback("a"), signal);
    await store.recordings.storeScan(scan([RECORDING]), signal);
    expect(
      await store.recordings.storeScan(scan([RECORDING, overlapping]), signal),
    ).toEqual({ ...NOTHING, ambiguous: 1 });
    expect(await eventIds(store)).toEqual(["event-a"]);
  });

  it("resolves them when a later callback tells them apart", async () => {
    const store = await open();
    await store.recordings.storeCallback(callback("a"), signal);
    const both = scan([RECORDING, overlapping]);
    await store.recordings.storeScan(both, signal);
    await store.recordings.storeCallback(
      callback("b", { at: PRESSED_AT + 35_000 }),
      signal,
    );
    expect(await store.recordings.storeScan(both, signal)).toEqual({
      ...NOTHING,
      matched: 2,
    });
    expect(await store.recordings.storeScan(both, signal)).toEqual(NOTHING);
  });

  it("sends nothing for a callback that fits two recordings already published", async () => {
    const store = await open();
    await store.recordings.storeScan(scan([RECORDING, overlapping]), signal);
    expect(await store.recordings.storeCallback(callback("a"), signal)).toBe(
      "ambiguous",
    );
    expect(await eventIds(store)).toHaveLength(2);
  });
});

describe("callbacks after two overlapping recordings were published", () => {
  // Only the first covers second 5, both cover second 15, only the second covers second 25.
  const first = {
    sourceId: "first",
    startedAt: PRESSED_AT,
    endedAt: PRESSED_AT + 20_000,
  };
  const second = {
    sourceId: "second",
    startedAt: PRESSED_AT + 10_000,
    endedAt: PRESSED_AT + 30_000,
  };

  it.each([
    ["one press in both", [15], 2],
    ["a press in both, then one in the first", [15, 5], 2],
    ["a press in both, then one in the second", [15, 25], 2],
    ["two presses in both", [15, 16], 2],
    ["three presses in both", [15, 16, 17], 3],
    ["three presses, the shared one first", [15, 5, 25], 3],
    ["three presses, the shared one first, the others swapped", [15, 25, 5], 3],
    ["three presses, the shared one second", [5, 15, 25], 3],
    ["three presses, the shared one second, from the end", [25, 15, 5], 3],
    ["three presses, the shared one last", [5, 25, 15], 3],
    ["three presses, the shared one last, from the end", [25, 5, 15], 3],
  ])("give %s one event for each press", async (_title, seconds, total) => {
    const store = await open();
    await store.recordings.storeScan(scan([first, second]), signal);
    for (const s of seconds) {
      const pressed = callback(String(s), { at: PRESSED_AT + s * 1_000 });
      await store.recordings.storeCallback(pressed, signal);
      // Ring sends a callback again when it missed the answer.
      expect(await store.recordings.storeCallback(pressed, signal)).toBe(
        "known",
      );
    }
    expect(await eventIds(store)).toHaveLength(total);
    await store.recordings.storeScan(scan([first, second]), signal);
    expect(await eventIds(store)).toHaveLength(total);
  });

  it("count a waiting callback again after a restart", async () => {
    let store = await open();
    await store.recordings.storeScan(scan([first, second]), signal);
    for (const s of [15, 5]) {
      const pressed = callback(String(s), { at: PRESSED_AT + s * 1_000 });
      await store.recordings.storeCallback(pressed, signal);
    }
    await closeAll();
    store = await open();
    const last = callback("25", { at: PRESSED_AT + 25_000 });
    expect(await store.recordings.storeCallback(last, signal)).toBe("written");
  });
});

describe("the history scan", () => {
  it("holds a recent recording back, and publishes it once the hold has passed", async () => {
    const store = await open();
    const held = scan([RECORDING], { holdAfter: RECORDING.endedAt - 1 });
    expect(await store.recordings.storeScan(held, signal)).toEqual({
      ...NOTHING,
      held: 1,
      heldSince: RECORDING.startedAt,
    });
    expect(await store.recordings.storeCallback(callback("a"), signal)).toBe(
      "written",
    );
    expect(await store.recordings.storeScan(scan(), signal)).toEqual({
      ...NOTHING,
      matched: 1,
    });
  });

  it("keeps a held recording for the next scans, whether or not they list it", async () => {
    let store = await open();
    const held = scan([RECORDING], { holdAfter: RECORDING.endedAt - 1 });
    await store.recordings.storeScan(held, signal);
    await closeAll();
    store = await open();
    const stillHeld = { ...held, recordings: [] };
    expect(await store.recordings.storeScan(stillHeld, signal)).toEqual({
      ...NOTHING,
      held: 1,
      heldSince: RECORDING.startedAt,
    });
    expect(await store.recordings.storeScan(scan([]), signal)).toEqual({
      ...NOTHING,
      published: 1,
    });
    expect(await eventIds(store)).toEqual(["event-ring-recording-id"]);
    expect(await store.recordings.storeScan(scan(), signal)).toEqual(NOTHING);
  });

  it.each([
    ["longer one first", false],
    ["shorter one first", true],
  ])(
    "takes one recording listed twice as its widest interval, the %s",
    async (_title, isReversed) => {
      const store = await open();
      await store.recordings.storeCallback(callback("a"), signal);
      const shorter = { ...RECORDING, startedAt: PRESSED_AT + 1 };
      const rows = [RECORDING, shorter];
      if (isReversed) rows.reverse();
      expect(await store.recordings.storeScan(scan(rows), signal)).toEqual({
        ...NOTHING,
        matched: 1,
      });
      expect(await eventIds(store)).toEqual(["event-a"]);
    },
  );

  it("judges and publishes a held recording by its widest interval, and keeps its subtype", async () => {
    const store = await open();
    const hold = () => ({ ...draft("event-a"), subType: "human" });
    const holdAfter = RECORDING.endedAt - 1;
    const later = { ...RECORDING, startedAt: PRESSED_AT + 1 };
    const seen: unknown[] = [];
    const note = (recording: object) => {
      seen.push(recording);
      return draft("event-a");
    };
    await store.recordings.storeScan(
      scan([RECORDING], { holdAfter, hold }),
      signal,
    );
    // Ring moves the start past the press, and leaves the subtype out.
    await store.recordings.storeScan(
      scan([later], { holdAfter, hold: () => draft("event-a") }),
      signal,
    );
    await store.recordings.storeScan(scan([], { publishHeld: note }), signal);
    const { startedAt, endedAt } = RECORDING;
    expect(seen).toMatchObject([{ startedAt, endedAt, subType: "human" }]);

    const other = { ...RECORDING, sourceId: "other" };
    const route = { ...ROUTE, deviceId: "other" };
    await store.recordings.storeScan(
      scan([other], { route, holdAfter }),
      signal,
    );
    await store.recordings.storeScan(
      scan([{ ...later, sourceId: "other" }], { route, publish: note }),
      signal,
    );
    expect(seen[1]).toMatchObject({ startedAt, endedAt });
  });

  it("explains a held recording by the callback in the part that Ring took back", async () => {
    const store = await open();
    await store.recordings.storeScan(
      scan([RECORDING], { holdAfter: RECORDING.endedAt - 1 }),
      signal,
    );
    await store.recordings.storeCallback(callback("a"), signal);
    const later = { ...RECORDING, startedAt: PRESSED_AT + 1 };
    expect(await store.recordings.storeScan(scan([later]), signal)).toEqual({
      ...NOTHING,
      matched: 1,
    });
  });

  it("remembers a held recording's subtype when Ring lists it again without one", async () => {
    const store = await open();
    const hold = () => ({ ...draft("event-a"), subType: "human" });
    const publish = vi.fn(() => draft("event-a"));
    const held = scan([RECORDING], { holdAfter: RECORDING.endedAt - 1, hold });
    await store.recordings.storeScan(held, signal);
    await store.recordings.storeScan(scan([RECORDING], { publish }), signal);
    expect(publish).toHaveBeenCalledWith(
      expect.objectContaining({ sourceId: RECORDING.sourceId }),
      "human",
    );
  });

  it.each([
    ["left out", []],
    ["listed again", [RECORDING]],
    [
      "listed with a later start",
      [{ ...RECORDING, startedAt: PRESSED_AT + 1 }],
    ],
  ])(
    "never uses a held recording from before the pairing, %s",
    async (_title, recordings) => {
      const store = await open();
      const holdAfter = RECORDING.endedAt - 1;
      await store.recordings.storeScan(
        scan([RECORDING], { holdAfter }),
        signal,
      );
      const activeSince = RECORDING.startedAt + 1;
      const later = scan(recordings, { activeSince });
      expect(await store.recordings.storeScan(later, signal)).toMatchObject({
        published: 0,
        held: 0,
      });
      expect(await store.recordings.storeScan(scan([]), signal)).toEqual(
        NOTHING,
      );
      expect(await eventIds(store)).toEqual([]);
    },
  );

  it("decides again when Ring names the lens of a recording that another lens's callback explained", async () => {
    const store = await open();
    const right = callback("a", { lens: "right" });
    await store.recordings.storeCallback(right, signal);
    expect(await store.recordings.storeScan(scan(), signal)).toMatchObject({
      matched: 1,
    });
    const left = scan([{ ...RECORDING, lens: "left" }]);
    expect(await store.recordings.storeScan(left, signal)).toEqual({
      ...NOTHING,
      published: 1,
    });
    expect(await store.recordings.storeScan(left, signal)).toEqual(NOTHING);
    expect(await eventIds(store)).toHaveLength(2);
  });

  it.each([
    ["an explained", callback("a", { lens: "right" }), "event-a"],
    ["a published", undefined, "event-ring-recording-id"],
  ])(
    "decides nothing again about %s recording from before the pairing",
    async (_title, pressed, only) => {
      const store = await open();
      if (pressed) await store.recordings.storeCallback(pressed, signal);
      await store.recordings.storeScan(scan(), signal);
      const late = callback("b", { lens: "right" });
      if (!pressed) await store.recordings.storeCallback(late, signal);
      const relisted = { startedAt: PRESSED_AT + 1, lens: "left" };
      const unclear = vi.fn(() => undefined);
      const later = scan([{ ...RECORDING, ...relisted }], {
        activeSince: RECORDING.startedAt + 1,
        unclear,
      });
      expect(await store.recordings.storeScan(later, signal)).toEqual(NOTHING);
      expect(unclear).not.toHaveBeenCalled();
      expect(await eventIds(store)).toEqual([only]);
    },
  );

  it("remembers that a recording began before the pairing, also when Ring lists a later start afterwards", async () => {
    const store = await open();
    const activeSince = RECORDING.startedAt + 1;
    const later = { ...RECORDING, startedAt: activeSince + 1 };
    for (const listed of [[later, RECORDING], [later]])
      expect(
        await store.recordings.storeScan(scan(listed, { activeSince }), signal),
      ).toEqual(NOTHING);
    expect(await eventIds(store)).toEqual([]);
  });

  it("remembers it also when the rest of the read could not be kept", async () => {
    const store = await open();
    const activeSince = RECORDING.startedAt + 1;
    const later = { ...RECORDING, startedAt: activeSince + 1 };
    const other = { ...later, sourceId: "other" };
    const publish = () => {
      throw new Error("The process ends here.");
    };
    const cutOff = scan([RECORDING, other], { activeSince, publish });
    await expect(store.recordings.storeScan(cutOff, signal)).rejects.toThrow();
    await store.recordings.storeScan(scan([later], { activeSince }), signal);
    expect(await eventIds(store)).toEqual([]);
  });

  it("says that an event may be missing when a published recording turns out to be another lens's", async () => {
    const store = await open();
    await store.recordings.storeScan(scan(), signal);
    expect(
      await store.recordings.storeCallback(
        callback("a", { lens: "right" }),
        signal,
      ),
    ).toBe("matched");
    const left = scan([{ ...RECORDING, lens: "left" }]);
    expect(await store.recordings.storeScan(left, signal)).toEqual({
      ...NOTHING,
      ambiguous: 1,
    });
    expect(await store.recordings.storeScan(left, signal)).toEqual(NOTHING);
  });

  it("does not ask again about a recording that a rule dropped", async () => {
    const store = await open();
    const dropping = scan([RECORDING], { publish: () => undefined });
    expect(await store.recordings.storeScan(dropping, signal)).toEqual({
      ...NOTHING,
      dropped: 1,
    });
    expect(await store.recordings.storeScan(scan(), signal)).toEqual(NOTHING);
    expect(await events(store)).toEqual([]);
  });

  it("keeps both presses when a recording's start moves back over an earlier press (K18)", async () => {
    const store = await open();
    const later = { ...RECORDING, startedAt: PRESSED_AT + 10_000 };
    await store.recordings.storeCallback(callback("a"), signal);
    expect(
      await store.recordings.storeScan(scan([later]), signal),
    ).toMatchObject({ published: 1 });
    const before = await events(store);

    const moved = { ...later, startedAt: PRESSED_AT - 2_000 };
    expect(await store.recordings.storeScan(scan([moved]), signal)).toEqual(
      NOTHING,
    );
    expect(await events(store)).toEqual(before);
    expect(before.map((event) => event.eventId)).toEqual([
      "event-a",
      "event-ring-recording-id",
    ]);
  });

  it("keeps progress for each camera, kind and account link, and never moves it back", async () => {
    const store = await open();
    await store.recordings.storeScan(scan([], { scannedTo: START }), signal);
    await store.recordings.storeScan(
      scan([], { scannedTo: START - 1 }),
      signal,
    );
    const read = (route: RecordingRoute, kind: "ding" | "motion") =>
      store.recordings.scannedTo(route, kind, signal);
    expect(await read(ROUTE, "ding")).toBe(START);
    expect(await read(ROUTE, "motion")).toBeUndefined();
    expect(await read({ ...ROUTE, linkedAt: START }, "ding")).toBeUndefined();
  });
});

describe("recovery batches", () => {
  it("gives a delayed callback a batch, and ends it with a marker of the same id", async () => {
    const store = await open();
    await store.recordings.storeCallback(
      callback("a", { delayed: true }),
      signal,
    );
    const [event] = await events(store);
    expect(event?.body).toMatchObject({
      data: { recovery: { batch_id: ANY_ID, delayed: true } },
    });
    expect(await store.endRecoveryBatch([], signal)).toBe(true);
    expect(await store.endRecoveryBatch([], signal)).toBe(false);
    await store.acknowledge("event-a", signal);
    const [marker] = await store.takeDue(10, signal);
    expect(event?.body.data).toMatchObject({
      recovery: { batch_id: marker?.messageId },
    });
    expect(marker?.kind).toBe("catchup_done");
  });

  it("keeps one batch open across a restart, for every event written meanwhile", async () => {
    let store = await open();
    await store.openRecoveryBatch(signal);
    await store.appendEvent("first", () => ({ data: {} }), signal);
    await closeAll();
    store = await open();
    await store.openRecoveryBatch(signal);
    await store.appendEvent("second", () => ({}), signal);
    const bodies = (await events(store)).map((event) => event.body);
    expect(bodies).toHaveLength(2);
    expect(bodies[0]).toEqual(bodies[1]);
    await store.endRecoveryBatch([], signal);
    await store.appendEvent("third", () => ({}), signal);
    await store.acknowledge("first", signal);
    await store.acknowledge("second", signal);
    const [marker] = await store.takeDue(10, signal);
    await store.acknowledge(marker?.messageId ?? "", signal);
    expect((await events(store))[0]?.body).toEqual({});
  });
});

describe("a camera event read again from the community history", () => {
  it("is queued once, also after the core has acked it", async () => {
    const store = await open();
    const add = (recovered: boolean) =>
      store.appendCameraEvent(
        "push",
        { kind: "motion" },
        { recovered, ringKey: "push" },
        signal,
      );
    expect(await add(false)).toBe("written");
    expect((await events(store))[0]?.body).toEqual({ kind: "motion" });
    await store.acknowledge("push", signal);
    expect(await add(true)).toBe("duplicate");
    expect(await store.endRecoveryBatch([], signal)).toBe(false);
    expect(await store.depth(signal)).toBe(0);
  });

  it("opens a batch when it was missed", async () => {
    const store = await open();
    await store.appendCameraEvent(
      "lost",
      {},
      { recovered: true, ringKey: "lost" },
      signal,
    );
    expect(await store.endRecoveryBatch([], signal)).toBe(true);
  });
});

/** Every table a recovery write touches, in the order it touches them. */
const WRITES = [
  ["the batch", "recovery_batch"],
  ["the event", "outbox"],
  ["the observation", "source_observation"],
  ["the progress", "official_history_progress"],
] as const;

describe("a failure half way (K6)", () => {
  /** Makes the next insert into `table` fail, as a full disk would. */
  function breakTable(table: string): () => void {
    const file = new DatabaseSync(join(folder, "outbox.db"));
    file.exec(
      `CREATE TRIGGER broken BEFORE INSERT ON ${table} BEGIN SELECT RAISE(ABORT, 'full'); END`,
    );
    return () => {
      file.exec("DROP TRIGGER broken");
      file.close();
    };
  }

  it.each(WRITES)(
    "keeps nothing of a scan when %s fails",
    async (_t, table) => {
      const store = await open();
      const repair = breakTable(table);
      try {
        await expect(
          store.recordings.storeScan(scan(), signal),
        ).rejects.toBeInstanceOf(OutboxStoreError);
      } finally {
        repair();
      }
      expect(await store.depth(signal)).toBe(0);
      expect(await store.endRecoveryBatch([], signal)).toBe(false);
      expect(
        await store.recordings.scannedTo(ROUTE, "ding", signal),
      ).toBeUndefined();
      expect(await store.recordings.storeScan(scan(), signal)).toMatchObject({
        published: 1,
      });
    },
  );

  it.each(WRITES.slice(0, 3))(
    "keeps nothing of a delayed callback when %s fails",
    async (_t, table) => {
      const store = await open();
      const delayed = callback("a", { delayed: true });
      const repair = breakTable(table);
      try {
        await expect(
          store.recordings.storeCallback(delayed, signal),
        ).rejects.toBeInstanceOf(OutboxStoreError);
      } finally {
        repair();
      }
      expect(await store.depth(signal)).toBe(0);
      expect(await store.recordings.storeCallback(delayed, signal)).toBe(
        "written",
      );
    },
  );

  it("keeps nothing when the private reference cannot be saved", async () => {
    const store = await open();
    const refused = {
      ...draft("event-a"),
      remember: () => {
        throw new Error("Account link changed.");
      },
    };
    await expect(
      store.recordings.storeCallback(callback("a", { event: refused }), signal),
    ).rejects.toThrow("Account link changed.");
    await expect(
      store.recordings.storeScan(
        scan([RECORDING], { publish: () => refused }),
        signal,
      ),
    ).rejects.toThrow("Account link changed.");
    expect(await store.depth(signal)).toBe(0);
    expect(await store.endRecoveryBatch([], signal)).toBe(false);
  });
});

describe("the file", () => {
  it("still knows a press after a restart, and keeps none of Ring's ids", async () => {
    let store = await open();
    await store.recordings.storeCallback(callback("a"), signal);
    await store.recordings.storeScan(scan(), signal);
    await store.acknowledge("event-a", signal);
    await closeAll();
    const bytes = (await readFile(join(folder, "outbox.db"))).toString(
      "latin1",
    );
    const { account, householdId, deviceId } = ROUTE;
    for (const id of [account, householdId, deviceId, RECORDING.sourceId])
      expect(bytes).not.toContain(id);
    store = await open();
    expect(await store.recordings.storeCallback(callback("a"), signal)).toBe(
      "known",
    );
    expect(await store.recordings.storeScan(scan(), signal)).toEqual(NOTHING);
  });

  it("forgets an observation with its 30-day evidence, and not before", async () => {
    const store = await open();
    await store.recordings.storeCallback(callback("a"), signal);
    await clock.advance(PRESSED_AT + 30 * DAY_MS - 1 - clock.now());
    await store.forgetExpiredObservations(signal);
    expect(await store.recordings.storeCallback(callback("a"), signal)).toBe(
      "known",
    );
    await clock.advance(1);
    await store.forgetExpiredObservations(signal);
    await store.acknowledge("event-a", signal);
    expect(await store.recordings.storeCallback(callback("a"), signal)).toBe(
      "written",
    );
  });

  /** A file as the last release left it: an event, a marker, a counter and a checkpoint waiting. */
  async function releasedFile(name: string): Promise<void> {
    const layer = openSqliteQueryLayer(join(folder, name), { clock });
    await runMigrations(
      layer,
      OUTBOX_MIGRATIONS.slice(0, LAST_RELEASED_VERSION),
      { clock },
      signal,
    );
    for (const sql of [
      `INSERT INTO outbox (message_id, kind, body, created_at) VALUES ('old-event', 'event', '{"kind":"motion"}', 1)`,
      "INSERT INTO outbox (message_id, kind, body, created_at) VALUES ('old-marker', 'catchup_done', '{}', 2)",
      "UPDATE state_counter SET last_version = 41",
      "INSERT INTO catchup_mark (mark_id, last_event_at) VALUES (1, 5)",
      "INSERT INTO camera_history_checkpoint (camera_id, scanned_at) VALUES ('42', 6)",
    ]) {
      await layer.run({ sql, params: {} }, signal);
    }
    await layer.close();
  }

  it("upgrades with work waiting, and changes none of it", async () => {
    await releasedFile("outbox.db");
    const store = await open();
    expect(await events(store)).toEqual([
      { eventId: "old-event", body: { kind: "motion" } },
    ]);
    await store.acknowledge("old-event", signal);
    expect(await store.takeDue(10, signal)).toMatchObject([
      { messageId: "old-marker", kind: "catchup_done" },
    ]);
    expect(await store.catchupStart(signal)).toBe(5);
    expect(await store.cameraCheckpoints(signal)).toEqual(new Map([["42", 6]]));
    expect(await store.recordings.storeScan(scan(), signal)).toMatchObject({
      published: 1,
    });
  });

  it("rolls back to the last release and forward again without losing a row", async () => {
    await releasedFile("outbox.db");
    let store = await open();
    await store.recordings.storeScan(scan(), signal);
    await store.endRecoveryBatch([], signal);
    await closeAll();
    await copyFile(join(folder, "outbox.db"), join(folder, "copy.db"));

    // The last release's own statements, on the newer file.
    const layer = openSqliteQueryLayer(join(folder, "copy.db"), { clock });
    await runMigrations(
      layer,
      OUTBOX_MIGRATIONS.slice(0, LAST_RELEASED_VERSION),
      { clock },
      signal,
    );
    await layer.run(
      {
        sql: "INSERT INTO outbox (message_id, kind, body, created_at) VALUES ('while-rolled-back', 'event', '{}', 3)",
        params: {},
      },
      signal,
    );
    const rows = await layer.all(
      { sql: "SELECT message_id, kind FROM outbox ORDER BY seq", params: {} },
      signal,
    );
    await layer.close();
    expect(rows.map((row) => row.kind)).toEqual([
      "event",
      "catchup_done",
      "event",
      "catchup_done",
      "event",
    ]);

    store = await open("copy.db");
    expect(await store.depth(signal)).toBe(rows.length);
    expect(await store.recordings.storeScan(scan(), signal)).toEqual(NOTHING);
    expect(await store.recordings.storeCallback(callback("a"), signal)).toBe(
      "matched",
    );
  });
});
