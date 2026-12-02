import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { ringFailure } from "./ring-failure.ts";
import { expect, it } from "vitest";
import type { RingClientCamera } from "./ring-client.ts";
import { DirectCapture, clipFrames, inScratch } from "./direct-capture.ts";
const now = 1700000000000;
const signal = new AbortController().signal;
const base = { householdId: "house", cameraId: "cam", batteryCap: 1 };
const run = promisify(execFile);
it("uses a timestamped snapshot, honors age, and holds the hourly slot across concurrent clients", async () => {
  const source = await readFile(
    new URL("../../../core/managers/media/delivery-test.jpg", import.meta.url),
  );
  let denyFresh = false;
  let blockedBeforeCapture = false;
  let calls = 0,
    time = now;
  const camera: RingClientCamera = {
    id: 1,
    name: "test",
    isDoorbot: false,
    hasBattery: true,
    batteryLevel: 90,
    hasLowBattery: false,
    isOffline: false,
    updateData: () => undefined,
    getEvents: () => Promise.resolve({ events: [] }),
    onNewNotification: { subscribe: () => ({ unsubscribe: () => undefined }) },
    getNextSnapshot: () => {
      calls++;
      if (denyFresh)
        return Promise.reject(ringFailure({ response: { status: 403 } }));
      return Promise.resolve(
        Object.assign(Buffer.from(source), { timeMillis: time }),
      );
    },
  };
  const capture = new DirectCapture(
    {
      directCamera: () => Promise.resolve(camera),
      directCall: (_signal, fn) =>
        blockedBeforeCapture
          ? Promise.reject(ringFailure({ response: { status: 503 } }))
          : fn(),
    },
    "ffmpeg",
    () => time,
  );
  const request = { ...base, operation: "frame" as const, fresh: true };
  const [first, second] = await Promise.all([
    capture.capture(request, signal),
    capture.capture(request, signal),
  ]);
  expect(first).toMatchObject({
    status: "media",
    source: "forced",
    capturedAt: now,
  });
  expect(second).toMatchObject({
    status: "unavailable",
    code: "BATTERY_GUARD",
  });
  time += 60_000;
  expect(
    await capture.capture({ ...request, fresh: false, maxAge: 60 }, signal),
  ).toMatchObject({ status: "media", source: "cached" });
  expect(
    await capture.capture({ ...request, fresh: false, maxAge: 59 }, signal),
  ).toMatchObject({ code: "BATTERY_GUARD", cachedAt: now });
  expect(calls).toBe(1);
  time += 3600000;
  blockedBeforeCapture = true;
  expect(await capture.capture(request, signal)).toEqual({
    status: "unavailable",
    code: "RING_UNAVAILABLE",
    captureStarted: false,
  });
  blockedBeforeCapture = false;
  denyFresh = true;
  const refused = await capture.capture(request, signal);
  expect(refused).toEqual({
    status: "unavailable",
    code: "SNAPSHOT_BLOCKED",
    captureStarted: false,
  });
  denyFresh = false;
  // The refusal returned no cached bytes and released the sole camera slot.
  expect(await capture.capture(request, signal)).toMatchObject({
    source: "forced",
  });
}, 20000);

it("returns a failed ring session reservation and charges a failure after the session opens", async () => {
  let canOpen = false;
  let attempts = 0;
  const camera: RingClientCamera = {
    id: 1,
    name: "Test",
    isDoorbot: false,
    hasBattery: true,
    batteryLevel: 80,
    hasLowBattery: false,
    isOffline: false,
    updateData: () => undefined,
    getEvents: () => Promise.resolve({ events: [] }),
    onNewNotification: { subscribe: () => ({ unsubscribe: () => undefined }) },
    startLiveCall: () => {
      attempts++;
      if (!canOpen)
        return Promise.reject(ringFailure({ response: { status: 503 } }));
      return Promise.resolve({
        onCallEnded: { subscribe: () => ({ unsubscribe: () => undefined }) },
        startTranscoding: () =>
          Promise.reject(ringFailure({ response: { status: 403 } })),
        stop: () => undefined,
      });
    },
  };
  const capture = new DirectCapture(
    {
      directCamera: () => Promise.resolve(camera),
      directCall: (_signal, work) => work(),
    },
    "ffmpeg",
    () => now,
  );
  const request = {
    ...base,
    operation: "clip" as const,
    seconds: 1,
    sound: false,
  };
  try {
    expect(await capture.capture(request, signal)).toMatchObject({
      code: "RING_UNAVAILABLE",
      captureStarted: false,
    });
    canOpen = true;
    expect(await capture.capture(request, signal)).toMatchObject({
      code: "RING_REJECTED",
      captureStarted: true,
    });
    expect(await capture.capture(request, signal)).toMatchObject({
      code: "BATTERY_GUARD",
    });
    expect(attempts).toBe(2);
  } finally {
    capture.close();
  }
});

it("samples five finite frames and detects recorded sound using the system FFmpeg", async () => {
  await inScratch(async (folder) => {
    const path = join(folder, "clip.mp4");
    await run("ffmpeg", [
      "-nostdin",
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=c=blue:s=96x64:r=10",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=400",
      "-t",
      "2",
      "-c:v",
      "mpeg4",
      "-c:a",
      "aac",
      path,
    ]);
    const result = await clipFrames("ffmpeg", folder, path, 5, signal);
    expect(result.frames).toHaveLength(5);
    expect(result.hasSound).toBe(true);
    expect(result.frames.map((f) => f.offset_ms)).toEqual([
      0, 400, 800, 1200, 1600,
    ]);
    for (const frame of result.frames)
      expect(Buffer.from(frame.jpeg, "base64").subarray(0, 2)).toEqual(
        Buffer.from([255, 216]),
      );
  });
}, 20000);

it("takes a burst in one Ring session, stops on abort and keeps the battery cap across restart", async () => {
  await inScratch(async (dir) => {
    let opened = 0,
      stopped = 0;
    let output = "";
    let ended: (() => void) | undefined;
    const index = join(dir, "usage.sqlite");
    const camera: RingClientCamera = {
      id: 1,
      name: "Porch",
      isDoorbot: true,
      hasBattery: true,
      batteryLevel: 60,
      hasLowBattery: false,
      isOffline: false,
      updateData: () => undefined,
      getEvents: () => Promise.resolve({ events: [] }),
      onNewNotification: {
        subscribe: () => ({ unsubscribe: () => undefined }),
      },
      startLiveCall: () => {
        opened++;
        return Promise.resolve({
          stop: () => {
            stopped++;
            ended?.();
          },
          onCallEnded: {
            subscribe: (next) => {
              ended = next;
              return {
                unsubscribe: () => {
                  ended = undefined;
                },
              };
            },
          },
          startTranscoding: async (options) => {
            expect(options.audio).toEqual(["-an"]);
            output = String(options.output.at(-1));
            await run("ffmpeg", [
              "-nostdin",
              "-v",
              "error",
              "-f",
              "lavfi",
              "-i",
              "color=c=blue:s=32x32:r=10",
              "-t",
              "5",
              "-c:v",
              "mpeg4",
              output,
            ]);
            ended?.();
          },
        });
      },
    };
    const port: ConstructorParameters<typeof DirectCapture>[0] = {
      directCamera: () => Promise.resolve(camera),
      directCall: (_signal, fn) => fn(),
    };
    const req = { ...base, operation: "burst", count: 5 } as const;
    const capture = new DirectCapture(port, "ffmpeg", () => now, index);
    try {
      const result = await capture.capture(req, signal);
      if (result.status !== "media") throw new Error("Expected a burst");
      expect(result.frames).toHaveLength(5);
      expect(opened).toBe(1);
      expect(stopped).toBe(1);
      await expect(stat(output)).rejects.toMatchObject({ code: "ENOENT" });
    } finally {
      capture.close();
    }
    const restart = new DirectCapture(port, "ffmpeg", () => now, index);
    try {
      expect(await restart.capture(req, signal)).toMatchObject({
        code: "BATTERY_GUARD",
      });
      expect(opened).toBe(1);
      const abort = new AbortController();
      const started = Promise.withResolvers<undefined>();
      const original = camera.startLiveCall?.bind(camera);
      if (!original) throw new Error("Missing camera");
      const blocked = {
        ...camera,
        startLiveCall: async () => {
          const session = await original();
          return {
            ...session,
            startTranscoding: () => {
              started.resolve(undefined);
              return new Promise<void>(() => undefined);
            },
          };
        },
      };
      const cancellable = new DirectCapture(
        { ...port, directCamera: () => Promise.resolve(blocked) },
        "ffmpeg",
        () => now,
      );
      try {
        const waiting = cancellable.capture(req, abort.signal);
        await started.promise;
        abort.abort();
        await expect(waiting).rejects.toThrow();
        expect(stopped).toBeGreaterThan(1);
      } finally {
        cancellable.close();
      }
    } finally {
      restart.close();
    }
  });
}, 20000);
