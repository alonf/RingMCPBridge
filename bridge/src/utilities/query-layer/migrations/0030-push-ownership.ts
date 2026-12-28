import type { Migration } from "./migration.ts";

// Iteration 005, RW: who owned the household when a kept push was made. The household can change
// hands before the push is resumed, and the push keeps its first owner. Null counts as owned. The
// release before has no such table.
export const PUSH_OWNERSHIP: Migration = {
  version: 30,
  name: "push-ownership",
  statements: {
    sqlite: ["ALTER TABLE pending_push ADD ownership TEXT NULL"],
    tsql: [
      "ALTER TABLE pending_push ADD ownership NVARCHAR(16) COLLATE Latin1_General_100_BIN2 NULL",
    ],
  },
};
