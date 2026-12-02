import {
  browserOwnerSession,
  checkClipBytes,
  playInChromium,
} from "./browser-playback-check.ts";
import { createHash, createHmac } from "node:crypto";
import { writeFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { FileMediaObjects } from "../../src/core/access/media/index.ts";
import { MediaPermissions } from "../../src/core/access/settings/index.ts";
import { fetchAs } from "../scenarios/fetch-as-receiver.ts";
import { join } from "node:path";
import * as directCapture from "../../src/connector/access/ring-adapter/direct-capture.ts";
import { afterEach, expect, it, vi } from "vitest";
import { PilotLinks } from "../../src/connector/access/ring-partner/links.ts";
import { partnerConfig } from "../../src/connector/access/ring-partner/index.ts";
import { recordingEventId } from "../../src/connector/engines/normalize/index.ts";
import { SystemClock } from "../../src/utilities/clock/index.ts";
import { openSqliteQueryLayer } from "../../src/utilities/query-layer/index.ts";
import {
  eventually,
  freePort,
  startTestCore,
  type Cleanups,
} from "./core-fixture.ts";
import { linkTestHome } from "./link-test-home.ts";
import { OTHER_AGENT } from "./core-fixture.ts";
import { linkAgent } from "./link-agent.ts";
import { connectOverHttp } from "../support/index.ts";
import {
  clipTool,
  getEventsTool,
  shareEventMediaTool,
} from "../../src/contract/index.ts";

const cleanups: Cleanups = [];
afterEach(async () => {
  for (const stop of cleanups.splice(0).reverse()) await stop();
});
const pair = {
  activeFrom: new Date(Date.now() - 60_000).toISOString(),
  accountId: "owner",
  ringHouseholdId: "partner-home",
  ringDeviceId: "partner-camera",
  locationId: "bridge-home",
  deviceId: "bridge-camera",
};
const appId = "synthetic-app",
  secret = "synthetic-credential",
  signingKey = "synthetic-signing";
const dbFile =
  "ring-pilot-links-" +
  createHash("sha256").update(appId).digest("hex").slice(0, 16) +
  ".sqlite";
it("rejects ambiguous pairings on either side", () => {
  const config = { clientId: appId, clientSecret: secret, signingKey };
  for (const changed of [{ deviceId: "other" }, { accountId: "other" }])
    expect(
      partnerConfig.safeParse({
        ...config,
        pairs: [pair, { ...pair, ...changed }],
      }).success,
    ).toBe(false);
});

it("commits one signed detection in the paired household and forgets its private reference on unlink", async () => {
  const store = openSqliteQueryLayer(":memory:", { clock: new SystemClock() });
  const receiver = {
    client_id: "receiver",
    scopes: ["media"],
    redirect_uris: ["https://receiver.example.test/callback"],
  };
  const folder = await mkdtemp(join(tmpdir(), "paired-media-"));
  cleanups.push(() => rm(folder, { recursive: true, force: true }));
  const mediaObjects = new FileMediaObjects(folder);
  const core = await startTestCore(cleanups, {
    store,
    mediaObjects,
    framesPerHour: 3,
    clipsPerHour: 7,
    agents: [{ ...OTHER_AGENT, scopes: ["read", "media"] }, receiver],
  });
  const sample = process.env.RING_PILOT_EVENT_DIRECTORY;
  const photo = sample
    ? await readFile(join(sample, "event.jpg"))
    : Buffer.concat([
        Buffer.from([255, 216]),
        Buffer.alloc(98_000),
        Buffer.from([255, 217]),
      ]);
  if (!sample)
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=s=96x64:r=10",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440",
      "-c:a",
      "aac",
      "-t",
      "1",
      "-c:v",
      "libx264",
      join(folder, "event.mp4"),
    ]);
  const clip = await readFile(join(sample ?? folder, "event.mp4"));
  const silent = execFileSync("ffmpeg", [
    "-v",
    "error",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=s=96x64:r=10",
    "-t",
    "1",
    "-c:v",
    "libx264",
    "-an",
    "-movflags",
    "frag_keyframe+empty_moov",
    "-f",
    "mp4",
    "pipe:1",
  ]);
  const requested: string[] = [];
  let recordingPending = false;
  const photoStarted = Promise.withResolvers<undefined>();
  const finishPhoto = Promise.withResolvers<undefined>();
  const signal = new AbortController().signal;
  const port = await freePort(),
    time = Date.now() - 15_000;
  const shared = {
    ...pair,
    ringDeviceId: "other-partner-camera",
    deviceId: "shared-camera",
    locationId: "shared-home",
  };
  let clipFailure: "before-stream" | "after-stream" | undefined;
  let failedStreams = 0;
  let household = pair.ringHouseholdId,
    lookups = 0;
  const dataDir = await linkTestHome(
    core,
    cleanups,
    {
      locations: [
        {
          location_id: pair.locationId,
          name: "Home",
          ownership: "owned",
          time_zone: "UTC",
        },
        {
          location_id: shared.locationId,
          name: "Shared",
          ownership: "shared",
          time_zone: "UTC",
        },
      ],
      devices: [pair, shared].map((p) => ({
        location_id: p.locationId,
        device_id: p.deviceId,
        type: "camera",
        name: "Same camera name",
        power_mode: "wired",
        online: true,
        state: {},
      })),
    },
    undefined,
    {
      directRead: (req) => {
        if (req.operation === "clip") {
          if (clipFailure === "before-stream")
            return Promise.resolve({
              status: "unavailable",
              code: "RING_UNAVAILABLE",
              captureStarted: false,
            });
          if (clipFailure === "after-stream") failedStreams++;
          return Promise.resolve({
            status: "media" as const,
            source: "live" as const,
            capturedAt: time + 1000,
            duration: 1,
            hasSound: false,
            ...(clipFailure === "after-stream"
              ? {}
              : { clip: silent.toString("base64") }),
            frames: [{ jpeg: photo.toString("base64"), offset_ms: 0 }],
          });
        }
        return Promise.resolve(
          req.operation === "history"
            ? { status: "history", entries: [] }
            : {
                status: "media",
                source: "forced",
                capturedAt: time,
                frames: [{ jpeg: photo.toString("base64"), offset_ms: 0 }],
              },
        );
      },
      prepare: async (dir) => {
        const links = new PilotLinks(join(dir, dbFile), appId, secret);
        try {
          links.save({
            account: pair.accountId,
            masked: "a***",
            access: "test-access",
            session: "test-session",
            linkedAt: time - 1000,
            tokenExpiry: time + 3_600_000,
            sessionExpiry: time + 3_600_000,
            expires: time + 3_600_000,
          });
        } finally {
          links.close();
        }
        const path = join(dir, "pairing.json");
        await writeFile(
          path,
          JSON.stringify({
            clientId: appId,
            clientSecret: secret,
            signingKey,
            port,
            pairs: [pair, shared],
          }),
        );
        return path;
      },
      send: (url, init) => {
        const target = new URL(url instanceof Request ? url.url : url);
        if (target.pathname.endsWith("/capabilities"))
          return Promise.resolve(
            Response.json({
              data: {
                attributes: {
                  components: {
                    items: [{ component_id: "lens", component_type: "lens" }],
                  },
                },
              },
            }),
          );
        if (target.pathname.includes("/media/")) {
          const image = target.pathname.endsWith("/image/download");
          if (typeof init?.body !== "string")
            throw new Error("Expected a media request body.");
          const options = JSON.parse(init.body) as {
            components: unknown;
            audio_options?: { audio_enabled: boolean };
          };
          expect(options.components).toEqual([{ component_id: "lens" }]);
          if (!image) expect(options.audio_options?.audio_enabled).toBe(true);
          if (!image && recordingPending)
            return Promise.resolve(new Response(null, { status: 425 }));
          requested.push(image ? "photo" : "clip");
          if (image) photoStarted.resolve(undefined);
          return (image ? finishPhoto.promise : Promise.resolve()).then(
            () =>
              new Response(Uint8Array.from(image ? photo : clip), {
                headers: {
                  "content-type": image ? "image/jpeg" : "video/mp4",
                  "x-media-timestamp": String(time + 1),
                },
              }),
          );
        }
        const device = [pair, shared].find(
          (p) => target.pathname === "/v1/devices/" + p.ringDeviceId,
        );
        if (!device)
          return Promise.resolve(new Response(null, { status: 404 }));
        lookups++;
        return Promise.resolve(
          Response.json({
            data: {
              type: "devices",
              id: device.ringDeviceId,
              relationships: { location: { data: { id: household } } },
            },
          }),
        );
      },
    },
  );
  await eventually(async () =>
    Boolean(await core.running.core.state.device(pair.deviceId, signal)),
  );
  const reader = new PilotLinks(join(dataDir, dbFile), appId, secret);
  cleanups.push(() => {
    reader.close();
    return Promise.resolve();
  });
  const eventId = "x".repeat(140);
  const payload = {
    meta: { version: "1.1", account_id: pair.accountId, request_id: "one" },
    data: {
      type: "motion_detected",
      id: eventId,
      attributes: {
        source_type: "devices",
        source: pair.ringDeviceId,
        timestamp: time,
        sub_type: "human",
        component_ids: ["lens"],
      },
    },
  };
  async function post(value: unknown, key = signingKey) {
    const body = JSON.stringify(value);
    const res = await fetch(core.url + "/ring/webhook", {
      method: "POST",
      body,
      headers: {
        "x-signature":
          "sha256=" + createHmac("sha256", key).update(body).digest("hex"),
      },
    });
    await res.text();
    return res.status;
  }
  const id = recordingEventId({
    householdId: pair.ringHouseholdId,
    deviceId: pair.ringDeviceId,
    eventId,
  });
  expect(await post(payload, "wrong")).toBe(403);
  expect(
    await post({ ...payload, meta: { ...payload.meta, account_id: "other" } }),
  ).toBe(200);
  expect(
    await post({
      ...payload,
      data: {
        ...payload.data,
        attributes: { ...payload.data.attributes, timestamp: time - 2000 },
      },
    }),
  ).toBe(200);
  expect(lookups).toBe(0);
  household = "moved";
  expect(await post(payload)).toBe(200);
  expect(reader.recordingById(pair.accountId, id, Date.now())).toBeUndefined();
  household = pair.ringHouseholdId;
  expect(
    await post({
      ...payload,
      data: {
        ...payload.data,
        attributes: { ...payload.data.attributes, source: shared.ringDeviceId },
      },
    }),
  ).toBe(200);
  expect(
    reader.recordingById(
      shared.accountId,
      recordingEventId({
        householdId: household,
        deviceId: shared.ringDeviceId,
        eventId,
      }),
      Date.now(),
    ),
  ).toBeUndefined();
  expect(
    await Promise.all([
      post(payload),
      post({ ...payload, meta: { ...payload.meta, request_id: "retry" } }),
    ]),
  ).toEqual([200, 200]);
  const events = () =>
    store.all(
      {
        sql: "SELECT location_id,device_id,event_id,occurred_at FROM event WHERE kind='motion'",
        params: {},
      },
      signal,
    );
  await eventually(async () => (await events()).length > 0);
  expect(await events()).toEqual([
    {
      location_id: pair.locationId,
      device_id: pair.deviceId,
      event_id: id,
      occurred_at: time,
    },
  ]);
  expect(reader.recordingById(pair.accountId, id, Date.now())).toMatchObject({
    eventId,
    deviceId: pair.ringDeviceId,
    householdId: household,
    components: ["lens"],
    time,
  });
  const endpoint = new URL("/mcp", core.url);
  const mediaEndpoint = new URL("/mcp/media", core.url);
  const readToken = await linkAgent(endpoint);
  const readerClient = await connectOverHttp(endpoint, {
    accessToken: readToken,
  });
  cleanups.push(() => readerClient.close());
  expect(
    (await readerClient.client.listTools({})).tools.map((tool) => tool.name),
  ).not.toContain("share_event_media");
  const upgrade = await fetch(mediaEndpoint, {
    method: "POST",
    headers: { authorization: "Bearer " + readToken },
  });
  expect(upgrade.status).toBe(403);
  expect(upgrade.headers.get("www-authenticate")).toContain(
    'scope="read media"',
  );
  const mediaToken = await linkAgent(mediaEndpoint);
  const client = await connectOverHttp(mediaEndpoint, {
    accessToken: mediaToken,
  });
  cleanups.push(() => client.close());
  expect(
    (await client.client.listTools({})).tools.map((tool) => tool.name),
  ).toContain("share_event_media");
  const history = await client.client.callTool({
    name: "get_events",
    arguments: { location_id: pair.locationId, device_id: pair.deviceId },
  });
  const entries = getEventsTool.reply.parse(history.structuredContent).data
    .events;
  expect(entries).toHaveLength(1);
  expect(entries[0]).toMatchObject({
    event_id: id,
    kind: "motion",
    device: { id: pair.deviceId },
    occurred_at: new Date(time).toISOString(),
  });
  await new MediaPermissions(store).save(
    pair.locationId,
    pair.deviceId,
    receiver.client_id,
    { enabled: true, approved: true, sound: true },
    signal,
  );
  await eventually(async () =>
    (await client.client.listTools()).tools.some((t) => t.name === "get_frame"),
  );
  const snapshot = () =>
    client.client.callTool({
      name: "get_frame",
      arguments: { device_id: pair.deviceId, fresh: true },
    });
  const deniedFrame = await snapshot();
  expect(deniedFrame.isError).toBe(true);
  expect(deniedFrame.content.some((block) => block.type === "image")).toBe(
    false,
  );
  await new MediaPermissions(store).save(
    pair.locationId,
    pair.deviceId,
    OTHER_AGENT.client_id,
    { enabled: true, approved: true, sound: true },
    signal,
  );
  const frameReply = await snapshot();
  expect(
    frameReply.isError,
    JSON.stringify(frameReply.structuredContent),
  ).not.toBe(true);
  const frame = frameReply.content.find((block) => block.type === "image");
  expect(
    frame &&
      createHash("sha256")
        .update(Buffer.from(frame.data, "base64"))
        .digest("hex"),
  ).toBe(createHash("sha256").update(photo).digest("hex"));
  // Pending recordings and failed frame extraction reach different failure paths after dispatch.
  // Neither starts a camera stream. The same client can still retrieve the ready recording.
  const extractFrames = vi.spyOn(directCapture, "clipFrames");
  for (const failure of ["pending", "extraction"] as const) {
    recordingPending = failure === "pending";
    for (let attempt = 0; attempt < 8; attempt++) {
      if (failure === "extraction")
        extractFrames.mockRejectedValueOnce(
          new Error("frame extraction failed"),
        );
      const failed = await client.client.callTool({
        name: "get_clip",
        arguments: { event_id: id },
      });
      expect(failed.structuredContent).toMatchObject({
        error: {
          code:
            failure === "pending" ? "RING_UNAVAILABLE" : "BRIDGE_UNAVAILABLE",
        },
      });
      expect(failed.content.every((block) => block.type === "text")).toBe(true);
    }
  }
  expect(extractFrames).toHaveBeenCalledTimes(8);
  extractFrames.mockRestore();
  const requestsBeforeSuccess = requested.length;
  const directClip = await client.client.callTool({
    name: "get_clip",
    arguments: { event_id: id },
  });
  expect(
    directClip.isError,
    JSON.stringify(directClip.structuredContent),
  ).not.toBe(true);
  expect(directClip.content.filter((b) => b.type === "image")).toHaveLength(3);
  expect(
    directClip.content.find((b) => b.type === "resource_link"),
  ).toBeDefined();
  expect(
    (
      await client.client.callTool({
        name: "get_frame",
        arguments: { device_id: shared.deviceId },
      })
    ).isError,
  ).toBe(true);
  const receiverToken = await linkAgent(
    endpoint,
    receiver.redirect_uris[0],
    "media",
  );
  const receiverClient = await connectOverHttp(endpoint, {
    accessToken: receiverToken,
  });
  cleanups.push(() => receiverClient.close());
  for (const eventIdToRead of ["no-such-recording", id]) {
    const response = await receiverClient.client.callTool({
      name: "get_clip",
      arguments: { event_id: eventIdToRead },
    });
    expect(response.structuredContent).toMatchObject({
      error: { code: "ACTION_DISABLED" },
    });
    expect(response.structuredContent).not.toHaveProperty("data");
    expect(response.content.every((block) => block.type === "text")).toBe(true);
  }
  const directItem = clipTool.reply.parse(directClip.structuredContent).data;
  const playback = directItem.browser_playback_url;
  if (!playback) throw new Error("Missing browser playback link");
  const session = await browserOwnerSession(core, playback);
  await checkClipBytes(playback, session, clip);
  const ownerRow = await store.get(
    {
      sql: "SELECT receiver_id FROM media_access_log WHERE media_id=@item AND operation='owner_playback' AND outcome='allowed'",
      params: { item: directItem.media_id },
    },
    signal,
  );
  expect(ownerRow?.receiver_id).toBe(OTHER_AGENT.client_id);
  if (!sample && process.env.RING_TEST_BROWSER_PLAYBACK === "1")
    await playInChromium(playback, session, true);
  expect(await fetchAs(core.url, directItem.uri, mediaToken)).toMatchObject({
    status: 200,
    digest: createHash("sha256").update(clip).digest("hex"),
  });
  expect((await fetchAs(core.url, directItem.uri, receiverToken)).status).toBe(
    403,
  );
  for (const kind of ["photo", "clip"] as const) {
    const transfer = client.client.callTool({
      name: "share_event_media",
      arguments: {
        location_id: pair.locationId,
        device_id: pair.deviceId,
        event_id: id,
        kind,
        receiver_id: receiver.client_id,
      },
    });
    const historyRequest = {
      name: "get_history",
      arguments: {
        location_id: pair.locationId,
        from: new Date(time - 1000).toISOString(),
      },
    };
    if (kind === "photo") {
      await photoStarted.promise;
      try {
        await Promise.all(
          [
            historyRequest,
            {
              name: "get_frame",
              arguments: { device_id: pair.deviceId, fresh: true },
            },
          ].map(async (request) => {
            const overlap = await client.client.callTool(request);
            expect(overlap.structuredContent).toMatchObject({
              error: {
                code: "CONNECTOR_BUSY",
                retryable: true,
                retry_after_s: 2,
              },
            });
            expect(
              overlap.content.some((block) => block.type === "image"),
            ).toBe(false);
          }),
        );
      } finally {
        finishPhoto.resolve(undefined);
        await transfer;
      }
    }
    const result = await transfer;
    if (kind === "photo") {
      expect((await client.client.callTool(historyRequest)).isError).not.toBe(
        true,
      );
      expect(
        (await snapshot()).content.some((block) => block.type === "image"),
      ).toBe(true);
      // One initial frame, one recorded photo and the successful post-contention frame.
      const limited = await snapshot();
      expect(limited.structuredContent).toMatchObject({
        error: { code: "RATE_LIMITED" },
      });
    }
    const item = shareEventMediaTool.reply.parse(result.structuredContent).data;
    if (item.status !== "ready")
      throw new Error("Expected a complete event item.");
    const received = await fetchAs(core.url, item.uri, receiverToken);
    expect(received).toMatchObject({
      status: 200,
      digest: createHash("sha256")
        .update(kind === "photo" ? photo : clip)
        .digest("hex"),
    });
    // The direct read already fetched the event clip. A silent and a sound-enabled
    // rendition have distinct storage identities.
    expect(requested.slice(requestsBeforeSuccess)).toEqual(
      kind === "photo" || directItem.has_sound
        ? ["clip", "photo"]
        : ["clip", "photo", "clip"],
    );
  }
  const permissions = new MediaPermissions(store);
  await permissions.save(
    pair.locationId,
    pair.deviceId,
    OTHER_AGENT.client_id,
    { enabled: true, approved: true, sound: false },
    signal,
  );
  expect(
    (
      await fetch(playback, {
        headers: { cookie: session, range: "bytes=1-8" },
      })
    ).status,
  ).toBe(403);
  clipFailure = "before-stream";
  for (let attempt = 0; attempt < 7; attempt++) {
    const unavailable = await client.client.callTool({
      name: "get_clip",
      arguments: { device_id: pair.deviceId, seconds: 1 },
    });
    expect(unavailable.structuredContent).toMatchObject({
      error: { code: "RING_UNAVAILABLE", retryable: true },
    });
    expect(unavailable.content.every((block) => block.type === "text")).toBe(
      true,
    );
  }
  clipFailure = "after-stream";
  const requestClip = {
    name: "get_clip",
    arguments: { device_id: pair.deviceId, seconds: 1 },
  };
  for (let attempt = 0; attempt < 7; attempt++) {
    const partial = await receiverClient.client.callTool(requestClip);
    expect(partial.structuredContent).toMatchObject({
      error: { code: "RING_UNAVAILABLE" },
    });
    expect(partial.content.every((block) => block.type === "text")).toBe(true);
  }
  for (let retry = 0; retry < 2; retry++) {
    const limited = await receiverClient.client.callTool(requestClip);
    expect(limited.structuredContent).toMatchObject({
      error: { code: "RATE_LIMITED" },
    });
  }
  expect(failedStreams).toBe(7);
  clipFailure = undefined;
  const liveReply = await client.client.callTool({
    name: "get_clip",
    arguments: { device_id: pair.deviceId, seconds: 1 },
  });
  const live = clipTool.reply.parse(liveReply.structuredContent).data;
  expect(live.has_sound).toBe(false);
  if (!live.browser_playback_url) throw new Error("Missing on-demand playback");
  await checkClipBytes(live.browser_playback_url, session, silent);
  if (!sample && process.env.RING_TEST_BROWSER_PLAYBACK === "1")
    await playInChromium(live.browser_playback_url, session, false);
  const tracks = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "stream=codec_type",
      "-of",
      "csv=p=0",
      "-i",
      "pipe:0",
    ],
    { input: silent, encoding: "utf8" },
  );
  expect(tracks.trim()).toBe("video");
  await permissions.save(
    pair.locationId,
    pair.deviceId,
    OTHER_AGENT.client_id,
    { enabled: true, approved: true, sound: true },
    signal,
  );
  const self = await client.client.callTool({
    name: "share_event_media",
    arguments: {
      location_id: pair.locationId,
      device_id: pair.deviceId,
      event_id: id,
      kind: "clip",
      receiver_id: OTHER_AGENT.client_id,
    },
  });
  const sharedClip = shareEventMediaTool.reply.parse(self.structuredContent);
  if (sharedClip.data.status !== "ready" || !sharedClip.browser_playback_url)
    throw new Error("Missing recorded clip playback");
  await checkClipBytes(sharedClip.browser_playback_url, session, clip);
  const granted = await client.client.callTool({
    name: "get_clip",
    arguments: { event_id: id },
  });
  const activePlayback = clipTool.reply.parse(granted.structuredContent).data
    .browser_playback_url;
  if (!activePlayback) throw new Error("Missing link for revocation check");
  const expiredGrant = new URL(sharedClip.data.uri).searchParams.get("grant");
  if (!expiredGrant) throw new Error("Missing test ticket");
  await store.run(
    {
      sql: "UPDATE media_ticket SET expires_at=0 WHERE token_hash=@hash",
      params: { hash: createHash("sha256").update(expiredGrant).digest("hex") },
    },
    signal,
  );
  expect(
    (
      await fetch(sharedClip.browser_playback_url, {
        headers: { cookie: session, range: "bytes=1-8" },
      })
    ).status,
  ).toBe(403);
  await permissions.save(
    pair.locationId,
    pair.deviceId,
    OTHER_AGENT.client_id,
    { enabled: true, approved: false, sound: true },
    signal,
  );
  expect(
    (
      await fetch(activePlayback, {
        headers: { cookie: session, range: "bytes=1-8" },
      })
    ).status,
  ).toBe(403);
  const denied = await client.client.callTool({
    name: "get_clip",
    arguments: { device_id: pair.deviceId, seconds: 1 },
  });
  expect(denied.structuredContent).toMatchObject({
    error: { code: "ACTION_DISABLED" },
  });
  // Removing the receiver's OAuth grants invalidates its browser request before the item check.
  await store.run(
    { sql: "DELETE FROM oidc_item WHERE model='Grant'", params: {} },
    signal,
  );
  const disconnected = await fetch(activePlayback, {
    headers: { cookie: session, range: "bytes=0-7" },
  });
  expect(disconnected.status).toBe(401);
  expect((await disconnected.arrayBuffer()).byteLength).toBe(0);
  expect(
    await post({ ...payload, data: { type: "app_integration_removed" } }),
  ).toBe(200);
  expect(reader.recordingById(pair.accountId, id, Date.now())).toBeUndefined();
  const before = lookups;
  expect(await post(payload)).toBe(200);
  expect(lookups).toBe(before);
}, 60_000);
