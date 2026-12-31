// The core's schema, in order (DS3): Azure SQL in mode H, the same schema in one SQLite file in
// mode A. A new migration goes at the end; a released one is never edited or removed.
import { ITERATION_001_SCHEMA } from "./0001-iteration-001-schema.ts";
import { CONNECTOR_ENROLLMENT_CODE } from "./0002-connector-enrollment-code.ts";
import { ONE_PENDING_ENROLLMENT } from "./0003-one-pending-enrollment.ts";
import { STATE_SOURCE } from "./0004-state-source.ts";
import { SNAPSHOT_ORDER } from "./0005-snapshot-order.ts";
import { MOTION_SINCE } from "./0006-motion-since.ts";
import { EVENT_LOG_AND_AUDIT } from "./0007-event-log-and-audit.ts";
import { WEBHOOK_SUBSCRIPTIONS } from "./0008-webhook-subscriptions.ts";
import { EVENT_CURSORS } from "./0009-event-cursors.ts";
import { RECOVERY_HEALTH } from "./0010-recovery-health.ts";
import { EVENT_MEDIA } from "./0011-event-media.ts";
import { MEDIA_HANDOFF } from "./0012-media-handoff.ts";
import { MEDIA_AUDIT_CONTEXT } from "./0013-media-audit-context.ts";
import { CAMERA_PERSON_EVENTS } from "./0014-camera-person-events.ts";
import { OWNER_MEDIA_CHANGES } from "./0015-owner-media-changes.ts";
import { CAMERA_APPROVAL_IDENTITY } from "./0016-camera-approval-identity.ts";
import { CAMERA_APPROVAL_REVISION } from "./0017-camera-approval-revision.ts";
import { MEDIA_DENIAL_REASON } from "./0018-media-denial-reason.ts";
import { OWNER_MEDIA_BATTERY_CAP } from "./0019-owner-media-battery-cap.ts";
import { AUDIT_INTEGRITY } from "./0025-audit-integrity.ts";
import { AUDIT_RESUME } from "./0027-audit-resume.ts";
import { AUDIT_RESTART } from "./0031-audit-restart.ts";
import { PUSH_OWNERSHIP } from "./0030-push-ownership.ts";
import { EXTERNAL_SERVICES } from "./0029-external-services.ts";
import { RECOVERY_BATCHES } from "./0028-recovery-batches.ts";
import { AUDIT_COPY_GAP } from "./0026-audit-copy-gap.ts";
import { OWNER_CONTROLS } from "./0024-owner-controls.ts";
import { ARM_NOTICES } from "./0023-arm-notices.ts";
import { CONTROL_RECEIPTS } from "./0022-control-receipts.ts";
import { ARM_OWNER_DECISIONS } from "./0021-arm-owner-decisions.ts";
import { CONTROL_COMMANDS } from "./0020-control-commands.ts";
import type { Migration } from "./migration.ts";

export const CORE_MIGRATIONS: readonly Migration[] = [
  ITERATION_001_SCHEMA,
  CONNECTOR_ENROLLMENT_CODE,
  ONE_PENDING_ENROLLMENT,
  STATE_SOURCE,
  SNAPSHOT_ORDER,
  MOTION_SINCE,
  EVENT_LOG_AND_AUDIT,
  WEBHOOK_SUBSCRIPTIONS,
  EVENT_CURSORS,
  RECOVERY_HEALTH,
  EVENT_MEDIA,
  MEDIA_HANDOFF,
  MEDIA_AUDIT_CONTEXT,
  CAMERA_PERSON_EVENTS,
  OWNER_MEDIA_CHANGES,
  CAMERA_APPROVAL_IDENTITY,
  CAMERA_APPROVAL_REVISION,
  MEDIA_DENIAL_REASON,
  OWNER_MEDIA_BATTERY_CAP,
  CONTROL_COMMANDS,
  ARM_OWNER_DECISIONS,
  CONTROL_RECEIPTS,
  ARM_NOTICES,
  OWNER_CONTROLS,
  AUDIT_INTEGRITY,
  AUDIT_COPY_GAP,
  AUDIT_RESUME,
  RECOVERY_BATCHES,
  EXTERNAL_SERVICES,
  PUSH_OWNERSHIP,
  AUDIT_RESTART,
];
