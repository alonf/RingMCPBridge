import type { Migration } from "./migration.ts";

function columns(text: string, time: string) {
  // Prior rows predate automatic arming. Leave their new fields null.
  const fields: readonly [string, string][] = [
    ["execution_mode", text],
    ["advance_notice", text],
    ["outcome_notice", text],
    ["advance_notice_at", time],
    ["outcome_notice_at", time],
  ];
  return fields.map(
    ([name, type]) =>
      "ALTER TABLE control_command ADD " + name + " " + type + " NULL",
  );
}

export const ARM_NOTICES: Migration = {
  version: 23,
  name: "arm-notices",
  statements: {
    sqlite: columns("TEXT", "INTEGER"),
    tsql: columns("VARCHAR(16)", "BIGINT"),
  },
};
