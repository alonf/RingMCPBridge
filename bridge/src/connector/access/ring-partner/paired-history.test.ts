// What a paired camera's link gives a recovery read (iteration 005, R02; K6, K7).
import { expect, it } from "vitest";
import { formatUtc } from "../../../utilities/clock/index.ts";
import type { PairedReference } from "./links.ts";
import { pairedHistory } from "./paired-history.ts";

const PAIRED_AT = Date.UTC(2026, 11, 7, 9, 0, 0);
const PAIR = {
  accountId: "account",
  ringHouseholdId: "ring-home",
  ringDeviceId: "ring-cam",
  locationId: "home",
  deviceId: "42",
  activeFrom: formatUtc(PAIRED_AT),
};

function saved(eventId: string, time: number): PairedReference {
  return {
    ...{ account: "account", householdId: "ring-home", deviceId: "ring-cam" },
    ...{ eventId, kind: "ding", time, endedAt: time + 20_000, components: [] },
    ...{ identity: undefined, source: "history" },
  };
}

it("gives a saved recording from before the pairing too, so that a later start cannot hide it, but never such a callback", async () => {
  const references = [
    saved("before", PAIRED_AT - 5_000),
    saved("after", PAIRED_AT + 5_000),
  ];
  const since = (from: number) => references.filter(({ time }) => time >= from);
  const link = await pairedHistory({
    grant: () =>
      Promise.resolve({ access: "token", linkedAt: 0, isCurrent: () => true }),
    ring: {
      recordings: () => Promise.reject(new Error("Not asked here.")),
      currentCameraHousehold: () => Promise.resolve("ring-home"),
    },
    store: {
      callbacksSince: (_account, from) =>
        since(from).map((reference) => ({
          eventId: reference.eventId,
          reference,
        })),
      saveHistoryRecording: () => undefined,
      historySince: (_account, from) => since(from),
    },
  })(PAIR, new AbortController().signal);
  const from = PAIRED_AT - 60_000;
  expect(
    link?.remembered("ding", from).map(({ sourceId }) => sourceId),
  ).toEqual(["before", "after"]);
  expect(link?.callbacks(from).map(({ eventId }) => eventId)).toEqual([
    "after",
  ]);
});
