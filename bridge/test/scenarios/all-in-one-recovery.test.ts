// V03 in all-in-one form (iteration 005; FR-013, FR-042): this mode has no paired cameras. A press
// on an unpaired doorbell while the process was stopped is in the event log once afterwards, with
// one summary. Local clients get no live push in this mode. That is a known defect, listed in the
// hardening gate, and not checked here.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { startAllInOne } from "../../src/host/all-in-one.ts";
import type { RunningAllInOne } from "../../src/host/all-in-one.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import { loadSettings } from "../../src/utilities/config/index.ts";
import { Logger } from "../../src/utilities/logging/index.ts";
import { generateSigningKeyPair } from "../../src/utilities/security/index.ts";
import type { SigningKeyPair } from "../../src/utilities/security/index.ts";
import { driveFor, driveUntil } from "../support/index.ts";
import { HOME_ID, smallHome, UNPAIRED } from "./paired-bridge.ts";
import { SimulatedRingCloud } from "./simulated-ring-cloud.ts";

const START = Date.UTC(2026, 11, 7, 9, 0, 0);
const MINUTE_MS = 60_000;
const signal = new AbortController().signal;

let folder: string;
let clock: FakeClock;
let cloud: SimulatedRingCloud;
let key: SigningKeyPair;
let running: RunningAllInOne | undefined;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "all-in-one-recovery-"));
  clock = new FakeClock(START);
  cloud = new SimulatedRingCloud(clock, [UNPAIRED], "unused");
  key = await generateSigningKeyPair();
});
afterEach(async () => {
  await stop();
  await rm(folder, { recursive: true, force: true });
});

async function start(): Promise<RunningAllInOne> {
  const settings = loadSettings({
    BRIDGE_MODE: "all-in-one",
    BRIDGE_DATA_DIR: folder,
    BRIDGE_SECRETS_KEY_FILE: "unused-by-the-simulated-home",
  });
  if (settings.mode !== "all-in-one") throw new Error("Expected mode A.");
  const started = await startAllInOne(settings, {
    clock,
    logger: new Logger({
      sink: () => undefined,
      now: () => clock.now(),
      minLevel: "error",
    }),
    openHome: () =>
      Promise.resolve({
        ring: smallHome(clock),
        push: cloud,
        history: cloud,
        key,
        close: () => Promise.resolve(),
      }),
    approveLocalKey: true,
    connectorVersion: "0.1.0",
    onFatal: (error) => {
      throw error;
    },
  });
  running = started;
  await driveUntil(clock, () => started.core.links.pairedSession !== undefined);
  return started;
}

async function stop(): Promise<void> {
  const stopping = running;
  running = undefined;
  if (!stopping) return;
  const stopped = stopping.stop();
  await driveFor(clock, 1_000);
  await stopped;
}

const wait = (ms: number) => driveFor(clock, ms, undefined, 1_000);

it("has a press from while it was stopped in its event log once, late, with one summary", async () => {
  await start();
  await wait(2 * MINUTE_MS);
  await stop();
  await wait(MINUTE_MS);
  const press = cloud.press(UNPAIRED);
  await wait(5 * MINUTE_MS);
  const { core } = await start();
  await wait(20 * MINUTE_MS);
  const { data } = await core.inquiry.getEvents(
    { location_id: HOME_ID, limit: 50 },
    "local",
    signal,
  );
  const events = data.events.filter((e) => !e.kind.startsWith("health.home_"));
  expect(events).toMatchObject([
    {
      kind: "doorbell.ding",
      priority: "HIGH",
      late: true,
      occurred_at: new Date(press.pressedAt).toISOString(),
      device: { id: UNPAIRED.deviceId },
    },
    {
      kind: "bridge.events_recovered",
      priority: "HIGH",
      recovered: { count: 1 },
    },
  ]);
}, 60_000);
