import type { Migration } from "./migration.ts";

function table(sqlite: boolean) {
  const id = sqlite ? "TEXT" : "VARCHAR(36)";
  const text = sqlite
    ? "TEXT"
    : "NVARCHAR(400) COLLATE Latin1_General_100_BIN2";
  const timestamp = sqlite ? "INTEGER" : "BIGINT";
  return [
    `CREATE TABLE control_command (command_id ${id} NOT NULL PRIMARY KEY, client_id ${text} NOT NULL, owner_id ${text} NOT NULL, location_id ${text} NOT NULL, action ${text} NOT NULL, outcome ${text} NOT NULL, prepared_at ${timestamp} NOT NULL, updated_at ${timestamp} NOT NULL)${sqlite ? " STRICT" : ""}`,
  ];
}
export const CONTROL_COMMANDS: Migration = {
  version: 20,
  name: "control-commands",
  statements: { sqlite: table(true), tsql: table(false) },
};
