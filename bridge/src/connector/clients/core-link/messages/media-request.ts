import { z } from "zod";

const id = z.string().min(1).max(256);
/** Sent after `hello_ok`: this home can fetch the larger still for a service. An older core logs
 * the unknown message and keeps the session. */
export const SERVICE_STILL_CAPABLE = "service_still_capable";
export const mediaRequest = z.strictObject({
  requestId: z.uuid(),
  householdId: id,
  cameraId: id,
  eventId: id,
  kind: z.enum(["frame", "clip"]),
  hasSound: z.boolean(),
  /** Only sent to a home that announced `SERVICE_STILL_CAPABLE`. An older one drops the request. */
  variant: z.literal("service").optional(),
});
export const directRead = z.discriminatedUnion("operation", [
  z.strictObject({
    operation: z.literal("frame"),
    householdId: id,
    cameraId: id,
    fresh: z.boolean(),
    cacheOnly: z.boolean().optional(),
    maxAge: z.int().nonnegative().optional(),
    batteryCap: z.int().min(0).max(1000),
  }),
  z.strictObject({
    operation: z.literal("burst"),
    householdId: id,
    cameraId: id,
    count: z.int().min(5).max(8),
    batteryCap: z.int().min(0).max(1000),
  }),
  z.strictObject({
    operation: z.literal("clip"),
    householdId: id,
    cameraId: id,
    seconds: z.int().min(1).max(30),
    sound: z.boolean(),
    batteryCap: z.int().min(0).max(1000),
  }),
  z.strictObject({
    operation: z.literal("event_clip"),
    householdId: id,
    cameraId: id,
    eventId: id,
    sound: z.boolean(),
  }),
  z.strictObject({
    operation: z.literal("history"),
    householdId: id,
    cameraId: id.optional(),
    from: z.int(),
    to: z.int(),
    phase: z.enum(["camera", "alarm"]),
    page: z.string().max(512).optional(),
  }),
]);
export const directRequest = z.strictObject({
  requestId: z.uuid(),
  read: directRead,
});
export type DirectRead = z.infer<typeof directRead>;
export type MediaRequest = z.infer<typeof mediaRequest>;
export const mediaCancel = mediaRequest.pick({ requestId: true });
