import type { Migration } from "./migration.ts";

// Restart of the event audit chain (iteration 006, R01). Both changes are additive: the release
// before never touches the column or the table.
// - `head_seq`: the number of the last protected entry. No released core has written a protected
//   chain without it, so there is nothing to fill in.
// - `audit_section`: a part of the chain that an older version may have changed, kept until the
//   monitor has checked it. `notice_seq` is the number of the restart's entry in `audit-1y`.
function statements(sqlite: boolean): string[] {
  const integer = sqlite ? "INTEGER" : "BIGINT";
  const chain = sqlite
    ? "TEXT"
    : "NVARCHAR(32) COLLATE Latin1_General_100_BIN2";
  const hash = sqlite ? "TEXT" : "VARCHAR(64)";
  const state = sqlite ? "TEXT" : "VARCHAR(16)";
  const strict = sqlite ? " STRICT" : "";
  return [
    `ALTER TABLE audit_chain ADD head_seq ${integer} NULL`,
    `CREATE TABLE audit_section (
      chain ${chain} NOT NULL,
      last_seq ${integer} NOT NULL,
      base_seq ${integer} NOT NULL,
      base_hash ${hash} NULL,
      head_seq ${integer} NULL,
      head_hash ${hash} NULL,
      head_day ${integer} NULL,
      state ${state} NOT NULL,
      restarted_at ${integer} NOT NULL,
      notice_seq ${integer} NOT NULL,
      CONSTRAINT audit_section_pk PRIMARY KEY (chain, last_seq)
    )${strict}`,
  ];
}

export const AUDIT_RESTART: Migration = {
  version: 31,
  name: "audit-restart",
  statements: { sqlite: statements(true), tsql: statements(false) },
};
