import { z } from "zod";

export interface StillSize {
  readonly width: number;
  readonly height: number;
}
/** Who the still is for. An external service may get a larger one (FR-016). */
export type StillVariant = "agent" | "service";

const LIMITS: Readonly<Record<StillVariant, StillSize>> = {
  agent: { width: 1280, height: 1080 },
  // The largest that Ring's image download documents.
  service: { width: 1920, height: 1080 },
};
/** What is asked when the proportions are unknown, and the limit after Ring refused a size. */
const SMALLER: StillSize = { width: 1280, height: 720 };
/** A ratio more extreme than this is taken for a mistake. */
const MAX_RATIO = 4;

const videoBlock = z.object({
  ratio: z.string().regex(/^[1-9]\d{0,3}:[1-9]\d{0,3}$/),
  // Ring gives no axis. Its examples, 1080 and 2160 at 16:9, are heights.
  max_resolution: z.number().int().positive().optional().catch(undefined),
  component_id: z.string().optional(),
});

function within(ratio: number, limit: StillSize): StillSize {
  const width = Math.min(limit.width, limit.height * ratio);
  return { width: Math.round(width), height: Math.round(width / ratio) };
}

/**
 * The sizes to ask Ring for, in order: the largest allowed in the lens's own proportions, then a
 * smaller one in case Ring refuses that. Ring describes one lens only, by name or else the first.
 */
export function stillSizes(
  described: { readonly video?: unknown; readonly firstLens?: string },
  lens: string | undefined,
  variant: StillVariant,
): readonly StillSize[] {
  const video = videoBlock.safeParse(described.video);
  if (!video.success) return [SMALLER];
  const { ratio: text, max_resolution, component_id } = video.data;
  if ((component_id ?? described.firstLens) !== lens) return [SMALLER];
  const [across = 1, up = 1] = text.split(":").map(Number);
  const ratio = across / up;
  if (ratio > MAX_RATIO || ratio < 1 / MAX_RATIO) return [SMALLER];
  const sizes = [LIMITS[variant], SMALLER].map((limit) =>
    within(ratio, {
      ...limit,
      height: Math.min(limit.height, max_resolution ?? limit.height),
    }),
  );
  const [largest, smaller] = sizes;
  return largest?.width === smaller?.width ? sizes.slice(1) : sizes;
}
