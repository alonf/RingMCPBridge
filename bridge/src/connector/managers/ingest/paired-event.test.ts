// What a paired camera's event says about a person (iteration 005, R02; K11).
import { expect, it } from "vitest";
import { pairedEvent } from "./paired-event.ts";
import type { PairedCamera } from "./paired-event.ts";

const CAMERA: PairedCamera = {
  ...{ location_id: "home", device_id: "42", name: "Front door" },
  ...{ type: "doorbell", power_mode: "wired", online: true, state: {} },
};
const about = (kind: "ding" | "motion", subType?: string) => {
  const evidence = { eventId: "e", kind, at: 1_000, subType };
  const { person, data } = pairedEvent(CAMERA, evidence);
  return { person, data };
};

it("marks a signed motion for which Ring named no subtype, and nothing else", () => {
  const data = { person_unknown: true };
  expect(about("motion")).toEqual({ person: undefined, data });
  expect(about("motion", "human")).toEqual({ person: true, data: undefined });
  expect(about("motion", "other")).toEqual({ person: false, data: undefined });
  expect(about("ding")).toEqual({ person: undefined, data: undefined });
});
