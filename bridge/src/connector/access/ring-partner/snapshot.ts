import { mediaLocation } from "./media-location.ts";
import { z } from "zod";
import { stillSizes } from "./still-size.ts";
import type { StillSize } from "./still-size.ts";

const DAY_MS = 86_400_000;
export const HTTP_BAD_REQUEST = 400;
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
      // Only a hint for the still's size. An unexpected shape must not fail a request.
      video: z.unknown().optional(),
    }),
  }),
});
const isLens = (component: { readonly component_type: string }) =>
  component.component_type === "lens";
type Capabilities = z.infer<typeof capabilities>["data"]["attributes"];

/** What `stillSizes` needs from a camera's capabilities. */
export function describedVideo({ video, components }: Capabilities) {
  const firstLens = components?.items.find(isLens)?.component_id;
  return { video, ...(firstLens !== undefined && { firstLens }) };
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
  const camera = capabilities.parse(await info.json()).data.attributes;
  const { components } = camera;
  const lens = components?.items.find(isLens);
  if (components && !lens)
    throw new SnapshotError(
      "Ring did not identify a camera lens for this device.",
    );
  const ask = (resolution: StillSize | undefined) =>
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
  const [size, smaller] = stillSizes(
    describedVideo(camera),
    lens?.component_id,
    "agent",
  );
  let result = await ask(size);
  if (result.status === HTTP_BAD_REQUEST && smaller)
    result = await ask(smaller);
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
