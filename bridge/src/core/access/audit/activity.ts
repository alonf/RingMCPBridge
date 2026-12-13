import type { SqlSession } from "../../../utilities/query-layer/index.ts";

export interface ActivityFilter {
  readonly client?: string;
  readonly outcome?: string;
  readonly before?: { at: number; id: string };
}
const PAGE = 20;
/** Use immutable prepare time and command ID so a late receipt cannot move a row across a page boundary. */
export async function readActivity(
  db: SqlSession,
  filter: ActivityFilter,
  signal: AbortSignal,
) {
  const top = db.dialect === "tsql" ? "TOP (21) " : "";
  const limit = db.dialect === "sqlite" ? " LIMIT 21" : "";
  const where = ["1=1"];
  if (filter.client) where.push("client_id=@client");
  if (filter.outcome) where.push("outcome=@outcome");
  if (filter.before)
    where.push("(prepared_at<@at OR (prepared_at=@at AND command_id<@id))");
  const data = await db.all(
    {
      sql:
        "SELECT " +
        top +
        "command_id,client_id,location_id,action,outcome,prepared_at,advance_notice,outcome_notice,result_outcome,result_received_at FROM control_command WHERE " +
        where.join(" AND ") +
        " ORDER BY prepared_at DESC,command_id DESC" +
        limit,
      params: {
        ...(filter.client && { client: filter.client }),
        ...(filter.outcome && { outcome: filter.outcome }),
        ...filter.before,
      },
    },
    signal,
  );
  const rows = data.slice(0, PAGE).map((row) => ({
    id: String(row.command_id),
    client: String(row.client_id),
    home: String(row.location_id),
    at: Number(row.prepared_at),
    action: String(row.action),
    outcome: String(row.outcome),
    advance: String(row.advance_notice ?? "Not requested"),
    after: String(row.outcome_notice ?? "Not requested"),
    reported: String(row.result_outcome ?? "No report"),
    reportedAt:
      row.result_received_at === null
        ? undefined
        : Number(row.result_received_at),
  }));
  const last = rows.at(-1);
  return {
    rows,
    next: data.length > PAGE && last ? { at: last.at, id: last.id } : undefined,
  };
}
