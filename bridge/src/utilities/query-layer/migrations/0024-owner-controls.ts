import type { Migration } from "./migration.ts";

// A seed refresh updates the configured scope ceiling but cannot undo an owner's opt-out.
export const OWNER_CONTROLS: Migration = {
  version: 24,
  name: "owner-controls",
  statements: {
    sqlite: ["ALTER TABLE agent ADD control_disabled_at INTEGER NULL"],
    tsql: ["ALTER TABLE agent ADD control_disabled_at BIGINT NULL"],
  },
};
