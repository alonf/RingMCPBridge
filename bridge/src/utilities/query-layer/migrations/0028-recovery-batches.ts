import type { Migration } from "./migration.ts";

// Recovery by batch (iteration 005, R02; K4, K12, K13). All three are additive: the release before
// ignores the nullable columns and the table, and closes every waiting event as it did.
// - `recovery_batch`: the home's batch a waiting late event belongs to; null for one without.
// - `recovery_unplaced`: set for a late event whose household the core did not know yet: 1 when it
//   counts for any household, 0 when it counts only for an owned one.
// - `pending_push`: a recovery summary whose push has not finished.
function statements(sqlite: boolean): string[] {
  const integer = sqlite ? "INTEGER" : "BIGINT";
  const text = sqlite
    ? "TEXT"
    : "NVARCHAR(128) COLLATE Latin1_General_100_BIN2";
  const strict = sqlite ? " STRICT" : "";
  return [
    `ALTER TABLE event ADD recovery_batch ${text} NULL`,
    `ALTER TABLE event ADD recovery_unplaced ${integer} NULL`,
    "CREATE INDEX event_recovery_unplaced ON event (location_id) WHERE recovery_unplaced IS NOT NULL",
    `CREATE TABLE pending_push (event_id ${text} NOT NULL PRIMARY KEY, created_at ${integer} NOT NULL)${strict}`,
  ];
}

export const RECOVERY_BATCHES: Migration = {
  version: 28,
  name: "recovery-batches",
  statements: { sqlite: statements(true), tsql: statements(false) },
};
