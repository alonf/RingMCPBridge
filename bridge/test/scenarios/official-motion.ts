// One motion as Ring's official history answers it, read by the bridge's own reader. So a test of
// what follows starts from Ring's row, not from what the reader is thought to make of it.
import type { RecordingRead } from "../../src/connector/access/ring-partner/index.ts";
import { readRecordings } from "../../src/connector/access/ring-partner/recording-history.ts";

const DEVICE_ID = "ring-cam";
const LENGTH_MS = 20_000;

/** Reads a motion that began then, to which Ring gave this subtype. */
export function officialMotion(
  startedAt: number,
  subType: string,
): Promise<RecordingRead> {
  const row = {
    type: "history-events",
    id: "motion",
    attributes: {
      event_type: "motion",
      start: startedAt,
      end: startedAt + LENGTH_MS,
      sub_type: subType,
    },
    relationships: { source: { data: { type: "devices", id: DEVICE_ID } } },
  };
  const history = {
    api: "https://ring.test",
    deviceId: DEVICE_ID,
    kind: "motion" as const,
    since: startedAt,
  };
  return readRecordings(history, () =>
    Promise.resolve(Response.json({ data: [row] })),
  );
}
