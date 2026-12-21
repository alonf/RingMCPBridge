import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { OutboxStore } from "../../access/outbox-store/index.ts";
import { FakeClock } from "../../../utilities/clock/index.ts";
import { CameraLights } from "./execute-light.ts";

it.each(["aborted", "interrupted", "refused"] as const)(
  "prevents a stale timer after an explicit light-off (%s)",
  async (scenario) => {
    const clock = new FakeClock(1000);
    const controller = new AbortController();
    const signal = new AbortController().signal;
    const folder = await mkdtemp(join(tmpdir(), "light-off-"));
    const path = join(folder, "connector.db");
    let on = true;
    const ring = {
      locations: () =>
        Promise.resolve([
          {
            location_id: "home",
            name: "Test",
            ownership: "owned" as const,
            time_zone: "UTC",
          },
        ]),
      devices: () =>
        Promise.resolve([
          {
            location_id: "home",
            device_id: "camera",
            name: "Camera",
            type: "camera" as const,
            online: true,
            power_mode: "wired" as const,
            state: { light_on: on },
          },
        ]),
    };
    const apply = vi.fn(() => {
      if (scenario === "refused" && !controller.signal.aborted) {
        controller.abort();
        return Promise.resolve(false);
      }
      on = false;
      controller.abort();
      return Promise.resolve(true);
    });
    let store = await OutboxStore.open({ path, clock }, signal);
    try {
      await store.setLightDeadline(
        "home",
        "camera",
        { due: 2000, commandId: randomUUID() },
        signal,
      );
      if (scenario === "interrupted")
        vi.spyOn(store, "finishArm").mockRejectedValueOnce(
          new Error("interrupted before receipt"),
        );
      const command = {
        action: "light_off" as const,
        command_id: randomUUID(),
        location_id: "home",
        device_id: "camera",
        source_on: true,
        deadline_at: new Date(60000).toISOString(),
      };
      const result = new CameraLights(ring, apply, store, clock).run(
        command,
        controller.signal,
      );
      if (scenario === "interrupted")
        await expect(result).rejects.toThrow("interrupted");
      else
        expect(await result).toBe(scenario === "refused" ? "not_done" : "done");
      expect(apply).toHaveBeenCalledTimes(1);
      on = true;
      await store.close();
      store = await OutboxStore.open({ path, clock }, signal);
      await clock.advance(1001);
      const restarted = new CameraLights(ring, apply, store, clock);
      await restarted.restoreDue(signal);
      await restarted.restoreDue(signal);
      expect(on).toBe(scenario !== "refused");
      expect(apply).toHaveBeenCalledTimes(scenario === "refused" ? 2 : 1);
    } finally {
      await store.close();
      await rm(folder, { recursive: true, force: true });
    }
  },
);

it("keeps an ambiguous timed switch-off across restart without sending it again", async () => {
  const clock = new FakeClock(1000);
  const signal = new AbortController().signal;
  const folder = await mkdtemp(join(tmpdir(), "light-receipt-"));
  const path = join(folder, "connector.db");
  const commandId = randomUUID();
  const ring = {
    locations: () =>
      Promise.resolve([
        {
          location_id: "home",
          name: "Home",
          ownership: "owned" as const,
          time_zone: "UTC",
        },
      ]),
    devices: () =>
      Promise.resolve([
        {
          location_id: "home",
          device_id: "camera",
          name: "Camera",
          type: "camera" as const,
          online: true,
          power_mode: "wired" as const,
          state: { light_on: true },
        },
      ]),
  };
  const write = vi.fn(() => Promise.reject(new Error("Lost reply")));
  let store = await OutboxStore.open({ path, clock }, signal);
  try {
    await store.setLightDeadline(
      "home",
      "camera",
      { due: clock.now(), commandId },
      signal,
    );
    const finish = vi
      .spyOn(store, "finishLightTimer")
      .mockRejectedValueOnce(new Error("Connector interrupted"));
    await expect(
      new CameraLights(ring, write, store, clock).restoreDue(signal),
    ).rejects.toThrow();
    finish.mockRestore();
    await store.close();
    store = await OutboxStore.open({ path, clock }, signal);
    await new CameraLights(ring, write, store, clock).restoreDue(signal);
    expect(write).toHaveBeenCalledTimes(1);
    const events = await store.takeDueEvents(signal);
    expect(events.map((e) => e.body.data)).toEqual([
      { command_id: commandId, outcome: "unknown" },
    ]);
  } finally {
    await store.close();
    await rm(folder, { recursive: true, force: true });
  }
});

it("restores only the owned camera at its original deadline after reopening the connector database", async () => {
  const clock = new FakeClock(100_000);
  const signal = new AbortController().signal;
  const folder = await mkdtemp(join(tmpdir(), "camera-light-"));
  const path = join(folder, "connector.db");
  let on = false;
  const setLight = vi.fn((_home: string, _device: string, next: boolean) => {
    on = next;
    return Promise.resolve();
  });
  const ring = {
    locations: () =>
      Promise.resolve([
        {
          location_id: "home",
          name: "Test",
          time_zone: "UTC",
          ownership: "owned" as const,
        },
      ]),
    devices: () =>
      Promise.resolve(
        ["camera", "light", "doorbell"].map((type, i) => ({
          location_id: "home",
          device_id: String(i),
          name: "Fixture",
          type: type as "camera" | "light" | "doorbell",
          online: true,
          power_mode: "wired" as const,
          state: i === 2 ? {} : { light_on: on },
        })),
      ),
  };
  const cmd = {
    action: "light_on" as const,
    command_id: randomUUID(),
    location_id: "home",
    device_id: "0",
    source_on: false,
    deadline_at: new Date(150000).toISOString(),
    auto_off_at: new Date(110000).toISOString(),
  };
  let store = await OutboxStore.open({ path, clock }, signal);
  try {
    let lights = new CameraLights(ring, setLight, store, clock);
    for (const id of ["1", "2"])
      expect(
        await lights.run(
          { ...cmd, command_id: randomUUID(), device_id: id },
          signal,
        ),
      ).toBe("not_done");
    expect(setLight).not.toHaveBeenCalled();
    expect(await lights.run(cmd, signal)).toBe("done");
    await clock.advance(4000);
    await store.close();
    store = await OutboxStore.open({ path, clock }, signal);
    lights = new CameraLights(ring, setLight, store, clock);
    expect(await lights.run(cmd, signal)).toBe("done");
    await clock.advance(5999);
    await lights.restoreDue(signal);
    expect(setLight.mock.calls.map((c) => c.slice(0, 3))).toEqual([
      ["home", "0", true],
    ]);
    await clock.advance(1);
    await lights.restoreDue(signal);
    await lights.restoreDue(signal);
    expect(
      (await store.takeDueEvents(signal)).map((e) => e.body),
    ).toMatchObject([
      {
        kind: "light.auto_off",
        device_id: "0",
        data: { command_id: cmd.command_id, switched: true },
      },
    ]);
    expect(setLight.mock.calls.map((c) => c.slice(0, 3))).toEqual([
      ["home", "0", true],
      ["home", "0", false],
    ]);
    const next = {
      ...cmd,
      command_id: randomUUID(),
      auto_off_at: new Date(clock.now() + 2000).toISOString(),
    };
    expect(await lights.run(next, signal)).toBe("done");
    expect(
      await lights.run(
        {
          action: "light_off",
          command_id: randomUUID(),
          source_on: true,
          location_id: "home",
          device_id: "0",
          deadline_at: cmd.deadline_at,
        },
        signal,
      ),
    ).toBe("done");
    on = true; // A later change made outside the bridge must survive the cancelled timer.
    await clock.advance(2001);
    await lights.restoreDue(signal);
    expect(on).toBe(true);
    expect(setLight).toHaveBeenCalledTimes(4);
  } finally {
    await store.close();
    await rm(folder, { recursive: true, force: true });
  }
});
