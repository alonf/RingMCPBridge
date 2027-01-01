import type { Migration } from "./migration.ts";

// Older commands have no authenticated connector binding and cannot acquire a receipt.
function columns(text: string, time: string) {
  const fields: readonly (readonly [string, string])[] = [
    ["connector_key_id", text],
    ["result_outcome", text],
    ["result_at", time],
    ["result_received_at", time],
  ];
  return fields.map(
    ([name, type]) =>
      "ALTER TABLE control_command ADD " + name + " " + type + " NULL",
  );
}
export const CONTROL_RECEIPTS: Migration = {
  version: 22,
  name: "control-receipts",
  statements: {
    sqlite: columns("TEXT", "INTEGER"),
    tsql: columns("VARCHAR(32) COLLATE Latin1_General_100_BIN2", "BIGINT"),
  },
};
