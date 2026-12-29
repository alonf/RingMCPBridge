// Ring's signed callbacks for a paired doorbell, from the public address to the agent, while the
// home also reads Ring's official history (iteration 005, R02; K2, K8, K9, K15).
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { driveFor, driveUntil } from "../support/index.ts";
import { PAIRED, startPairedBridge } from "./paired-bridge.ts";
import type { PairedBridge, Reader } from "./paired-bridge.ts";

const START = Date.UTC(2026, 11, 7, 9, 0, 0);
const MINUTE_MS = 60_000;
const NEVER_LISTED = 24 * 60 * MINUTE_MS;
const SCENARIO_TIMEOUT_MS = 60_000;

/** Longer than a callback may take, and shorter than a request's own limit. */
const SLOW_READ_MS = 6_000;

/** One second of video without sound. */
async function silentClip(): Promise<Uint8Array<ArrayBuffer>> {
  const folder = await mkdtemp(join(tmpdir(), "paired-clip-"));
  const path = join(folder, "clip.mp4");
  const input = "-v error -f lavfi -i testsrc2=s=96x64:r=10 -t 1 -c:v libx264";
  try {
    await promisify(execFile)("ffmpeg", [...input.split(" "), "-an", path]);
    return Uint8Array.from(await readFile(path));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

let bridge: PairedBridge;
let agent: Reader;
beforeEach(async () => {
  bridge = await startPairedBridge(START);
  agent = bridge.reader("agent");
  await agent.read();
});
afterEach(() => bridge.stop());

const wait = (ms: number) => driveFor(bridge.clock, ms, undefined, 1_000);
const presses = () =>
  bridge.stored.filter(({ event }) => event.kind === "doorbell.ding");

describe("a signed callback", () => {
  it(
    "that comes just after a history scan is one live press, with no late copy (K2)",
    async () => {
      await wait(2 * MINUTE_MS + 10_000);
      const press = bridge.cloud.press(PAIRED);
      const before = bridge.cloud.reads.official;
      await driveUntil(
        bridge.clock,
        () => bridge.cloud.reads.official > before + 1,
      );
      expect(bridge.clock.now()).toBeGreaterThan(press.listedAt);
      expect(bridge.clock.now() - press.pressedAt).toBeLessThan(2 * MINUTE_MS);
      expect(presses()).toEqual([]);
      expect(await bridge.post(bridge.cloud.callback(press))).toBe(200);
      await wait(9 * MINUTE_MS);
      expect(presses()).toMatchObject([
        { event: { late: false, occurred_at: press.pressedAt } },
      ]);
      expect(await agent.read()).toHaveLength(1);
    },
    SCENARIO_TIMEOUT_MS,
  );

  it(
    "that Ring retries 9 minutes later, and that history does not show, is late and in one summary (K9)",
    async () => {
      const press = bridge.cloud.press(PAIRED, { listedAfterMs: NEVER_LISTED });
      await wait(9 * MINUTE_MS);
      expect(await bridge.post(bridge.cloud.callback(press))).toBe(200);
      await wait(2 * MINUTE_MS);
      expect(presses()).toMatchObject([{ event: { late: true } }]);
      expect(await agent.read()).toMatchObject([
        {
          kind: "doorbell.ding",
          late: true,
          occurred_at: new Date(press.pressedAt).toISOString(),
        },
        { kind: "bridge.events_recovered", recovered: { count: 1 } },
      ]);
    },
    SCENARIO_TIMEOUT_MS,
  );

  it("is kept when its time is 2 seconds ahead of the home's clock, and refused with a 503 at 2 minutes (K8)", async () => {
    const press = bridge.cloud.press(PAIRED);
    const at = (ms: number) =>
      bridge.cloud.callback({ ...press, pressedAt: press.pressedAt + ms });
    expect(await bridge.post(at(2 * MINUTE_MS))).toBe(503);
    expect(bridge.homeLines.join("\n")).toContain("ahead_of_clock");
    expect(await bridge.post(at(2_000))).toBe(200);
    await driveUntil(bridge.clock, () => presses().length === 1);
    expect(presses()).toMatchObject([{ event: { late: false } }]);
  });

  it(
    "leaves the clip of a press that history showed first, before it and after it (K6)",
    async () => {
      bridge.cloud.clip = await silentClip();
      const press = bridge.cloud.press(PAIRED);
      await wait(9 * MINUTE_MS);
      const [recovered] = presses();
      expect(recovered).toMatchObject({ event: { late: true } });
      const eventId = recovered?.event.event_id ?? "";
      const available = {
        status: "available",
        capturedAt: press.startedAt,
      };
      expect(await bridge.clip(eventId)).toMatchObject(available);
      expect(await bridge.post(bridge.cloud.callback(press))).toBe(200);
      await wait(MINUTE_MS);
      expect(await bridge.clip(eventId)).toMatchObject(available);
      expect(presses()).toHaveLength(1);
    },
    SCENARIO_TIMEOUT_MS,
  );

  it("comes live beside another one while a slow history read runs (K15)", async () => {
    bridge.cloud.answersAfterMs.history = SLOW_READ_MS;
    const reads = bridge.cloud.reads.official;
    await driveUntil(bridge.clock, () => bridge.cloud.reads.official > reads);
    // The other kind is being read now.
    const from = bridge.clock.now();
    const two = [bridge.cloud.press(PAIRED), bridge.cloud.press(PAIRED)];
    const statuses = await Promise.all(
      two.map((press) => bridge.post(bridge.cloud.callback(press))),
    );
    expect(statuses).toEqual([200, 200]);
    expect(bridge.clock.now() - from).toBeLessThan(4_000);
    await driveUntil(bridge.clock, () => presses().length === 2);
    for (const { event } of presses()) expect(event.late).toBe(false);
  });

  it("gets a 503 within 5 seconds when Ring does not answer the check, and is kept on Ring's retry (K15)", async () => {
    const press = bridge.cloud.press(PAIRED);
    const callback = bridge.cloud.callback(press);
    bridge.cloud.answersAfterMs.household = 20_000;
    expect(await bridge.post(callback)).toBe(503);
    expect(bridge.clock.now() - press.pressedAt).toBeLessThan(5_000);
    bridge.cloud.answersAfterMs.household = 0;
    expect(await bridge.post(callback)).toBe(200);
    await driveUntil(bridge.clock, () => presses().length > 0);
    expect(presses()).toHaveLength(1);
  });
});
