import type { Migration } from "./migration.ts";

// Only a per-chain sequence number survives expiry, never the expired audit payload.
export const AUDIT_COPY_GAP: Migration = {
  version: 26,
  name: "audit-copy-gap",
  statements: {
    sqlite: ["ALTER TABLE audit_chain ADD copy_gap_seq INTEGER NULL"],
    tsql: ["ALTER TABLE audit_chain ADD copy_gap_seq BIGINT NULL"],
  },
};
