import { expect, it } from "vitest";
import { HomeMedia } from "../../src/connector/clients/core-link/home-media.ts";
import { MediaTransfer } from "../../src/core/clients/connector-link/media-transfer.ts";
import {
  directResult,
  type DirectResult,
} from "../../src/core/clients/connector-link/messages/index.ts";
import { createLinkPair } from "../../src/utilities/link-transport/index.ts";
import { Logger } from "../../src/utilities/logging/index.ts";

const transferLimit = 32 * 1024 * 1024;
type Media = Extract<DirectResult, { status: "media" }>;

function clipAtLimit(source: Media["source"]): Media {
  const frames = Array.from({ length: 8 }, () => ({
    jpeg: "A".repeat(1_400_000),
    offset_ms: 0,
  }));
  const clip = {
    status: "media" as const,
    source,
    capturedAt: 1,
    duration: 1,
    hasSound: false,
    frames,
    clip: "",
  };
  // Keep the base64 length divisible by four. Use valid offset digits for the last 0 to 3 bytes.
  const available = transferLimit - Buffer.byteLength(JSON.stringify(clip));
  const first = frames[0];
  if (!first) throw new Error("Missing key frame");
  first.offset_ms = 10 ** (available % 4);
  clip.clip = "A".repeat(available - (available % 4));
  return clip;
}

async function transfer(reply: Media) {
  const pair = createLinkPair(
    new Logger({ sink: () => undefined, now: () => 0, minLevel: "debug" }),
  );
  const home = new HomeMedia(pair.dialer, undefined, () =>
    Promise.resolve(reply),
  );
  const core = new MediaTransfer(pair.acceptor);
  pair.dialer.onFrame((frame) => home.receive(frame));
  pair.acceptor.onFrame((frame) => core.receive(frame));
  const signal = new AbortController().signal;
  try {
    await pair.dialer.send({ type: "direct_capable", body: {} });
    const result = await core.request(
      {
        read: {
          operation: "clip",
          householdId: "house",
          cameraId: "camera",
          seconds: 1,
          batteryCap: 7,
          sound: false,
        },
      },
      signal,
    );
    if (result.status !== "available") throw new Error("Missing direct reply");
    const content = await result.load(signal);
    const chunks = [];
    for await (const chunk of content.body) chunks.push(chunk);
    return Buffer.concat(chunks);
  } finally {
    home.close();
    pair.drop();
  }
}

it.each(["live", "event"] as const)(
  "accepts a %s clip and eight key frames at exactly 32 MiB on both ends",
  async (source) => {
    const clip = clipAtLimit(source);
    const bytes = Buffer.from(JSON.stringify(clip));
    expect(bytes.length).toBe(transferLimit);
    expect(directResult.safeParse(clip).success).toBe(true);
    expect((await transfer(clip)).equals(bytes)).toBe(true);
  },
  30_000,
);

it("rejects a direct clip one wire byte above the limit in the core schema", () => {
  const clip = { ...clipAtLimit("live"), capturedAt: 10 };
  expect(Buffer.byteLength(JSON.stringify(clip))).toBe(transferLimit + 1);
  expect(directResult.safeParse(clip).success).toBe(false);
});

it.each(["live", "event"] as const)(
  "returns a small size refusal for an oversized %s clip",
  async (source) => {
    const clip = { ...clipAtLimit(source), capturedAt: 10 };
    const refusal = await transfer(clip);
    expect(refusal.length).toBeLessThan(256);
    expect(JSON.parse(refusal.toString())).toEqual({
      status: "unavailable",
      code: "MEDIA_TOO_LARGE",
      captureStarted: source === "live",
    });
  },
  30_000,
);
