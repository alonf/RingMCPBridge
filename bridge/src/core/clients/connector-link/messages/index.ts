// Connector Link's link messages (CP-09): what the home sends the core, declared by its receiver
// (CD4). A second, narrow entry point beside Connector Link's own, so the home can import these
// declarations without reaching the core's components. It exports schemas, types and the
// reader, and imports only zod and the Link transport.

export {
  partnerResult,
  partnerReply,
  type PartnerResult,
} from "./partner-reply.ts";
export {
  directResult,
  type DirectResult,
  mediaCapable,
  mediaHeader,
  mediaReply,
  MEDIA_CHUNK_BYTES,
  MAX_MEDIA_TRANSFER_BYTES,
  fitsDirectMediaReply,
  capturedFromCamera,
} from "./media-reply.ts";

/** The frame type names, and each message's schema and type. */
export {
  challengeResponseSchema,
  deviceEntrySchema,
  deviceStateSchema,
  enrollSchema,
  eventSchema,
  heartbeatSchema,
  helloSchema,
  HOME_MESSAGE_TYPES,
  inventoryLocationSchema,
  inventorySchema,
  MAX_ENROLLMENT_CODE_LENGTH,
  readHomeMessage,
} from "./home-messages.ts";
export type {
  ChallengeResponseMessage,
  DeviceEntry,
  DeviceStateMessage,
  EnrollMessage,
  EventMessage,
  HeartbeatMessage,
  HelloMessage,
  HomeMessage,
  InventoryLocation,
  InventoryMessage,
} from "./home-messages.ts";
