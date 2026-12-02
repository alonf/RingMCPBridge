import { afterEach, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MediaHandoff } from "../../src/core/managers/media/index.ts";
import { DownloadLifetime } from "../../src/core/clients/web/index.ts";
import { MediaPermissions } from "../../src/core/access/settings/index.ts";
import {
  FileMediaObjects,
  MediaTickets,
} from "../../src/core/access/media/index.ts";
import { SystemClock } from "../../src/utilities/clock/index.ts";
import { openSqliteQueryLayer } from "../../src/utilities/query-layer/index.ts";
import { startTestCore, type Cleanups } from "./core-fixture.ts";

const cleanups: Cleanups = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});
const signal = new AbortController().signal;

async function rig(clip?: string) {
  const clock = new SystemClock();
  const db = openSqliteQueryLayer(":memory:", { clock });
  const dir = await mkdtemp(join(tmpdir(), "clip-claim-"));
  cleanups.push(() => rm(dir, { recursive: true, force: true }));
  const core = (
    await startTestCore(cleanups, {
      store: db,
      mediaObjects: new FileMediaObjects(dir),
      agents: [
        {
          client_id: "one",
          scopes: ["read", "media"],
          redirect_uris: ["https://one.example.test/callback"],
        },
      ],
    })
  ).running.core;
  const at = clock.now();
  await core.state.applyInventory(
    {
      snapshot_version: 1,
      locations: [
        {
          location_id: "home",
          name: "Home",
          ownership: "owned",
          time_zone: "UTC",
          as_of: at,
          state_version: 1,
        },
      ],
      devices: [
        {
          device_id: "camera",
          location_id: "home",
          name: "Camera",
          type: "camera",
          power_mode: "wired",
          online: true,
          state: {},
          as_of: at,
          state_version: 2,
        },
      ],
    },
    signal,
  );
  const permissions = new MediaPermissions(db);
  await permissions.save(
    "home",
    "camera",
    "one",
    { enabled: true, sound: true, approved: true },
    signal,
  );
  const media = core.media;
  if (!media) throw new Error("Expected storage");
  const handoff = new MediaHandoff({
    lifetime: new DownloadLifetime(),
    media,
    tickets: new MediaTickets(db, clock),
    permissions,
    state: core.state,
    settings: core.settings,
    sharedPersonEventsAllowed: true,
    publicUrl: "https://bridge.test",
    eventMatches: () => Promise.resolve(true),
    locateEvent: () =>
      Promise.resolve({ location_id: "home", device_id: "camera" }),
    direct: () =>
      Promise.resolve({
        status: "media",
        source: "event",
        capturedAt: at,
        hasSound: false,
        duration: 1,
        frames: [{ jpeg: "YQ==", offset_ms: 0 }],
        ...(clip && { clip }),
      }),
  });
  const key = {
    householdId: "home",
    cameraId: "camera",
    eventId: "event",
    kind: "clip" as const,
    capturedAt: at,
    hasSound: false,
  };
  const capture = () =>
    handoff.direct({ event_id: "event" }, "get_clip", "one", signal, true);
  return { media, db, key, capture };
}
it("waits for an existing event clip claim before granting access", async () => {
  const { media, db, key, capture } = await rig("YQ==");
  const started = Promise.withResolvers<boolean>();
  const finish = Promise.withResolvers<boolean>();
  const first = media.stage(
    key,
    async () => {
      started.resolve(true);
      await finish.promise;
      return { length: 1, body: [Buffer.from("a")] };
    },
    signal,
  );
  try {
    await started.promise;
    expect(await capture()).toMatchObject({
      status: "unavailable",
      code: "MEDIA_PENDING",
    });
    expect(
      await db.get(
        { sql: "SELECT COUNT(*) AS n FROM media_ticket", params: {} },
        signal,
      ),
    ).toMatchObject({ n: 0 });
  } finally {
    finish.resolve(true);
    await first;
  }
  expect(await capture()).toMatchObject({
    status: "ready",
    data: { duration_s: 1 },
  });
});
it("returns the exact bytes described by the capture when a different representation won the event claim", async () => {
  const { media, key, capture } = await rig("YQ==");
  const winner = await media.stage(
    { ...key, capturedAt: key.capturedAt - 2000 },
    () => Promise.resolve({ length: 2, body: [Buffer.from("bb")] }),
    signal,
  );
  const result = await capture();
  expect(result).toMatchObject({
    status: "ready",
    capturedAt: key.capturedAt,
    frames: [{ jpeg: "YQ==", offset_ms: 0 }],
    data: { key_frame_count: 1, duration_s: 1 },
  });
  if (result.status !== "ready") throw new Error("Missing clip");
  expect(result.data.media_id).not.toBe(winner.id);
  expect(await media.read(result.data.media_id, 0, 1, signal)).toEqual(
    Uint8Array.of(97),
  );
  expect((await media.find(key, signal))?.id).toBe(winner.id);
  expect(await capture()).toMatchObject({
    data: { media_id: result.data.media_id },
  });
});
it("reports and audits a missing recorded clip without charging a fresh capture", async () => {
  const { db, capture } = await rig();
  expect(await capture()).toMatchObject({
    status: "unavailable",
    code: "RING_UNAVAILABLE",
    captureStarted: false,
  });
  expect(
    await db.get(
      {
        sql: "SELECT outcome,denial_reason FROM media_access_log WHERE requester_id='one'",
        params: {},
      },
      signal,
    ),
  ).toMatchObject({ outcome: "incomplete", denial_reason: "clip_unavailable" });
});
