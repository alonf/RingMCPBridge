import { createHash } from "node:crypto";
import { z } from "zod";
import {
  upsertStatement,
  type SqlSession,
  type QueryLayer,
} from "../../../utilities/query-layer/index.ts";
const rule = z.strictObject({
  location_id: z.string().min(1),
  device_id: z.string().min(1).optional(),
  kind: z.string().min(1).optional(),
  priority: z.enum(["HIGH", "MEDIUM", "LOW"]).optional(),
  enabled: z.boolean(),
});
export type PushRule = z.infer<typeof rule>;
interface Event {
  readonly location_id: string;
  readonly device_id?: string;
  readonly kind: string;
  readonly priority: "LOW" | "MEDIUM" | "HIGH";
}
const setting = (client: string) =>
  "push." + createHash("sha256").update(client).digest("hex");
function same(a: PushRule, b: PushRule) {
  return (
    a.location_id === b.location_id &&
    a.device_id === b.device_id &&
    a.kind === b.kind &&
    a.priority === b.priority
  );
}
async function rules(
  db: SqlSession,
  client: string,
  signal: AbortSignal,
  lock = false,
) {
  const hint = lock && db.dialect === "tsql" ? " WITH (UPDLOCK,HOLDLOCK)" : "";
  const row = await db.get(
    {
      sql: `SELECT value FROM setting${hint} WHERE name=@name`,
      params: { name: setting(client) },
    },
    signal,
  );
  return row
    ? z
        .array(rule)
        .max(256)
        .parse(JSON.parse(String(row.value)) as unknown)
    : [];
}
export async function savePushRule(
  db: QueryLayer,
  client: string,
  input: PushRule,
  now: number,
  signal: AbortSignal,
) {
  return db.transaction(async (tx) => {
    const current = (await rules(tx, client, signal, true)).filter(
      (r) => !same(r, input),
    );
    current.push(input);
    if (current.length > 256)
      throw new RangeError("Maximum push rules reached.");
    await tx.run(
      upsertStatement(tx.dialect, {
        table: "setting",
        key: ["name"],
        values: {
          name: setting(client),
          value: JSON.stringify(current),
          updated_at: now,
        },
        onConflict: "update",
      }),
      signal,
    );
    return current;
  }, signal);
}
export async function clientWantsEvent(
  db: SqlSession,
  client: string,
  event: Event,
  fallback: boolean,
  signal: AbortSignal,
) {
  // FR-010 mandates eligible HIGH and MEDIUM delivery. The household decision has
  // already run, so a store-only or dropped event never reaches this check.
  if (event.kind === "bridge.events_recovered" || event.priority !== "LOW")
    return true;
  const matches = (await rules(db, client, signal)).filter(
    (r) =>
      r.location_id === event.location_id &&
      (!r.device_id || r.device_id === event.device_id) &&
      (!r.kind || r.kind === event.kind) &&
      (!r.priority || r.priority === event.priority),
  );
  const weight = (r: PushRule) =>
    Number(!!r.device_id) * 4 + Number(!!r.kind) * 2 + Number(!!r.priority);
  return matches.sort((a, b) => weight(b) - weight(a))[0]?.enabled ?? fallback;
}
