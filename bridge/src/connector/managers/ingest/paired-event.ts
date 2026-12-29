// The bridge's event for a paired camera's press or motion, from Ring's signed callback or, after
// an outage, from its recording history (iteration 005, R02; FR-046).
import { formatUtc } from "../../../utilities/clock/index.ts";
import type { NormalizedEvent } from "../../engines/normalize/index.ts";
import type { CameraPair } from "../../access/ring-partner/index.ts";
import type { RingDevice } from "../../access/ring-adapter/index.ts";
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

/** A paired camera as the home lists it now. */
export interface PairedCamera extends RingDevice {
  readonly type: "camera" | "doorbell";
}

/**
 * The paired camera, or `undefined` while the home does not list it where it was paired. That can
 * pass, for example when a read of the home was incomplete, so nothing may be dropped for it.
 */
export function pairedCamera(
  view: HomeView | undefined,
  pair: CameraPair,
): PairedCamera | undefined {
  const device = view?.device(pair.deviceId);
  if (
    !device ||
    !view?.location(pair.locationId) ||
    device.location_id !== pair.locationId ||
    (device.type !== "camera" && device.type !== "doorbell")
  )
    return undefined;
  return { ...device, type: device.type };
}

export function pairedEvent(
  device: PairedCamera,
  evidence: PairedEvidence,
): NormalizedEvent {
  const { kind, subType, recording } = evidence;
  const summary = summaryOf(device.name, evidence);
  return {
    event_id: evidence.eventId,
    location_id: device.location_id,
    device_id: device.device_id,
    device_type: device.type,
    name: device.name,
    occurred_at: evidence.at,
    kind: kind === "ding" ? "doorbell.ding" : "motion",
    // Left out when Ring did not say, because then nobody ruled a person out (K11).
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
    // An estimated time says the same to the core already.
    ...(kind === "motion" &&
      subType === undefined &&
      !recording && { data: { person_unknown: true } }),
  };
}

function summaryOf(name: string, { kind, subType }: PairedEvidence): string {
  if (kind === "ding") return `The doorbell ${name} was pressed.`;
  return subType === PERSON
    ? `A person was seen by ${name}.`
    : `Motion at ${name}.`;
}
