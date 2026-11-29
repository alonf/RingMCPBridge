import { z } from "zod";
import { toolDescription } from "./untrusted.ts";
import { replyEnvelope } from "./envelopes.ts";
const deviceId = z.string().min(1).max(128);
const identity = { device_id: deviceId, media_id: z.string() };
export const frameTool = {
  name: "get_frame" as const,
  scope: "media" as const,
  description: toolDescription(
    "Read a camera snapshot with capture time and age. Request fresh explicitly or specify the oldest acceptable cached frame.",
  ),
  input: z.strictObject({
    device_id: deviceId,
    max_age_s: z.int().nonnegative().optional(),
    fresh: z.boolean().optional(),
  }),
  reply: replyEnvelope(
    z.object({
      ...identity,
      source: z.enum(["forced", "cached", "event", "live"]),
      age_s: z.int().nonnegative(),
    }),
    "Camera snapshot.",
  ),
};
export const burstTool = {
  name: "get_burst" as const,
  scope: "media" as const,
  description: toolDescription(
    "Take five to eight frames in a single finite camera session.",
  ),
  input: z.strictObject({
    device_id: deviceId,
    count: z.int().min(5).max(8).optional(),
  }),
  reply: replyEnvelope(
    z.object({
      ...identity,
      frames: z.array(z.object({ media_id: z.string(), offset_ms: z.int() })),
    }),
    "Camera burst.",
  ),
};
export const clipTool = {
  name: "get_clip" as const,
  scope: "media" as const,
  description: toolDescription(
    "Fetch a recorded event clip by event_id, or capture 1 to 30 seconds with device_id and seconds. Returns private authenticated playback and key frames.",
  ),
  input: z.strictObject({
    device_id: deviceId.optional(),
    event_id: z.string().min(1).max(128).optional(),
    seconds: z.int().min(1).max(30).optional(),
  }),
  reply: replyEnvelope(
    z.object({
      ...identity,
      uri: z.url(),
      browser_playback_url: z
        .url()
        .optional()
        .describe("Browser playback: open the exact MP4 after owner sign-in."),
      duration_s: z.number(),
      mime_type: z.literal("video/mp4"),
      has_sound: z.boolean(),
      key_frame_count: z.int(),
    }),
    "Finite clip.",
  ),
};
