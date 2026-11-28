import { expect, it } from "vitest";
import {
  CORE_MIGRATIONS,
  openSqliteQueryLayer,
  runMigrations,
} from "../../../utilities/query-layer/index.ts";
import { FakeClock } from "../../../utilities/clock/index.ts";
import { BatteryMonitor } from "./battery-monitor.ts";

it("keeps a crossing across restart, clears it on recovery, and sends one weekly digest", async () => {
  const clock = new FakeClock(1_800_000_000_000);
  const signal = new AbortController().signal;
  const db = openSqliteQueryLayer(":memory:", { clock });
  try {
    await runMigrations(db, CORE_MIGRATIONS, { clock }, signal);
    const read = (
      pct: number | null,
      flag: number | null,
      now: number,
      digest = false,
    ) =>
      db.transaction(async (tx) => {
        const monitor = new BatteryMonitor(20, { sensor: 30 });
        return monitor.observe(
          tx,
          [
            {
              device_id: "sensor",
              location_id: "home",
              name: "Hall",
              power_mode: "battery",
              kind: "contact",
              battery_pct: pct,
              battery_low: flag,
            },
          ],
          now,
          digest,
          signal,
        );
      }, signal);
    const now = clock.now();
    expect((await read(30, 0, now)).map((e) => e.kind)).toEqual([
      "battery.low",
    ]);
    expect(await read(null, null, now + 1)).toEqual([]);
    expect(await read(29, 0, now + 2)).toEqual([]);
    expect(await read(70, 0, now + 3)).toEqual([]);
    expect((await read(70, 1, now + 4)).map((e) => e.kind)).toEqual([
      "battery.low",
    ]);
    await read(70, 1, now + 5, true);
    expect(await read(70, 1, now + 5 + 7 * 86400000, true)).toMatchObject([
      {
        kind: "battery.digest",
        priority: "LOW",
        summary: "Weekly battery report: 1 low. Hall",
      },
    ]);
    expect(await read(70, 1, now + 6 + 7 * 86400000, true)).toEqual([]);
  } finally {
    await db.close();
  }
});
