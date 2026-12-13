import { recordAudit } from "../audit/index.ts";
import { createHash } from "node:crypto";
import {
  eventRulesSetting,
  mergeEventRules,
  ruleSource,
  type EventRule,
} from "../../../utilities/config/index.ts";
import {
  upsertStatement,
  type SqlSession,
  type QueryLayer,
} from "../../../utilities/query-layer/index.ts";
const NAME = "household_event_rules";
export async function householdRules(
  sql: SqlSession,
  signal: AbortSignal,
  lock = false,
) {
  const hint = lock && sql.dialect === "tsql" ? " WITH (UPDLOCK,HOLDLOCK)" : "";
  const row = await sql.get(
    {
      sql: `SELECT value FROM setting${hint} WHERE name=@name`,
      params: { name: NAME },
    },
    signal,
  );
  return eventRulesSetting.parse(row ? String(row.value) : undefined) ?? [];
}
export const rulesRevision = (rules: readonly EventRule[]) =>
  createHash("sha256").update(JSON.stringify(rules)).digest("hex");
export function changeHouseholdRule(
  db: QueryLayer,
  rule: EventRule,
  remove: boolean,
  revision: string,
  now: number,
  signal: AbortSignal,
) {
  return db.transaction(async (sql) => {
    const old = await householdRules(sql, signal, true);
    if (rulesRevision(old) !== revision) return "stale" as const;
    const rules = remove
      ? old.filter(
          (r) =>
            !(
              r.location_id === rule.location_id &&
              ruleSource(r) === ruleSource(rule) &&
              r.kind === rule.kind
            ),
        )
      : mergeEventRules(old, [rule]);
    const value = JSON.stringify(rules);
    if (Buffer.byteLength(value) > 24000)
      throw new RangeError("Household rule limit reached.");
    await sql.run(
      upsertStatement(sql.dialect, {
        table: "setting",
        key: ["name"],
        values: { name: NAME, value, updated_at: now },
        onConflict: "update",
      }),
      signal,
    );
    await recordAudit(
      sql,
      {
        kind: "configuration",
        subject: "owner",
        action: remove ? "remove_rule" : "save_rule",
        reference: rulesRevision(rules),
        location: rule.location_id,
        ts: now,
      },
      signal,
    );
    return "saved" as const;
  }, signal);
}
