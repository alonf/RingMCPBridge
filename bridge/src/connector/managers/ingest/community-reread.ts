// From where one camera's community history is read (iteration 005, RW). Ring lists some events
// late, so a read goes back before the last one. That must tell nothing that a read which only goes
// forward would not tell, unless Ring listed it late: so it never goes back past a change of the
// camera's household, pairing or rules, and what was seen before is known by its kind and Ring ID, not by
// its label. The reads that Recovery adds between two regular ones never move the place, and after such
// a change they tell nothing: a press that was dropped before it may still be ahead of the place.
import { createHash } from "node:crypto";
import type { CameraReread } from "../../access/outbox-store/index.ts";
import type { CameraHousehold } from "../../access/ring-adapter/index.ts";
import type { CameraPair } from "../../access/ring-partner/index.ts";
import { ruleSource } from "../../../utilities/config/index.ts";
import type { EventRule } from "../../../utilities/config/index.ts";

/**
 * How much of what was read already is read again [P]. Reads come every hour, so a press that Ring
 * lists up to an hour late is still found.
 */
export const COMMUNITY_OVERLAP_MS = 60 * 60_000;

/** One read of a camera, and what the reads after it may go back to. */
export interface RereadPlan {
  readonly from: number;
  readonly settings: string;
  readonly since: number;
  /** A regular read finished under these settings, and nothing changed them since. */
  readonly isSame: boolean;
}

export function planReread(read: {
  readonly now: number;
  /** When this home began to track Ring's history. */
  readonly mark: number;
  /** The end of the camera's last complete read. */
  readonly checkpoint: number | undefined;
  readonly settings: string;
  readonly saved: CameraReread | undefined;
}): RereadPlan {
  const { now, mark, checkpoint, settings, saved } = read;
  // A camera that no regular read finished may have been skipped because of a rule. So the reads
  // after its first one go back no further than that one.
  if (checkpoint === undefined)
    return { from: mark, settings, since: now, isSame: false };
  // Another release may have read since, or the settings changed: then nothing before is certain.
  const isSame = saved?.settings === settings && saved.readTo === checkpoint;
  if (!isSame) return { from: checkpoint, settings, since: now, isSame };
  const { since } = saved;
  const from = Math.max(since, checkpoint - COMMUNITY_OVERLAP_MS);
  return { from, settings, since, isSame };
}

/**
 * The camera's household, pairing and rules as one value. They hold private IDs, so only a hash is
 * kept.
 */
export function cameraSettings(
  camera: { readonly id: string; readonly household: CameraHousehold },
  pairs: readonly CameraPair[],
  rules: readonly EventRule[] = [],
): string {
  const { id, household } = camera;
  const own = [
    { household: [household.location_id, household.ownership ?? "owned"] },
    ...pairs.filter((pair) => pair.deviceId === id),
    ...rules.filter((rule) => ruleSource(rule) === "camera:" + id),
  ].map((setting) => JSON.stringify(setting));
  return createHash("sha256").update(own.sort().join("\n")).digest("hex");
}
