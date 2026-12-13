import type { Migration } from "./migration.ts";

function columns(hash: string, num: string) {
  return [
    ...["prev_hash", "entry_hash"].map(
      (c) => "ALTER TABLE audit_entry ADD " + c + " " + hash + " NULL",
    ),
    ...["head_hash", "base_hash"].map(
      (c) => "ALTER TABLE audit_chain ADD " + c + " " + hash + " NULL",
    ),
    ...["base_seq", "copied_seq"].map(
      (c) => "ALTER TABLE audit_chain ADD " + c + " " + num + " NULL",
    ),
    "ALTER TABLE audit_chain ADD last_day " + num + " NULL",
    "ALTER TABLE audit_chain ADD next_byte " + num + " NULL",
    "ALTER TABLE audit_entry ADD archive_day " + num + " NULL",
    "ALTER TABLE audit_entry ADD archive_byte " + num + " NULL",
  ];
}
export const AUDIT_INTEGRITY: Migration = {
  version: 25,
  name: "audit-integrity",
  statements: {
    sqlite: columns("TEXT", "INTEGER"),
    tsql: columns("VARCHAR(64)", "BIGINT"),
  },
};
