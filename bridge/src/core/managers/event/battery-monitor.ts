import { createHash, randomUUID } from "node:crypto";
import { upsertStatement } from "../../../utilities/query-layer/index.ts";
import type {
  SqlSession,
  SqlRow,
} from "../../../utilities/query-layer/index.ts";
import type { EventRecord } from "../../access/event-log/index.ts";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
function marker(kind: string, ids: readonly string[]) {
  return (
    "battery." +
    kind +
    "." +
    createHash("sha256").update(JSON.stringify(ids)).digest("hex")
  );
}
async function readMarker(sql: SqlSession, name: string, signal: AbortSignal) {
  const row = await sql.get(
    { sql: "SELECT value FROM setting WHERE name=@name", params: { name } },
    signal,
  );
  return row ? Number(row.value) : undefined;
}
function saveMarker(
  sql: SqlSession,
  name: string,
  value: number,
  now: number,
  signal: AbortSignal,
) {
  return sql.run(
    upsertStatement(sql.dialect, {
      table: "setting",
      key: ["name"],
      values: { name, value: String(value), updated_at: now },
      onConflict: "update",
    }),
    signal,
  );
}

/** Durable battery state and digest schedule. The caller commits events and markers together. */
export class BatteryMonitor {
  readonly #threshold: number;
  readonly #overrides: Readonly<Record<string, number>>;
  constructor(
    threshold: number,
    overrides: Readonly<Record<string, number>> = {},
  ) {
    this.#threshold = threshold;
    this.#overrides = overrides;
  }
  async observe(
    sql: SqlSession,
    rows: readonly SqlRow[],
    now: number,
    digest: boolean,
    signal: AbortSignal,
    includeInDigest: (row: SqlRow) => boolean = () => true,
  ) {
    const records: EventRecord[] = [];
    const global =
      (await readMarker(sql, "battery_threshold_pct", signal)) ??
      this.#threshold;
    const saved =
      rows.length > 1
        ? new Map(
            (
              await sql.all(
                {
                  sql: "SELECT name,value FROM setting WHERE name LIKE 'battery.low.%'",
                  params: {},
                },
                signal,
              )
            ).map((r) => [String(r.name), Number(r.value)]),
          )
        : undefined;
    const lowByHome = new Map<string, string[]>();
    for (const row of rows) {
      if (row.power_mode !== "battery") continue;
      const device = String(row.device_id),
        home = String(row.location_id);
      const lows = lowByHome.get(home) ?? [];
      lowByHome.set(home, lows);
      const key = marker("low", [home, device]);
      const prior = saved ? saved.get(key) : await readMarker(sql, key, signal);
      const threshold = Object.hasOwn(this.#overrides, device)
        ? (this.#overrides[device] ?? global)
        : global;
      const reported = Number(row.battery_low) === 1;
      const pct =
        typeof row.battery_pct === "number" ? row.battery_pct : undefined;
      const low =
        reported || (pct !== undefined ? pct <= threshold : prior === 1);
      if (low && digest && includeInDigest(row)) lows.push(String(row.name));
      if (low === (prior === 1)) continue;
      await saveMarker(sql, key, Number(low), now, signal);
      if (low)
        records.push({
          event_id: randomUUID(),
          location_id: home,
          device_id: device,
          kind: "battery.low",
          priority: "MEDIUM",
          occurred_at: now,
          received_at: now,
          late: false,
          summary: String(row.name) + " has a low battery.",
          data: {
            threshold_pct: threshold,
            ...(pct !== undefined && { battery_pct: pct }),
          },
        });
    }
    if (digest)
      for (const [home, lows] of lowByHome) {
        const key = marker("digest", [home]);
        const last = await readMarker(sql, key, signal);
        if (last !== undefined && now - last < WEEK_MS) continue;
        await saveMarker(sql, key, now, now, signal);
        if (last !== undefined)
          records.push({
            event_id: randomUUID(),
            location_id: home,
            kind: "battery.digest",
            priority: "LOW",
            occurred_at: now,
            received_at: now,
            late: false,
            summary: lows.length
              ? `Weekly battery report: ${String(lows.length)} low. ${lows
                  .slice(0, 6)
                  .map((name) => Array.from(name).slice(0, 60).join(""))
                  .join(", ")}${lows.length > 6 ? " …" : ""}`
              : "Weekly battery report: no devices reported low.",
            data: { low_count: lows.length, devices: lows.slice(0, 25) },
          });
      }
    return records;
  }
}
