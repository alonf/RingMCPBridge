import { expect, it } from "vitest";
import { directHistory } from "./direct-history.ts";

it("pages hub rows at equal timestamps without duplicating history when a new row arrives", async () => {
  const now = 1800000000000;
  const row = (id: number) => ({
    datatype: "contact.open",
    body: [
      {
        zid: "door",
        timestamp: now,
        event_id: String(id),
        description: String(id),
      },
    ],
  });
  const rows = Array.from({ length: 150 }, (_, i) => row(i));
  const port = {
    alarmHistory: (_home: string, offset: number) =>
      Promise.resolve(rows.slice(offset, offset + 100)),
    cameraHistoryPage: () => Promise.resolve({ events: [] }),
    devices: () => Promise.resolve([]),
  };
  const req = {
    operation: "history",
    householdId: "house",
    phase: "alarm",
    cameraId: "door",
    from: now,
    to: now,
  } as const;
  const signal = new AbortController().signal;
  const first = await directHistory(port, req, [], signal);
  if (first.status !== "history" || !first.next)
    throw new Error("Missing first page.");
  rows.unshift(row(151));
  const second = await directHistory(
    port,
    { ...req, page: first.next },
    [],
    signal,
  );
  if (second.status !== "history") throw new Error("Missing second page.");
  expect(second.next).toBeUndefined();
  expect([...first.entries, ...second.entries].map((e) => e.summary)).toEqual(
    Array.from({ length: 150 }, (_, i) => String(i)),
  );
});

it("keeps device, time and camera event policy on a provider page and passes its continuation through", async () => {
  const now = 1800000000000;
  const entries = ["motion", "ding", "motion"].map((kind, i) => ({
    created_at: new Date(now + i).toISOString(),
    doorbot_id: 12,
    ding_id_str: String(i),
    kind,
  }));
  const result = await directHistory(
    {
      cameraHistoryPage: () =>
        Promise.resolve({ events: entries, meta: { pagination_key: "next" } }),
      alarmHistory: () => Promise.resolve([]),
      devices: () => Promise.resolve([]),
    },
    {
      operation: "history",
      householdId: "house",
      phase: "camera",
      cameraId: "12",
      from: now,
      to: now + 1,
    },
    [
      {
        location_id: "house",
        camera_id: "12",
        kind: "doorbell.ding",
        action: "drop",
      },
    ],
    new AbortController().signal,
  );
  expect(result).toEqual({
    status: "history",
    next: "next",
    entries: [
      {
        id: "camera.0",
        at: now,
        kind: "motion",
        summary: "motion",
        device_id: "12",
      },
    ],
  });
});
