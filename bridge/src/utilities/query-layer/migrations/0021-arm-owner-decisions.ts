import type { Migration } from "./migration.ts";

function statements(sqlite: boolean) {
  const id = sqlite ? "TEXT" : "VARCHAR(36)";
  const label = sqlite
    ? "TEXT"
    : "NVARCHAR(400) COLLATE Latin1_General_100_BIN2";
  const ms = sqlite ? "INTEGER" : "BIGINT";
  return [
    `CREATE TABLE arm_owner_decision (command_id ${id} NOT NULL PRIMARY KEY, owner_id ${label} NOT NULL, client_id ${label} NOT NULL, location_id ${label} NOT NULL, source_mode ${label} NOT NULL, action ${label} NOT NULL, expires_at ${ms} NOT NULL, decision ${label} NOT NULL)${sqlite ? " STRICT" : ""}`,
    "CREATE INDEX arm_owner_decision_expiry ON arm_owner_decision (expires_at)",
  ];
}

export const ARM_OWNER_DECISIONS: Migration = {
  version: 21,
  name: "arm-owner-decisions",
  statements: { sqlite: statements(true), tsql: statements(false) },
};
