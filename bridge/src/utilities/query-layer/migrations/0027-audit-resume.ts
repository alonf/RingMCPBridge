import type { Migration } from "./migration.ts";

function columns(type: string) {
  return [
    "resume_day",
    "resume_shift",
    "resume_seq",
    "copied_day",
    "copied_bytes",
  ].map(
    (column) => "ALTER TABLE audit_chain ADD " + column + " " + type + " NULL",
  );
}

export const AUDIT_RESUME: Migration = {
  version: 27,
  name: "audit-resume",
  statements: { sqlite: columns("INTEGER"), tsql: columns("BIGINT") },
};
