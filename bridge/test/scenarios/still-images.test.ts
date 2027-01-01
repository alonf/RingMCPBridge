// I01 (iteration 005; FR-016, FR-018, FR-020, K17): event photos from a paired camera to an agent
// and to an external service, through the real home, link, core and downloads. Ring is simulated. It
// draws a circle and fine lines at the size it is asked for, and stretches them when the shape is
// wrong. The receiver decodes what arrives and measures it.
import { execFileSync } from "node:child_process";
import { createHash, createHmac } from "node:crypto";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { partnerConfig } from "../../src/connector/access/ring-partner/index.ts";
import { PilotLinks } from "../../src/connector/access/ring-partner/links.ts";
import { recordingEventId } from "../../src/connector/engines/normalize/index.ts";
import { shareEventMediaTool } from "../../src/contract/index.ts";
import {
  FileMediaObjects,
  jpegSize,
} from "../../src/core/access/media/index.ts";
import { MediaPermissions } from "../../src/core/access/settings/index.ts";
import { SystemClock } from "../../src/utilities/clock/index.ts";
import { openSqliteQueryLayer } from "../../src/utilities/query-layer/index.ts";
import { eventually, freePort, startTestCore } from "../host/core-fixture.ts";
import type { Cleanups, StartedCore } from "../host/core-fixture.ts";
import { linkAgent } from "../host/link-agent.ts";
import { linkTestHome } from "../host/link-test-home.ts";
import { connectOverHttp } from "../support/index.ts";

type Size = readonly [width: number, height: number];
interface Camera {
  readonly native: Size;
  readonly ratio?: string;
  /** Ring answers 400 to a taller still than this. */
  readonly tallest?: number;
  /** What Ring lists for the camera, in this order. */
  readonly components?: readonly string[];
  /** Ring sends its own size, whatever it is asked. */
  readonly ignoresSize?: true;
}
const CAMERAS = {
  square: { native: [1536, 1536], ratio: "1:1" },
  wide: { native: [1920, 1080], ratio: "16:9" },
  classic: { native: [1600, 1200], ratio: "4:3" },
  unstated: { native: [1920, 1080] },
  picky: { native: [1536, 1536], ratio: "1:1", tallest: 720 },
  stubborn: { native: [1920, 1080], ratio: "16:9", ignoresSize: true },
  huge: { native: [3840, 2160], ratio: "16:9", ignoresSize: true },
  tall: { native: [1080, 1920], ratio: "9:16", ignoresSize: true },
  layered: {
    native: [1536, 1536],
    ratio: "1:1",
    components: ["sensor", "lens"],
  },
  upgraded: { native: [1920, 1080], ratio: "16:9" },
} as const satisfies Record<string, Camera>;
type CameraName = keyof typeof CAMERAS;
const NAMES = Object.keys(CAMERAS) as CameraName[];

const HOME = "home-1";
const RING_HOME = "ring-home";
const APP = { id: "synthetic-app", secret: "synthetic", signing: "signing" };
const AGENT = "agent";
const SERVICE = "face-service";
const MAX_AGENT_PX = 1280;
const signal = new AbortController().signal;
const redirect = (id: string) => `https://${id}.example.test/callback`;
const time = Date.now() - 15_000;

const cleanups: Cleanups = [];
const asked: { camera: CameraName; size: Size }[] = [];
const askedFor = (camera: CameraName) =>
  asked.filter((a) => a.camera === camera).map((a) => a.size);
let core: StartedCore;
let mediaFolder: string;
let permissions: MediaPermissions;
let tokens: Record<string, string>;
let share: (
  camera: CameraName,
  requester: string,
  receiver: string,
) => Promise<{ code?: string; uri?: string; inline?: Buffer }>;

/** White on black: a circle in the middle, and one-pixel lines in the top left corner. */
function scene([width, height]: Size): Buffer {
  const pixels = Buffer.alloc(width * height);
  const radius = height / 4;
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1) {
      const isCircle = Math.hypot(x - width / 2, y - height / 2) <= radius;
      const isLine = x < width / 8 && y < height / 8 && x % 2 === 0;
      if (isCircle || isLine) pixels[y * width + x] = 255;
    }
  return pixels;
}
const drawn = new Map<string, Buffer>();
function draw(native: Size, [width, height]: Size): Buffer {
  const key = [...native, width, height].join();
  const known = drawn.get(key);
  if (known) return known;
  const raw = ["-f", "rawvideo", "-pix_fmt", "gray", "-s", native.join("x")];
  const jpeg = execFileSync(
    "ffmpeg",
    [
      ...["-v", "error", ...raw, "-i", "pipe:0"],
      ...["-vf", `scale=${String(width)}:${String(height)}`],
      ...["-frames:v", "1", "-q:v", "2", "-c:v", "mjpeg"],
      ...["-pix_fmt", "yuvj420p", "-f", "image2pipe", "pipe:1"],
    ],
    { input: scene(native), maxBuffer: 1 << 26 },
  );
  drawn.set(key, jpeg);
  return jpeg;
}

/** What a receiver sees after it decoded the photo. */
function measure(jpeg: Buffer) {
  const size = jpegSize(jpeg);
  if (!size) throw new Error("Expected a JPEG with a size.");
  const { width, height } = size;
  const pixels = execFileSync(
    "ffmpeg",
    [
      ...["-v", "error", "-i", "pipe:0"],
      ...["-f", "rawvideo", "-pix_fmt", "gray", "pipe:1"],
    ],
    { input: jpeg, maxBuffer: 1 << 26 },
  );
  expect(pixels).toHaveLength(width * height);
  const middleRow = pixels.subarray(
    Math.floor(height / 2) * width,
    (Math.floor(height / 2) + 1) * width,
  );
  const across = middleRow.filter((v) => v > 127).length;
  let up = 0;
  for (let y = 0; y < height; y += 1)
    if ((pixels[y * width + Math.floor(width / 2)] ?? 0) > 127) up += 1;
  const lines = pixels.subarray(
    Math.floor(height / 16) * width,
    Math.floor(height / 16) * width + Math.floor(width / 10),
  );
  const mean = lines.reduce((sum, v) => sum + v, 0) / lines.length;
  const detail = Math.sqrt(
    lines.reduce((sum, v) => sum + (v - mean) ** 2, 0) / lines.length,
  );
  return { size: [width, height], roundness: across / up, detail };
}

async function download(uri: string | undefined, client: string) {
  if (!uri) throw new Error("Expected a link.");
  const answer = await fetch(uri, {
    headers: { authorization: `Bearer ${tokens[client] ?? ""}` },
  });
  const bytes = Buffer.from(await answer.arrayBuffer());
  return { status: answer.status, bytes };
}

function answerRing(url: URL, init?: RequestInit): Response {
  const name = NAMES.find((n) => url.pathname.includes(`/devices/ring-${n}`));
  if (!name) return new Response(null, { status: 404 });
  const camera: Camera = CAMERAS[name];
  if (url.pathname.endsWith("/capabilities"))
    return Response.json({
      data: {
        attributes: {
          ...(camera.ratio && {
            video: { ratio: camera.ratio, max_resolution: 2160 },
          }),
          ...(camera.components && {
            components: {
              items: camera.components.map((type) => ({
                component_id: `${type}-1`,
                component_type: type,
              })),
            },
          }),
        },
      },
    });
  if (!url.pathname.endsWith("/image/download"))
    return Response.json({
      data: {
        type: "devices",
        id: `ring-${name}`,
        relationships: { location: { data: { id: RING_HOME } } },
      },
    });
  if (typeof init?.body !== "string") throw new Error("Expected a body.");
  const body = JSON.parse(init.body) as {
    type: string;
    image_options: { resolution: { width: number; height: number } };
  };
  expect(body.type).toBe("latest_in_range");
  const { width, height } = body.image_options.resolution;
  asked.push({ camera: name, size: [width, height] });
  if (height > (camera.tallest ?? height))
    return new Response(null, { status: 400 });
  const size: Size = camera.ignoresSize ? camera.native : [width, height];
  return new Response(Uint8Array.from(draw(camera.native, size)), {
    headers: {
      "content-type": "image/jpeg",
      "x-media-timestamp": String(time + 1),
    },
  });
}

async function writePartnerFiles(dir: string, port: number): Promise<string> {
  const file = createHash("sha256").update(APP.id).digest("hex").slice(0, 16);
  const links = new PilotLinks(
    join(dir, `ring-pilot-links-${file}.sqlite`),
    APP.id,
    APP.secret,
  );
  const later = time + 3_600_000;
  links.save({
    account: "owner",
    masked: "o***",
    access: "test-access",
    session: "test-session",
    linkedAt: time - 1000,
    tokenExpiry: later,
    sessionExpiry: later,
    expires: later,
  });
  links.close();
  const config = {
    clientId: APP.id,
    clientSecret: APP.secret,
    signingKey: APP.signing,
    port,
    pairs: NAMES.map((name) => ({
      activeFrom: new Date(time - 60_000).toISOString(),
      accountId: "owner",
      ringHouseholdId: RING_HOME,
      ringDeviceId: `ring-${name}`,
      locationId: HOME,
      deviceId: name,
    })),
  };
  partnerConfig.parse(config);
  const path = join(dir, "pairing.json");
  await writeFile(path, JSON.stringify(config));
  return path;
}

async function postMotion(name: CameraName): Promise<void> {
  const body = JSON.stringify({
    meta: { version: "1.1", account_id: "owner", request_id: name },
    data: {
      type: "motion_detected",
      id: `event-${name}`,
      attributes: {
        source_type: "devices",
        source: `ring-${name}`,
        timestamp: time,
      },
    },
  });
  const signature = createHmac("sha256", APP.signing).update(body);
  const answer = await fetch(core.url + "/ring/webhook", {
    method: "POST",
    body,
    headers: { "x-signature": "sha256=" + signature.digest("hex") },
  });
  expect(answer.status).toBe(200);
}
const eventOf = (name: CameraName) =>
  recordingEventId({
    householdId: RING_HOME,
    deviceId: `ring-${name}`,
    eventId: `event-${name}`,
  });

const mark = (enabled: boolean) =>
  core.running.core.settings.manageAccess(
    { kind: "service", client: SERVICE, enabled },
    signal,
  );

beforeAll(async () => {
  const store = openSqliteQueryLayer(":memory:", { clock: new SystemClock() });
  const folder = await mkdtemp(join(tmpdir(), "still-images-"));
  cleanups.push(() => rm(folder, { recursive: true, force: true }));
  mediaFolder = folder;
  core = await startTestCore(cleanups, {
    store,
    mediaObjects: new FileMediaObjects(folder),
    framesPerHour: 500,
    agents: [AGENT, SERVICE].map((id) => ({
      client_id: id,
      scopes: ["read", "media"],
      redirect_uris: [redirect(id)],
    })),
  });
  const port = await freePort();
  await linkTestHome(
    core,
    cleanups,
    {
      locations: [
        {
          location_id: HOME,
          name: "Home",
          ownership: "owned",
          time_zone: "UTC",
        },
      ],
      devices: NAMES.map((name) => ({
        location_id: HOME,
        device_id: name,
        type: "camera",
        name,
        power_mode: "wired",
        online: true,
        state: {},
      })),
    },
    undefined,
    {
      prepare: (dir) => writePartnerFiles(dir, port),
      send: (url, init) =>
        Promise.resolve(
          answerRing(new URL(url instanceof Request ? url.url : url), init),
        ),
    },
  );
  const { state } = core.running.core;
  await eventually(async () => Boolean(await state.device("upgraded", signal)));
  permissions = new MediaPermissions(store);
  for (const name of NAMES) {
    await postMotion(name);
    for (const receiver of [AGENT, SERVICE])
      await permissions.save(
        HOME,
        name,
        receiver,
        { enabled: true, sound: true, approved: true },
        signal,
      );
  }
  await eventually(async () => {
    const row = await store.get(
      {
        sql: "SELECT COUNT(*) AS n FROM event WHERE kind='motion'",
        params: {},
      },
      signal,
    );
    return row?.n === NAMES.length;
  });
  const endpoint = new URL("/mcp", core.url);
  const clients: Record<
    string,
    Awaited<ReturnType<typeof connectOverHttp>>
  > = {};
  tokens = {};
  for (const id of [AGENT, SERVICE]) {
    const accessToken = await linkAgent(endpoint, redirect(id), "read media");
    tokens[id] = accessToken;
    const client = await connectOverHttp(endpoint, { accessToken });
    clients[id] = client;
    cleanups.push(() => client.close());
  }
  share = async (camera, requester, receiver) => {
    const answer = await clients[requester]?.client.callTool({
      name: "share_event_media",
      arguments: {
        location_id: HOME,
        device_id: camera,
        event_id: eventOf(camera),
        receiver_id: receiver,
        kind: "photo",
      },
    });
    const image = answer?.content.find((block) => block.type === "image");
    const reply = shareEventMediaTool.reply.safeParse(
      answer?.structuredContent,
    );
    const { error } = (answer?.structuredContent ?? {}) as {
      error?: { code: string };
    };
    return {
      ...(error && { code: error.code }),
      ...(reply.success &&
        reply.data.data.status === "ready" && { uri: reply.data.data.uri }),
      ...(image && { inline: Buffer.from(image.data, "base64") }),
    };
  };
  expect(await mark(true)).toBe(true);
}, 60_000);
afterAll(async () => {
  for (const stop of cleanups.splice(0).reverse()) await stop();
});

describe("a photo that Ring draws at the requested size", () => {
  it.each([
    ["square", [1080, 1080], [1080, 1080]],
    ["wide", [1280, 720], [1920, 1080]],
    ["classic", [1280, 960], [1440, 1080]],
    ["unstated", [1280, 720], [1280, 720]],
    ["layered", [1080, 1080], [1080, 1080]],
  ] as const)(
    "of a %s camera keeps a circle round, and only the service's exceeds 1280",
    async (camera, agentSize, serviceSize) => {
      const own = await share(camera, AGENT, AGENT);
      const linked = await download(own.uri, AGENT);
      expect(linked.status).toBe(200);
      expect(own.inline).toEqual(linked.bytes);
      const agent = measure(linked.bytes);
      expect(agent.size).toEqual(agentSize);
      expect(agent.roundness).toBeCloseTo(1, 1);

      const shared = await share(camera, AGENT, SERVICE);
      expect(shared.inline).toBeUndefined();
      const service = measure((await download(shared.uri, SERVICE)).bytes);
      expect(service.size).toEqual(serviceSize);
      expect(service.roundness).toBeCloseTo(1, 1);

      // Both are cached, each on its own.
      const requests = askedFor(camera).length;
      const again = await share(camera, AGENT, AGENT);
      expect(again.inline).toEqual(linked.bytes);
      expect(askedFor(camera)).toHaveLength(requests);
    },
  );

  it("shows the service fine lines that the agent's size loses", async () => {
    const agent = await share("wide", AGENT, AGENT);
    const service = await share("wide", AGENT, SERVICE);
    const [small, large] = [
      measure((await download(agent.uri, AGENT)).bytes),
      measure((await download(service.uri, SERVICE)).bytes),
    ];
    expect(large.detail).toBeGreaterThan(2 * small.detail);
  });

  it("reaches a service that shares with itself by link only, however small it is", async () => {
    const shared = await share("square", SERVICE, SERVICE);
    expect(shared.inline).toBeUndefined();
    expect((await download(shared.uri, SERVICE)).status).toBe(200);
  });

  it("is asked once more, smaller and in the same shape, after Ring refuses the size", async () => {
    const own = await share("picky", AGENT, AGENT);
    expect(askedFor("picky")).toEqual([
      [1080, 1080],
      [720, 720],
    ]);
    const photo = measure((await download(own.uri, AGENT)).bytes);
    expect(photo.size).toEqual([720, 720]);
    expect(photo.roundness).toBeCloseTo(1, 1);
  });
});

describe("a photo larger than the bridge asked for", () => {
  it("never reaches an agent, fresh or from the cache", async () => {
    for (let attempt = 0; attempt < 2; attempt += 1)
      expect(await share("stubborn", AGENT, AGENT)).toEqual({
        code: "ACTION_DISABLED",
      });
    expect(askedFor("stubborn")).toEqual([[1280, 720]]);
  });

  it("reaches the service by link only, and an agent cannot open that link", async () => {
    const shared = await share("stubborn", SERVICE, SERVICE);
    expect(shared.inline).toBeUndefined();
    const received = await download(shared.uri, SERVICE);
    expect(received.status).toBe(200);
    expect(Math.max(...measure(received.bytes).size)).toBeGreaterThan(
      MAX_AGENT_PX,
    );
    const other = await download(shared.uri, AGENT);
    expect(other.status).toBe(403);
    expect(other.bytes).toHaveLength(0);
  });

  it.each(["huge", "tall"] as const)(
    "never reaches the service beyond 1920 by 1080, fresh or from the cache: %s",
    async (camera) => {
      for (let attempt = 0; attempt < 2; attempt += 1)
        expect(await share(camera, SERVICE, SERVICE)).toEqual({
          code: "ACTION_DISABLED",
        });
    },
  );

  it("is not served through a link that the service already has", async () => {
    const { uri } = await share("wide", SERVICE, SERVICE);
    const { bytes } = await download(uri, SERVICE);
    const names = await readdir(mediaFolder, { recursive: true });
    const paths = names.map((name) => join(mediaFolder, name));
    const contents = await Promise.all(
      paths.map((path) => readFile(path).catch(() => undefined)),
    );
    // Another camera of this shape has the same picture, so replace every copy of it.
    const copies = paths.filter((_, n) => contents[n]?.equals(bytes));
    const replace = (photo: Uint8Array) =>
      Promise.all(copies.map((path) => writeFile(path, photo)));
    // As a core without this limit would have stored it.
    await replace(draw([3840, 2160], [3840, 2160]));
    try {
      expect((await download(uri, SERVICE)).status).toBe(403);
    } finally {
      await replace(bytes);
    }
    expect((await download(uri, SERVICE)).status).toBe(200);
  });

  it("stops reaching the service when the owner removes its mark, although its grant is valid", async () => {
    const { uri } = await share("wide", AGENT, SERVICE);
    try {
      expect(await mark(false)).toBe(true);
      expect((await download(uri, SERVICE)).status).toBe(403);
      const smaller = await share("wide", SERVICE, SERVICE);
      expect(
        measure((await download(smaller.uri, SERVICE)).bytes).size,
      ).toEqual([1280, 720]);
    } finally {
      await mark(true);
    }
    expect((await download(uri, SERVICE)).status).toBe(200);
  });
});

it("ends the service's access to a camera with its approval, and an older grant stays invalid after a new one", async () => {
  const approve = (approved: boolean) =>
    permissions.save(
      HOME,
      "classic",
      SERVICE,
      { enabled: true, sound: true, approved },
      signal,
    );
  const { uri } = await share("classic", AGENT, SERVICE);
  expect((await download(uri, SERVICE)).status).toBe(200);
  await approve(false);
  expect((await download(uri, SERVICE)).status).toBe(403);
  expect(await share("classic", AGENT, SERVICE)).toEqual({
    code: "ACTION_DISABLED",
  });
  // The approval was for that camera only.
  const other = await share("wide", AGENT, SERVICE);
  expect((await download(other.uri, SERVICE)).status).toBe(200);
  await approve(true);
  expect((await download(uri, SERVICE)).status).toBe(403);
});

it("gives the service the agents' photo while the home is older, and the larger one after its upgrade", async () => {
  const session = core.running.core.links.pairedSession;
  if (!session) throw new Error("Expected the home's session.");
  expect(session.serviceStillCapable).toBe(true);
  const older = vi
    .spyOn(session, "serviceStillCapable", "get")
    .mockReturnValue(false);
  try {
    const before = await share("upgraded", AGENT, SERVICE);
    expect(measure((await download(before.uri, SERVICE)).bytes).size).toEqual([
      1280, 720,
    ]);
  } finally {
    older.mockRestore();
  }
  const after = await share("upgraded", AGENT, SERVICE);
  expect(measure((await download(after.uri, SERVICE)).bytes).size).toEqual([
    1920, 1080,
  ]);
  // It is stored now, so it no longer depends on the home.
  const away = vi
    .spyOn(session, "serviceStillCapable", "get")
    .mockReturnValue(false);
  try {
    const stored = await share("upgraded", AGENT, SERVICE);
    const { bytes } = await download(stored.uri, SERVICE);
    expect(measure(bytes).size).toEqual([1920, 1080]);
  } finally {
    away.mockRestore();
  }
});
