// Core Link's link messages (CP-09): what the core sends the home, declared by its receiver
// (CD4). A second, narrow entry point beside Core Link's own, so the core can import these
// declarations without reaching the home's components; it exports schemas, types and the reader.

export {
  partnerOperation,
  partnerRequest,
  type PartnerOperation,
} from "./partner-request.ts";
export {
  directRequest,
  directRead,
  type DirectRead,
  mediaRequest,
  mediaCancel,
  SERVICE_STILL_CAPABILITY,
  type MediaRequest,
} from "./media-request.ts";

/** The frame type names, the close reasons, and each message's schema and type. */
export {
  ackSchema,
  challengeSchema,
  CORE_MESSAGE_TYPES,
  enrolledSchema,
  helloOkSchema,
  inventoryRequestSchema,
  LINK_CLOSE_REASONS,
  readCoreMessage,
} from "./core-messages.ts";
export type {
  AckMessage,
  ChallengeMessage,
  CoreMessage,
  EnrolledMessage,
  HelloOkMessage,
  InventoryRequestMessage,
} from "./core-messages.ts";
export { armCommand, armResult, RESULT_ACK_CAPABILITY } from "./arm-command.ts";
export type {
  ArmCommand,
  ArmOutcome,
  ExecuteArm,
  LightCommand,
  ControlCommand,
  ExecuteControl,
} from "./arm-command.ts";
