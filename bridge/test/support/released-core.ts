// What the core released on 2 December 2026 (77cf043) does to the event audit chain. The SQL is
// copied from that release's `audit.ts`, so a test can let it run on the newer schema, as it does
// after the owner goes back to it. Never adapt it to newer code.
import type { SqlSession } from "../../src/utilities/query-layer/index.ts";
import { upsertStatement } from "../../src/utilities/query-layer/index.ts";

const EVENTS_CHAIN = "events-30d";
const ENTRY_COLUMNS = [
  "chain",
  "seq",
  "kind",
  "event_id",
  "location_id",
  "event_seq",
  "ts",
] as const;
const MOVE_COUNTER =
  "UPDATE audit_chain SET next_seq = next_seq + 1 WHERE chain = @chain";
const SELECT_COUNTER = "SELECT next_seq FROM audit_chain WHERE chain = @chain";
const INSERT_ENTRY = `INSERT INTO audit_entry (${ENTRY_COLUMNS.join(", ")}) VALUES (${ENTRY_COLUMNS.map(
  (column) => `@${column}`,
).join(", ")})`;

/** Writes the entry of one ingested event as the released core does. */
export async function releasedRecord(
  session: SqlSession,
  ts: number,
  signal: AbortSignal,
): Promise<number> {
  await session.run(
    upsertStatement(session.dialect, {
      table: "audit_chain",
      key: ["chain"],
      values: { chain: EVENTS_CHAIN, next_seq: 1 },
      onConflict: "ignore",
    }),
    signal,
  );
  await session.run(
    { sql: MOVE_COUNTER, params: { chain: EVENTS_CHAIN } },
    signal,
  );
  const row = await session.get(
    { sql: SELECT_COUNTER, params: { chain: EVENTS_CHAIN } },
    signal,
  );
  const seq = Number(row?.next_seq) - 1;
  await session.run(
    {
      sql: INSERT_ENTRY,
      params: {
        chain: EVENTS_CHAIN,
        seq,
        kind: "event_ingested",
        event_id: `released-${String(seq)}`,
        location_id: "home",
        event_seq: seq,
        ts,
      },
    },
    signal,
  );
  return seq;
}

/** Deletes the expired event entries as the released core does: by time, with no other change. */
export async function releasedPurge(
  session: SqlSession,
  cutoff: number,
  signal: AbortSignal,
): Promise<void> {
  await session.run(
    {
      sql: "DELETE FROM audit_entry WHERE chain=@chain AND ts < @cutoff",
      params: { chain: EVENTS_CHAIN, cutoff },
    },
    signal,
  );
}
