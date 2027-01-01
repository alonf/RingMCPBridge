// Audit (CP-11b, T046): one record per audited change, with identifiers only, written in the
// transaction of the change it records. Its only entry point (CD4).

/** The audit and the DTOs it declares. */
export {
  Audit,
  AuditError,
  EVENT_INGESTED,
  EVENTS_CHAIN,
  MAX_ENTRIES_PER_READ,
} from "./audit.ts";
export type {
  AuditOptions,
  EventIngestedEntry,
  IngestedEvent,
} from "./audit.ts";

export { readActivity, type ActivityFilter } from "./activity.ts";
export { recordOwnerMediaChange } from "./owner-media-change.ts";
export {
  recordAudit,
  verifyChain,
  IntegrityFailure,
  type AuditChange,
} from "./integrity.ts";
export { restartEventChain } from "./restart.ts";
export { AuditMonitor, type AuditArchive } from "./archive.ts";
