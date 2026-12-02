import { RingAdapterError } from "./ring-adapter-error.ts";
import { DatabaseSync } from "node:sqlite";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname, basename } from "node:path";
import { z } from "zod";
import type { RingApiAdapter } from "./ring-api-adapter.ts";
import type { RingClientCamera } from "./ring-client.ts";
import type { DirectRead } from "../../clients/core-link/messages/index.ts";
import type { DirectResult } from "../../../core/clients/connector-link/messages/index.ts";
const execute = promisify(execFile);
const SCALE =
  "scale=w='min(iw,1280)':h='min(ih,1280)':force_original_aspect_ratio=decrease";
const MAX_CLIP = 23 * 1024 * 1024;
const MAX_JPEG = 1024 * 1024;
const HOUR = 3600000;
type MediaResult = Extract<DirectResult, { status: "media" }>;
type Request = Extract<DirectRead, { operation: "frame" | "burst" | "clip" }>;

async function bounded(path: string, max: number, signal: AbortSignal) {
  const size = (await stat(path)).size;
  if (!size || size > max) throw new Error("Capture exceeds item limit.");
  return readFile(path, { signal });
}
/** Reads a finite source file in a private scratch directory. Only local file inputs are permitted. */
export async function clipFrames(
  ffmpeg: string,
  folder: string,
  input: string,
  count: number,
  signal: AbortSignal,
) {
  const probe = join(
    dirname(ffmpeg),
    basename(ffmpeg).replace(/ffmpeg/i, "ffprobe"),
  );
  const info = await execute(
    probe,
    [
      "-v",
      "error",
      "-protocol_whitelist",
      "file",
      "-f",
      "mov",
      "-show_entries",
      "format=duration:stream=codec_type",
      "-of",
      "json",
      input,
    ],
    { signal, timeout: 8000, maxBuffer: 32768, windowsHide: true },
  );
  const parsed = z
    .object({
      format: z.object({ duration: z.coerce.number().positive().max(65) }),
      streams: z.array(z.object({ codec_type: z.string() })),
    })
    .parse(JSON.parse(info.stdout) as unknown);
  const duration = parsed.format.duration;
  await execute(
    ffmpeg,
    [
      "-nostdin",
      "-loglevel",
      "error",
      "-protocol_whitelist",
      "file",
      "-f",
      "mov",
      "-i",
      input,
      "-an",
      "-vf",
      `fps=${String(count / duration)}:round=up,${SCALE}`,
      "-frames:v",
      String(count),
      "-q:v",
      "4",
      join(folder, "frame-%02d.jpg"),
    ],
    { signal, timeout: 12000, windowsHide: true },
  );
  const frames = await Promise.all(
    Array.from({ length: count }, async (_, n) => ({
      jpeg: (
        await bounded(
          join(folder, "frame-" + String(n + 1).padStart(2, "0") + ".jpg"),
          MAX_JPEG,
          signal,
        )
      ).toString("base64"),
      offset_ms: Math.floor((n * duration * 1000) / count),
    })),
  );
  return {
    duration,
    hasSound: parsed.streams.some((s) => s.codec_type === "audio"),
    frames,
  };
}
export async function inScratch<T>(work: (folder: string) => Promise<T>) {
  const folder = await mkdtemp(join(tmpdir(), "ring-capture-"));
  try {
    return await work(folder);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
/** One call and one ffmpeg encoder per finite capture. Cancellation also stops a late-starting call. */
async function record(
  camera: RingClientCamera,
  start: <T>(fn: () => Promise<T>) => Promise<T>,
  onOpenRejected: () => void,
  out: string,
  seconds: number,
  sound: boolean,
  signal: AbortSignal,
) {
  const open = camera.startLiveCall?.bind(camera);
  if (!open) throw new Error("Camera cannot stream.");
  let waiting = true;
  const call = await start(async () => {
    let session: Awaited<ReturnType<typeof open>>;
    try {
      session = await open();
    } catch (error) {
      onOpenRejected();
      throw error;
    }
    if (!waiting || signal.aborted) {
      session.stop();
      throw new Error("Capture was cancelled before Ring answered.");
    }
    return session;
  }).finally(() => {
    waiting = false;
  });
  const ended = Promise.withResolvers<undefined>();
  const subscription = call.onCallEnded.subscribe(() => {
    ended.resolve(undefined);
  });
  const abort = () => {
    call.stop();
    ended.resolve(undefined);
  };
  signal.addEventListener("abort", abort, { once: true });
  try {
    signal.throwIfAborted();
    await Promise.race([
      ended.promise,
      call.startTranscoding({
        audio: sound ? ["-acodec", "aac"] : ["-an"],
        output: [
          "-t",
          String(seconds),
          "-fs",
          String(MAX_CLIP),
          "-movflags",
          "+faststart",
          out,
        ],
      }),
    ]);
    await ended.promise;
    signal.throwIfAborted();
  } finally {
    signal.removeEventListener("abort", abort);
    subscription.unsubscribe();
    call.stop();
  }
}

export class DirectCapture {
  readonly #cache = new Map<string, { time: number; jpeg: string }>();
  readonly #usage: DatabaseSync;
  readonly #ring: Pick<RingApiAdapter, "directCamera" | "directCall">;
  readonly #ffmpeg: string;
  readonly #now: () => number;
  constructor(
    ring: Pick<RingApiAdapter, "directCamera" | "directCall">,
    ffmpeg: string,
    now: () => number,
    ledger = ":memory:",
  ) {
    this.#usage = new DatabaseSync(ledger);
    this.#usage.exec(
      "CREATE TABLE IF NOT EXISTS battery_capture(camera TEXT NOT NULL,at INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS battery_capture_camera ON battery_capture(camera,at)",
    );
    this.#ring = ring;
    this.#ffmpeg = ffmpeg;
    this.#now = now;
  }
  close() {
    this.#usage.close();
  }
  #reserve(camera: string, now: number, cap: number) {
    this.#usage.exec("BEGIN IMMEDIATE");
    try {
      this.#usage
        .prepare("DELETE FROM battery_capture WHERE at<=?")
        .run(now - HOUR);
      const count = this.#usage
        .prepare("SELECT COUNT(*) AS n FROM battery_capture WHERE camera=?")
        .get(camera);
      const reservation =
        Number(count?.n) < cap
          ? this.#usage
              .prepare("INSERT INTO battery_capture(camera,at) VALUES(?,?)")
              .run(camera, now).lastInsertRowid
          : undefined;
      this.#usage.exec("COMMIT");
      return reservation;
    } catch (error) {
      this.#usage.exec("ROLLBACK");
      throw error;
    }
  }
  async capture(req: Request, signal: AbortSignal): Promise<DirectResult> {
    let camera: RingClientCamera | undefined;
    try {
      camera = await this.#ring.directCamera(
        req.householdId,
        req.cameraId,
        signal,
      );
    } catch (error) {
      signal.throwIfAborted();
      if (!(error instanceof RingAdapterError)) throw error;
      return {
        status: "unavailable",
        code: error.httpStatus === 403 ? "RING_REJECTED" : "RING_UNAVAILABLE",
        captureStarted: false,
      };
    }
    if (!camera) return { status: "unavailable", code: "NOT_FOUND" };
    const key = JSON.stringify([req.householdId, req.cameraId]);
    const now = this.#now();
    const cached = this.#cache.get(key);
    if (
      req.operation === "frame" &&
      !req.fresh &&
      cached &&
      (req.maxAge === undefined || now - cached.time <= req.maxAge * 1000)
    ) {
      return {
        status: "media",
        capturedAt: cached.time,
        source: "cached",
        frames: [{ jpeg: cached.jpeg, offset_ms: 0 }],
      };
    }
    if (req.operation === "frame" && req.cacheOnly)
      return {
        status: "unavailable",
        code: "RATE_LIMITED",
        ...(cached && { cachedAt: cached.time }),
      };
    if (
      req.operation === "frame" &&
      (camera.snapshotsAreBlocked || !camera.getNextSnapshot)
    )
      return {
        status: "unavailable",
        code: "SNAPSHOT_BLOCKED",
        captureStarted: false,
      };
    if (req.operation !== "frame" && !camera.startLiveCall)
      return {
        status: "unavailable",
        code: "RING_UNAVAILABLE",
        captureStarted: false,
      };
    const reservation = camera.hasBattery
      ? this.#reserve(key, now, req.batteryCap)
      : undefined;
    if (camera.hasBattery && reservation === undefined)
      return {
        status: "unavailable",
        code: "BATTERY_GUARD",
        ...(cached && { cachedAt: cached.time }),
      };
    const capture = { started: false };
    const start = <T>(fn: () => Promise<T>) =>
      this.#ring.directCall(signal, () => {
        signal.throwIfAborted();
        capture.started = true;
        return fn();
      });
    try {
      return await inScratch<DirectResult>(async (folder) => {
        if (req.operation === "frame") {
          const fetch = camera.getNextSnapshot?.bind(camera);
          if (!fetch)
            return { status: "unavailable", code: "SNAPSHOT_BLOCKED" };
          const bytes = await start(() =>
            fetch({ force: true, afterMs: now - 1, maxWaitMs: 8000 }),
          );
          const at = bytes.timeMillis;
          if (
            !Number.isSafeInteger(at) ||
            at < now ||
            at > this.#now() + 1000 ||
            !bytes.length ||
            bytes.length > 8 * MAX_JPEG
          )
            return { status: "unavailable", code: "SNAPSHOT_BLOCKED" };
          const path = join(folder, "source.jpg"),
            out = join(folder, "frame.jpg");
          await writeFile(path, bytes, { mode: 0o600, signal });
          await execute(
            this.#ffmpeg,
            [
              "-nostdin",
              "-v",
              "error",
              "-protocol_whitelist",
              "file",
              "-f",
              "mjpeg",
              "-i",
              path,
              "-vf",
              SCALE,
              "-frames:v",
              "1",
              out,
            ],
            { signal, timeout: 8000, windowsHide: true },
          );
          const jpeg = (await bounded(out, MAX_JPEG, signal)).toString(
            "base64",
          );
          this.#remember(key, at, jpeg);
          return {
            status: "media",
            capturedAt: at,
            source: "forced",
            frames: [{ jpeg, offset_ms: 0 }],
          };
        }
        const out = join(folder, "clip.mp4");
        const seconds = req.operation === "clip" ? req.seconds : req.count;
        await record(
          camera,
          start,
          () => {
            capture.started = false;
          },
          out,
          seconds,
          req.operation === "clip" && req.sound,
          signal,
        );
        const detail = await clipFrames(
          this.#ffmpeg,
          folder,
          out,
          req.operation === "clip" ? 3 : req.count,
          signal,
        );
        if (
          detail.duration < seconds - 0.75 ||
          detail.duration > seconds + 1 ||
          (detail.hasSound && (req.operation !== "clip" || !req.sound))
        )
          throw new Error("Incomplete or unexpected capture.");
        const at = this.#now() - Math.round(detail.duration * 1000);
        const last = detail.frames.at(-1);
        if (last) this.#remember(key, at + last.offset_ms, last.jpeg);
        const result: MediaResult = {
          status: "media",
          capturedAt: at,
          source: "live",
          ...detail,
        };
        if (req.operation === "clip")
          result.clip = (await bounded(out, MAX_CLIP, signal)).toString(
            "base64",
          );
        return result;
      });
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof RingAdapterError && error.httpStatus === 403) {
        if (req.operation === "frame") capture.started = false;
        return {
          status: "unavailable",
          code:
            req.operation === "frame" ? "SNAPSHOT_BLOCKED" : "RING_REJECTED",
          captureStarted: capture.started,
        };
      }
      return {
        status: "unavailable",
        code: "RING_UNAVAILABLE",
        captureStarted: capture.started,
      };
    } finally {
      if (!capture.started && reservation !== undefined)
        this.#usage
          .prepare(
            "DELETE FROM battery_capture WHERE rowid=? AND camera=? AND at=?",
          )
          .run(reservation, key, now);
    }
  }
  #remember(key: string, time: number, jpeg: string) {
    this.#cache.delete(key);
    if (this.#cache.size >= 16) {
      const first = this.#cache.keys().next().value;
      if (first) this.#cache.delete(first);
    }
    this.#cache.set(key, { time, jpeg });
  }
}
