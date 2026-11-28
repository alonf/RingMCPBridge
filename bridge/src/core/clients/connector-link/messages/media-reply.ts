import { z } from "zod";

export const MEDIA_CHUNK_BYTES = 32 * 1024;
export const historyEntry = z.object({
  id: z.string().min(1).max(256),
  at: z.int(),
  kind: z.string().max(128),
  summary: z.string().max(1000),
  device_id: z.string().max(256).optional(),
});
export const directResult = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("media"),
    capturedAt: z.int(),
    source: z.enum(["cached", "forced", "live", "event"]),
    frames: z
      .array(
        z.object({
          jpeg: z.base64().max(1_400_000),
          offset_ms: z.int().nonnegative(),
        }),
      )
      .min(1)
      .max(8),
    clip: z.base64().max(32_000_000).optional(),
    duration: z.number().positive().optional(),
    hasSound: z.boolean().optional(),
  }),
  z.object({
    status: z.literal("history"),
    entries: z.array(historyEntry).max(200),
    next: z.string().max(512).optional(),
  }),
  z.object({
    status: z.literal("unavailable"),
    code: z.enum([
      "CONNECTOR_BUSY",
      "RING_REJECTED",
      "RATE_LIMITED",
      "BATTERY_GUARD",
      "SNAPSHOT_BLOCKED",
      "NOT_FOUND",
      "RING_UNAVAILABLE",
      "HOME_OFFLINE",
    ]),
    captureStarted: z.boolean().optional(),
    cachedAt: z.int().optional(),
  }),
]);
export type DirectResult = z.infer<typeof directResult>;
export const mediaCapable = z.strictObject({});
export const mediaHeader = z.strictObject({
  requestId: z.uuid(),
  offset: z.int().nonnegative(),
});
export const mediaReply = z.discriminatedUnion("status", [
  z.strictObject({
    requestId: z.uuid(),
    status: z.literal("start"),
    capturedAt: z.int().nonnegative(),
    length: z.int().positive(),
  }),
  z.strictObject({
    requestId: z.uuid(),
    status: z.enum(["busy", "pending", "missing", "failed", "complete"]),
  }),
]);
