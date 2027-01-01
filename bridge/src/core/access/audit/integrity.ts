import { createHash } from "node:crypto";
import {
  keysetPageStatement,
  upsertStatement,
  type SqlRow,
  type SqlSession,
} from "../../../utilities/query-layer/index.ts";

export const retentionDays = {
  "events-30d": 30,
  "audit-90d": 90,
  "audit-1y": 365,
} as const;
export type Chain = keyof typeof retentionDays;
const fields = [
  "chain",
  "seq",
  "kind",
  "event_id",
  "location_id",
  "event_seq",
  "client_id",
  "sub",
  "action",
  "result",
  "ts",
  "prev_hash",
  "archive_day",
  "archive_byte",
] as const;
const columns = [...fields, "entry_hash"] as const;
export function encodedEntry(row: SqlRow) {
  return Buffer.from(
    JSON.stringify(Object.fromEntries(columns.map((k) => [k, row[k]]))) + "\n",
  );
}
/** Whether the entry still has the check value it was written with. */
export function isIntact(row: SqlRow): boolean {
  return hash(row) === row.entry_hash;
}
export function checkEntry(row: SqlRow, chain: Chain) {
  if (row.chain !== chain || !isIntact(row)) throw new IntegrityFailure(chain);
}
/** What the first protected entry of a chain links to. */
export const ROOT_HASH = "0".repeat(64);
function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
function hash(row: SqlRow) {
  return digest(JSON.stringify(fields.map((k) => row[k])));
}
export function identifier(id?: string) {
  return id === undefined
    ? null
    : id.length > 128
      ? "sha256:" + digest(id)
      : id;
}
export interface AuditChange {
  kind:
    | "control"
    | "confirmation"
    | "media"
    | "security"
    | "configuration"
    | "notice"
    | "event_ingested";
  ts: number;
  action?: string;
  result?: string;
  client?: string;
  subject?: string;
  location?: string;
  reference?: string;
  eventSeq?: number;
}
export class IntegrityFailure extends Error {
  constructor(chain: Chain) {
    super("Audit chain mismatch: " + chain);
  }
}

// Always called inside the same transaction as the action. Lock the counter before reading the tip.
export async function recordAudit(
  tx: SqlSession,
  input: AuditChange,
  signal: AbortSignal,
) {
  const chain: Chain =
    input.kind === "event_ingested"
      ? "events-30d"
      : input.kind === "security" || input.kind === "configuration"
        ? "audit-1y"
        : "audit-90d";
  await tx.run(
    upsertStatement(tx.dialect, {
      table: "audit_chain",
      key: ["chain"],
      values: { chain, next_seq: 1 },
      onConflict: "ignore",
    }),
    signal,
  );
  await tx.run(
    {
      sql: "UPDATE audit_chain SET base_seq=COALESCE(base_seq,next_seq-1),next_seq=next_seq+1 WHERE chain=@chain",
      params: { chain },
    },
    signal,
  );
  const tip = await tx.get(
    {
      sql: "SELECT next_seq,head_hash,last_day,next_byte FROM audit_chain WHERE chain=@chain",
      params: { chain },
    },
    signal,
  );
  if (!tip) throw new IntegrityFailure(chain);
  const seq = Number(tip.next_seq) - 1;
  const day = Math.max(
    Math.floor(input.ts / 86400000),
    Number(tip.last_day ?? 0),
  );
  const offset = day === tip.last_day ? Number(tip.next_byte) : 0;
  const row = {
    archive_day: day,
    archive_byte: offset,
    chain,
    seq,
    kind: input.kind,
    event_id: identifier(input.reference),
    location_id: identifier(input.location),
    event_seq: input.eventSeq ?? null,
    client_id: identifier(input.client),
    sub: identifier(input.subject),
    action: input.action ?? null,
    result: input.result ?? null,
    ts: input.ts,
    prev_hash: tip.head_hash ?? ROOT_HASH,
  };
  const entryHash = hash(row);
  await tx.run(
    {
      sql:
        "INSERT INTO audit_entry (" +
        columns.join(",") +
        ") VALUES (" +
        columns.map((k) => "@" + k).join(",") +
        ")",
      params: { ...row, entry_hash: entryHash },
    },
    signal,
  );
  await tx.run(
    {
      sql: "UPDATE audit_chain SET last_day=@day,next_byte=@nextByte,head_hash=@entry_hash,head_seq=@seq WHERE chain=@chain",
      params: {
        chain,
        seq,
        entry_hash: entryHash,
        day,
        nextByte:
          offset + encodedEntry({ ...row, entry_hash: entryHash }).length,
      },
    },
    signal,
  );
  return seq;
}

export async function auditPage(
  tx: SqlSession,
  chain: Chain,
  after: number,
  signal: AbortSignal,
) {
  return tx.all(
    keysetPageStatement(tx.dialect, {
      table: "audit_entry",
      columns,
      key: "seq",
      after,
      limit: 256,
      where: { sql: "chain=@chain", params: { chain } },
    }),
    signal,
  );
}

/** An old section of the chain that is not checked, or that failed its check (restart.ts). */
const OPEN_SECTION =
  "SELECT 1 AS found FROM audit_section s WHERE s.chain=@chain AND s.state<>'checked'";

async function refuseFailedSection(
  tx: SqlSession,
  chain: Chain,
  signal: AbortSignal,
) {
  const failed = await tx.all(
    { sql: OPEN_SECTION + " AND s.state='mismatch'", params: { chain } },
    signal,
  );
  if (failed.length) throw new IntegrityFailure(chain);
}

// Read a stable prefix. A writer extending the tip after our snapshot is checked next time.
export async function verifyChain(
  tx: SqlSession,
  chain: Chain,
  signal: AbortSignal,
  cutoff?: number,
  archiveEnabled = false,
) {
  const hint =
    cutoff !== undefined && tx.dialect === "tsql"
      ? " WITH (UPDLOCK,HOLDLOCK)"
      : "";
  const tip = await tx.get(
    {
      sql: "SELECT * FROM audit_chain" + hint + " WHERE chain=@chain",
      params: { chain },
    },
    signal,
  );
  let seq = Number(
    tip?.base_seq ??
      (chain === "events-30d" && tip && !tip.head_hash
        ? Number(tip.next_seq) - 1
        : 0),
  );
  let prev = tip?.base_hash ?? ROOT_HASH;
  const end = Number(tip?.next_seq ?? 1) - 1;
  // A NULL base marks an unconverted event counter from before migration 25.
  if (
    tip?.base_seq != null &&
    Number(tip.base_seq) > 0 &&
    tip.base_hash === null &&
    chain !== "events-30d"
  )
    throw new IntegrityFailure(chain);
  if (!tip) {
    if ((await auditPage(tx, chain, 0, signal)).length)
      throw new IntegrityFailure(chain);
    return;
  }
  prefix: while (seq < end) {
    const rows = await auditPage(tx, chain, seq, signal);
    if (!rows.length) throw new IntegrityFailure(chain);
    for (const row of rows) {
      if (seq === end) break;
      if (
        row.seq !== seq + 1 ||
        row.prev_hash !== prev ||
        row.entry_hash !== hash(row)
      )
        throw new IntegrityFailure(chain);
      if (cutoff !== undefined && Number(row.ts) >= cutoff) break prefix;
      seq++;
      prev = row.entry_hash;
    }
  }
  if (seq > end || (seq === end && prev !== (tip.head_hash ?? ROOT_HASH)))
    throw new IntegrityFailure(chain);
  if (cutoff === undefined) return;
  await refuseFailedSection(tx, chain, signal);
  const remove = seq;
  const anchor = prev;
  // Mark only newly expired entries that lack a confirmed copy. The chain lock and the
  // purge transaction keep the warning durable even if the monitor is offline.
  if (
    archiveEnabled &&
    remove > Number(tip.base_seq ?? 0) &&
    remove > Number(tip.copied_seq ?? 0)
  ) {
    await tx.run(
      {
        sql: "UPDATE audit_chain SET copy_gap_seq=@remove WHERE chain=@chain",
        params: { chain, remove },
      },
      signal,
    );
  }
  await tx.run(
    {
      sql: "UPDATE audit_chain SET base_seq=@remove,base_hash=@anchor WHERE chain=@chain",
      params: { chain, remove, anchor },
    },
    signal,
  );
  await tx.run(
    {
      sql:
        "DELETE FROM audit_entry WHERE chain=@chain AND seq<=@remove AND ts<@cutoff AND NOT EXISTS (" +
        OPEN_SECTION +
        " AND audit_entry.seq>s.base_seq AND audit_entry.seq<=s.last_seq)",
      params: { chain, remove, cutoff },
    },
    signal,
  );
}
