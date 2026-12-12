import { expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { FakeClock } from "../../../utilities/clock/index.ts";
import { executeArm } from "./execute-arm.ts";

it.each(["mode", "ownership"] as const)(
  "refuses Away to Home if the household's %s changes during the contact check",
  async (changed) => {
    const clock = new FakeClock(1000);
    const location = {
      location_id: "owned",
      name: "Cottage",
      time_zone: "UTC",
      ownership: "owned" as "owned" | "shared",
      alarm_mode: "away" as "away" | "disarmed",
    };
    const finish = vi.fn(() => Promise.resolve());
    const armHome = vi.fn(() => Promise.resolve());
    const home = executeArm(
      {
        devices: () => {
          if (changed === "ownership") location.ownership = "shared";
          else location.alarm_mode = "disarmed";
          return Promise.resolve([]);
        },
        locations: () => Promise.resolve([{ ...location }]),
      },
      { arm_home: armHome, arm_away: undefined },
      { claimArm: () => Promise.resolve(undefined), finishArm: finish },
      clock,
    );
    const command = {
      command_id: randomUUID(),
      action: "arm_home" as const,
      location_id: "owned",
      source_mode: "away" as const,
      bypass: [],
      deadline_at: new Date(clock.now() + 60_000).toISOString(),
    };
    const signal = new AbortController().signal;
    expect(home.actions).toEqual(["arm_home"]);
    expect(await home.run(command, signal)).toBe("not_done");
    expect(finish).toHaveBeenCalledWith(
      command.command_id,
      "not_done",
      expect.any(AbortSignal),
      undefined,
    );
    expect(armHome).not.toHaveBeenCalled();
  },
);
