// The bridge's event for a paired camera's press or motion, from Ring's signed callback or, after
// an outage, from its recording history (iteration 005, R02; FR-046).
import { formatUtc } from "../../../utilities/clock/index.ts";
import type { NormalizedEvent } from "../../engines/normalize/index.ts";
import type { CameraPair } from "../../access/ring-partner/index.ts";
import type { HomeView } from "./home-view.ts";

/** What Ring said about the press or motion. */
export interface PairedEvidence {
  readonly eventId: string;
  readonly kind: "ding" | "motion";
  /** The exact time, or the recording's start when only that is known. */
  readonly at: number;
  readonly subType?: string | undefined;
  /** The recording's interval, when the exact time is not known. */
  readonly recording?: { readonly startedAt: number; readonly endedAt: number };
}

const PERSON = "human";

/** The event, or `undefined` when the home no longer has the camera where it was paired. */
export function pairedEvent(
  view: HomeView,
  pair: CameraPair,
  evidence: PairedEvidence,
): NormalizedEvent | undefined {
  const device = view.device(pair.deviceId);
  const location = view.location(pair.locationId);
  if (
    !location ||
    device?.location_id !== pair.locationId ||
    (device.type !== "camera" && device.type !== "doorbell")
  )
    return undefined;
  const { kind, subType, recording } = evidence;
  const summary = summaryOf(device.name, evidence);
  return {
    event_id: evidence.eventId,
    location_id: location.location_id,
    device_id: device.device_id,
    device_type: device.type,
    name: device.name,
    occurred_at: evidence.at,
    kind: kind === "ding" ? "doorbell.ding" : "motion",
    // Left out when Ring did not say: the core then knows that nobody ruled a person out (K11).
    ...(kind === "motion" &&
      subType !== undefined && { person: subType === PERSON }),
    summary: recording ? `${summary} (time estimated)` : summary,
    ...(recording && {
      data: {
        recording: {
          started_at: formatUtc(recording.startedAt),
          ended_at: formatUtc(recording.endedAt),
        },
      },
    }),
  };
}

function summaryOf(name: string, { kind, subType }: PairedEvidence): string {
  if (kind === "ding") return `The doorbell ${name} was pressed.`;
  return subType === PERSON
    ? `A person was seen by ${name}.`
    : `Motion at ${name}.`;
}
