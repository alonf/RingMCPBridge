import { mediaLocation } from "./media-location.ts";
import { z } from "zod";

const DAY_MS = 86_400_000;
const MAX_BYTES = 8 * 1024 * 1024;
export const capabilities = z.object({
  data: z.object({
    attributes: z.object({
      components: z
        .object({
          items: z
            .array(
              z.object({
                component_id: z.string().min(1),
                component_type: z.string(),
              }),
            )
            .min(1),
        })
        .optional(),
      // Only a hint for the still size. An unexpected shape must not fail a request.
      video: z.unknown().optional(),
    }),
  }),
});

export interface StillSize {
  width: number;
  height: number;
}
/** The size every still used before the camera's own ratio was read. */
export const LEGACY_STILL: StillSize = { width: 1280, height: 720 };
/** Ring accepts a still of at most 1920 by 1080. */
const MAX_STILL: StillSize = { width: 1920, height: 1080 };

/**
 * The largest still Ring accepts in the camera's own aspect ratio. A fixed 16:9
 * request made Ring squeeze a square doorbell frame and gave every other camera
 * fewer pixels than it records.
 */
export function stillSize(video: unknown, lens?: string): StillSize {
  const blocks: unknown[] = Array.isArray(video) ? video : [video];
  const described = blocks.filter(
    (block): block is Record<string, unknown> =>
      typeof block === "object" && block !== null,
  );
  // A multi-camera device can describe each module separately.
  const block =
    described.find(
      (item) => lens !== undefined && item.component_id === lens,
    ) ??
    described.find((item) => item.component_id === undefined) ??
    (described.length === 1 ? described[0] : undefined);
  const ratio = /^([1-9]\d{0,3}):([1-9]\d{0,3})$/.exec(
    typeof block?.ratio === "string" ? block.ratio : "",
  );
  if (!ratio) return LEGACY_STILL;
  const across = Number(ratio[1]);
  const up = Number(ratio[2]);
  return across * MAX_STILL.height >= up * MAX_STILL.width
    ? {
        width: MAX_STILL.width,
        height: Math.max(1, Math.round((MAX_STILL.width * up) / across)),
      }
    : {
        width: Math.max(1, Math.round((MAX_STILL.height * across) / up)),
        height: MAX_STILL.height,
      };
}

export interface Snapshot {
  jpeg: Buffer;
  time: string;
}

export class SnapshotError extends Error {}

type SnapshotStep =
  | "reading camera capabilities"
  | "requesting a snapshot"
  | "downloading the JPEG";

function checkStatus(status: number, step: SnapshotStep) {
  if (status >= 400) console.warn("Ring snapshot HTTP", status, "while", step);
  if (step !== "reading camera capabilities" && status === 416)
    throw new SnapshotError("Ring found no image in the requested time range.");
  if (step !== "reading camera capabilities" && status === 425)
    throw new SnapshotError(
      "Ring is still processing the image. Try again shortly.",
    );
  if (status >= 400)
    throw new SnapshotError(
      "Ring returned HTTP " + String(status) + " while " + step + ".",
    );
}

export async function readJpeg(response: Response) {
  if (
    response.headers.get("content-type")?.split(";")[0] !== "image/jpeg" ||
    !response.body
  )
    throw new SnapshotError("Ring did not return a JPEG.");
  const reader: ReadableStreamDefaultReader<Uint8Array> =
    response.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new SnapshotError("The JPEG exceeded the pilot download limit.");
    }
    parts.push(value);
  }
  const jpeg = Buffer.concat(parts, size);
  if (
    jpeg[0] !== 0xff ||
    jpeg[1] !== 0xd8 ||
    jpeg.at(-2) !== 0xff ||
    jpeg.at(-1) !== 0xd9
  )
    throw new SnapshotError("Ring returned an incomplete JPEG.");
  return jpeg;
}

/** Fetch an existing image for a device that belongs to the linked inventory. */
export async function downloadSnapshot(
  deviceUrl: string,
  request: (url: string, init: RequestInit) => Promise<Response>,
  token: string,
  send: typeof fetch,
  end: number,
  linkedAt: number,
): Promise<Snapshot> {
  const start = Math.max(end - DAY_MS, linkedAt);
  if (start >= end)
    throw new SnapshotError(
      "The camera was just linked. Try again shortly for a post-link snapshot.",
    );
  const headers = {
    authorization: "Bearer " + token,
    "content-type": "application/json",
  };
  const info = await request(deviceUrl + "/capabilities", { headers });
  checkStatus(info.status, "reading camera capabilities");
  const { components, video } = capabilities.parse(await info.json()).data
    .attributes;
  const lens = components?.items.find((item) => item.component_type === "lens");
  if (components && !lens)
    throw new SnapshotError(
      "Ring did not identify a camera lens for this device.",
    );
  const ask = (resolution: StillSize) =>
    request(deviceUrl + "/media/image/download", {
      method: "POST",
      headers,
      body: JSON.stringify({
        type: "latest_in_range",
        start_timestamp: start,
        end_timestamp: end,
        image_options: { format: "jpeg", resolution },
        ...(lens && { components: [{ component_id: lens.component_id }] }),
      }),
    });
  const size = stillSize(video, lens?.component_id);
  let result = await ask(size);
  // A camera that refuses its own ratio still gets the size that worked before.
  if (result.status === 400 && size !== LEGACY_STILL)
    result = await ask(LEGACY_STILL);
  checkStatus(result.status, "requesting a snapshot");
  let media = result;
  if (result.status === 303) {
    const location = mediaLocation(result.headers.get("location"));
    if (!location)
      throw new SnapshotError("Ring returned an invalid media location.");
    // Only the signed URL from Ring goes to its download service.
    media = await send(location, {
      method: "GET",
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
  }
  checkStatus(media.status, "downloading the JPEG");
  if (media.status !== 200)
    throw new SnapshotError("Unexpected Ring media response.");
  const timestamp = Number(media.headers.get("X-Media-Timestamp"));
  if (!Number.isSafeInteger(timestamp) || timestamp < start || timestamp > end)
    throw new SnapshotError(
      "Ring did not return a capture time in the requested window.",
    );
  return {
    time: new Date(timestamp).toISOString(),
    jpeg: await readJpeg(media),
  };
}
