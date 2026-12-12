import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { openRingHome } from "../../src/host/ring-home.live.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import { Logger } from "../../src/utilities/logging/index.ts";
import { FakeRingClient } from "../support/fake-ring-client.ts";
import { RingApiAdapter } from "../../src/connector/access/ring-adapter/ring-api-adapter.ts";

vi.mock("../../src/host/home-files.ts", () => ({
  openHomeSecrets: () => ({
    secrets: {
      ringRefreshToken: { reveal: () => "fixture" },
      ringHardwareId: { reveal: () => "fixture" },
      connectorKey: {},
    },
  }),
}));
vi.mock("../../src/connector/access/ring-adapter/ring-client.live.ts", () => ({
  createRingClient: () => new FakeRingClient(),
}));

it("exposes only configured production handlers and passes the bound target and deadline to the adapter", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "ring-home-controls-"));
  const clock = new FakeClock(1000);
  const logger = new Logger({
    minLevel: "debug",
    sink: () => undefined,
    now: () => clock.now(),
  });
  const signal = new AbortController().signal;
  const arm = vi.spyOn(RingApiAdapter.prototype, "arm").mockResolvedValue(true);
  const light = vi
    .spyOn(RingApiAdapter.prototype, "setCameraLight")
    .mockResolvedValue(false);
  try {
    for (const [armEnabled, lightEnabled] of [
      [false, false],
      [true, false],
      [false, true],
    ] as const) {
      const home = await openRingHome(
        {
          dataDir,
          secretsKeyPath: "fixture",
          ffmpegPath: "fixture",
          armEnabled,
          lightEnabled,
        },
        clock,
        logger,
        () => undefined,
      );
      try {
        expect(typeof home.armHome).toBe(armEnabled ? "function" : "undefined");
        expect(typeof home.armAway).toBe(armEnabled ? "function" : "undefined");
        expect(typeof home.setLight).toBe(
          lightEnabled ? "function" : "undefined",
        );

        await home.armHome?.("house", signal, "away", 2000);
        await home.armAway?.("house", signal, "home", 2500);

        expect(
          await home.setLight?.("house", "camera", false, signal, 3000),
        ).toBe(lightEnabled ? false : undefined);
      } finally {
        await home.close();
      }
    }
    expect(arm.mock.calls).toEqual([
      ["house", "home", signal, "away", 2000],
      ["house", "away", signal, "home", 2500],
    ]);
    expect(light.mock.calls).toEqual([
      ["house", "camera", false, signal, 3000],
    ]);
  } finally {
    vi.restoreAllMocks();
    await rm(dataDir, { recursive: true, force: true });
  }
});
