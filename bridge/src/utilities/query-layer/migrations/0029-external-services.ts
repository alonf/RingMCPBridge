import type { Migration } from "./migration.ts";

// Iteration 005, I01 (K17): when the owner marked a receiver as an external service, which may get
// larger event photos. Null means an agent. The release before ignores the nullable column.
export const EXTERNAL_SERVICES: Migration = {
  version: 29,
  name: "external-services",
  statements: {
    sqlite: ["ALTER TABLE agent ADD external_service_at INTEGER NULL"],
    tsql: ["ALTER TABLE agent ADD external_service_at BIGINT NULL"],
  },
};
