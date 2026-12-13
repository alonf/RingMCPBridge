import { identifier } from "./integrity.ts";
import type { SqlSession } from "../../../utilities/query-layer/index.ts";

export interface ActivityFilter {
  readonly category?: "commands" | "audit-90d" | "audit-1y";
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
  if (filter.category && filter.category !== "commands") {
    const conditions = ["chain=@chain"];
    if (filter.client) conditions.push("(client_id=@client OR sub=@subject)");
    if (filter.outcome) conditions.push("result=@outcome");
    if (filter.before) conditions.push("seq<@before");
    const entries = await db.all(
      {
        sql:
          "SELECT " +
          top +
          "seq,ts,kind,action,result,client_id,sub,location_id,event_id FROM audit_entry WHERE " +
          conditions.join(" AND ") +
          " ORDER BY seq DESC" +
          limit,
        params: {
          chain: filter.category,
          ...(filter.client && {
            client: identifier(filter.client),
            subject: identifier(filter.client),
          }),
          ...(filter.outcome && { outcome: filter.outcome }),
          ...(filter.before && { before: Number(filter.before.id) }),
        },
      },
      signal,
    );
    const rows = entries.slice(0, PAGE).map((row) => ({
      id: String(row.seq),
      at: Number(row.ts),
      client: String(row.client_id ?? "—"),
      home: String(row.location_id ?? "—"),
      action: String(row.kind) + " · " + String(row.action ?? "—"),
      outcome: String(row.result ?? "Recorded"),
      subject: String(row.sub ?? "—"),
      reference: String(row.event_id ?? "—"),
    }));
    const last = rows.at(-1);
    return {
      rows,
      next:
        entries.length > PAGE && last
          ? { at: last.at, id: last.id }
          : undefined,
    };
  }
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
