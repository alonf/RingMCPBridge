import { z } from "zod";
import type { SqlSession } from "../../../utilities/query-layer/index.ts";
import type { DirectRead } from "../../../connector/clients/core-link/messages/index.ts";
import type { DirectResult } from "../../clients/connector-link/messages/index.ts";
import { InquiryError } from "./inquiry-error.ts";
const cursor = z.strictObject({
  home: z.string(),
  device: z.string().nullable(),
  start: z.int(),
  end: z.int(),
  phase: z.enum(["camera", "alarm", "controls", "retained"]),
  page: z.string().max(512),
});
type Cursor = z.infer<typeof cursor>;
export type HistorySource = (
  query: Extract<DirectRead, { operation: "history" }>,
  signal: AbortSignal,
) => Promise<DirectResult>;
export interface HistoryRequest {
  location_id?: string;
  device_id?: string;
  from: string;
  to?: string;
  cursor?: string;
}
const encode = (c: Cursor) =>
  Buffer.from(JSON.stringify(c)).toString("base64url");
function continued(req: HistoryRequest) {
  if (!req.cursor) return undefined;
  try {
    return cursor.parse(
      JSON.parse(
        Buffer.from(req.cursor, "base64url").toString("utf8"),
      ) as unknown,
    );
  } catch {
    throw new InquiryError("invalid_argument", "Invalid history cursor.");
  }
}
export async function historyPage(
  db: SqlSession,
  source: HistorySource | undefined,
  home: string,
  shared: boolean,
  req: HistoryRequest,
  now: number,
  signal: AbortSignal,
) {
  const previous = continued(req);
  const start = Date.parse(req.from),
    end = req.to ? Date.parse(req.to) : (previous?.end ?? now);
  const page: Cursor = previous ?? {
    home,
    device: req.device_id ?? null,
    start,
    end,
    phase: shared ? "retained" : "camera",
    page: "",
  };
  if (
    start > end ||
    page.home !== home ||
    page.device !== (req.device_id ?? null) ||
    page.start !== start ||
    page.end !== end ||
    (shared && (page.phase === "camera" || page.phase === "alarm")) ||
    (!shared && page.phase === "retained")
  )
    throw new InquiryError(
      "invalid_argument",
      "History cursor or time range does not match this request.",
    );
  if (page.phase === "camera" || page.phase === "alarm") {
    const phase = page.phase;
    const result = await source?.(
      {
        operation: "history",
        phase,
        from: start,
        to: end,
        householdId: home,
        ...(req.device_id && { cameraId: req.device_id }),
        ...(page.page && { page: page.page }),
      },
      signal,
    );
    if (
      !result ||
      (result.status === "unavailable" && result.code === "HOME_OFFLINE")
    )
      throw new InquiryError("home_offline", "The home connector is offline.");
    if (result.status === "unavailable" && result.code === "CONNECTOR_BUSY")
      throw new InquiryError(
        "connector_busy",
        "The connector is transferring media.",
      );
    if (result.status === "unavailable" && result.code === "RING_REJECTED")
      throw new InquiryError(
        "ring_rejected",
        "Ring denied this history request.",
      );
    if (result.status !== "history")
      throw new InquiryError(
        "ring_unavailable",
        "Ring history could not be read.",
      );
    if (result.next && result.next === page.page)
      throw new InquiryError(
        "ring_unavailable",
        "Ring returned a repeated history cursor.",
      );
    const next = result.next
      ? { ...page, page: result.next }
      : {
          ...page,
          phase:
            phase === "camera" ? ("alarm" as const) : ("controls" as const),
          page: "",
        };
    return {
      entries: result.entries.map((e) => ({
        at: new Date(e.at).toISOString(),
        source: "ring" as const,
        kind: e.kind,
        summary: e.summary,
        ...(e.device_id && { device_id: e.device_id }),
      })),
      next_cursor: encode(next),
    };
  }
  const retained = page.phase === "retained";
  const after = Number(page.page || 0);
  if (!Number.isSafeInteger(after) || after < 0)
    throw new InquiryError("invalid_argument", "Invalid history position.");
  const top = db.dialect === "tsql" ? "TOP (76)" : "",
    limit = db.dialect === "sqlite" ? "LIMIT 76" : "";
  const sql = retained
    ? `SELECT ${top} seq,occurred_at AS ts,kind,summary,device_id FROM event WHERE location_id=@home AND seq>@after AND occurred_at BETWEEN @start AND @end ${req.device_id ? "AND device_id=@device" : ""} ORDER BY seq ${limit}`
    : `SELECT ${top} a.seq,a.ts,a.kind,a.action AS summary,a.client_id,e.device_id FROM audit_entry a LEFT JOIN event e ON a.event_id=e.event_id AND e.location_id=a.location_id WHERE a.chain='audit-90d' AND a.kind LIKE 'control%' AND a.location_id=@home AND a.seq>@after AND a.ts BETWEEN @start AND @end ${req.device_id ? "AND e.device_id=@device" : ""} ORDER BY a.seq ${limit}`;
  const rows = await db.all(
    {
      sql,
      params: {
        home,
        after,
        start,
        end,
        ...(req.device_id && { device: req.device_id }),
      },
    },
    signal,
  );
  const entries = rows.slice(0, 75).map((r) => ({
    at: new Date(Number(r.ts)).toISOString(),
    source: retained ? ("ring" as const) : ("bridge" as const),
    kind: String(r.kind),
    summary: String(r.summary ?? r.kind),
    ...(typeof r.device_id === "string" && { device_id: r.device_id }),
    ...(typeof r.client_id === "string" && { client_id: r.client_id }),
  }));
  const next =
    rows.length > 75
      ? encode({ ...page, page: String(rows[74]?.seq) })
      : retained
        ? encode({ ...page, phase: "controls", page: "" })
        : undefined;
  return { entries, ...(next && { next_cursor: next }) };
}
