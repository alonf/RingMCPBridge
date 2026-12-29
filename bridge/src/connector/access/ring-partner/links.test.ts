// The sealed link file's references (iteration 005, R01; K1, K6): which Ring recording stands
// behind a bridge event, for media and for recovery after a restart.
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { recordingEventId } from "../../engines/normalize/index.ts";
import type { RecordingCallback } from "./camera-callback.ts";
import { historyEventId, PilotLinks } from "./links.ts";
import type { HistoryReference } from "./links.ts";

const NOW = Date.UTC(2026, 11, 7, 9, 0, 0);
const HOUR_MS = 3_600_000;
const ACCOUNT = "owner-account";
const HOUSEHOLD = "ring-household";
const PRESS: RecordingCallback = {
  account: ACCOUNT,
  deviceId: "ring-camera",
  eventId: "ring-event",
  kind: "ding",
  time: NOW,
  components: ["lens"],
};
const HISTORY: HistoryReference = {
  account: ACCOUNT,
  householdId: HOUSEHOLD,
  deviceId: "ring-camera",
  eventId: "ring-event",
  kind: "ding",
  time: NOW,
  endedAt: NOW + 2_000,
  linkedAt: NOW - HOUR_MS,
  lens: "left",
};

let folder: string;
let links: PilotLinks;

const LINK = {
  account: ACCOUNT,
  masked: "o***",
  access: "token",
  session: "session",
  linkedAt: NOW - HOUR_MS,
  tokenExpiry: NOW + HOUR_MS,
  sessionExpiry: NOW + HOUR_MS,
  expires: NOW + HOUR_MS,
};

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "links-"));
  links = new PilotLinks(join(folder, "links.sqlite"), "app", "secret");
  links.save(LINK);
});

afterEach(async () => {
  links.close();
  await rm(folder, { recursive: true, force: true });
});

function save(event: RecordingCallback): string {
  const { eventId, ...identity } = links.callbackIdentity(HOUSEHOLD, event);
  links.savePairedRecording(eventId, HOUSEHOLD, { ...event, ...identity });
  return eventId;
}

it("keeps the event id that earlier releases gave a callback", () => {
  expect(save(PRESS)).toBe(
    recordingEventId({ ...PRESS, householdId: HOUSEHOLD }),
  );
  expect(save(PRESS)).toBe(save({ ...PRESS }));
});

it("gives a motion its own event when Ring uses the press's id for it", () => {
  const press = save(PRESS);
  const motion = save({ ...PRESS, kind: "motion" });
  expect(motion).not.toBe(press);
  expect(links.recordingById(ACCOUNT, press, NOW)?.kind).toBe("ding");
  expect(links.recordingById(ACCOUNT, motion, NOW)?.kind).toBe("motion");
});

it("finds the recording behind an event known only from history, apart from a callback with that id", () => {
  const press = save(PRESS);
  links.saveHistoryRecording(HISTORY);
  links.saveHistoryRecording({ ...HISTORY, time: NOW - 2_000 });
  const eventId = historyEventId(HISTORY);
  expect(eventId).not.toBe(press);
  expect(historyEventId({ ...HISTORY, kind: "motion" })).not.toBe(eventId);
  expect(links.recordingById(ACCOUNT, eventId, NOW)).toMatchObject({
    eventId: "ring-event",
    time: NOW - 2_000,
    endedAt: NOW + 2_000,
    components: ["left"],
    source: "history",
  });
});

it("gives Ring's id a new event under a new account link, and keeps the ids of a link that an earlier release made", () => {
  const earlier = save(PRESS);
  const earlierHistory = historyEventId(HISTORY);
  const ids = [earlier, earlierHistory];
  for (const linkedAt of [NOW + 1, NOW + 2]) {
    links.confirm({ ...LINK, linkedAt }, `nonce-${String(linkedAt)}`, NOW, NOW);
    // The app saves a renewed token without knowing how ids are made.
    links.save({ ...LINK, linkedAt, access: "renewed" });
    const press = save(PRESS);
    expect(save(PRESS)).toBe(press);
    const motion = save({ ...PRESS, kind: "motion" });
    expect(links.recordingById(ACCOUNT, press, NOW)?.kind).toBe("ding");
    expect(links.recordingById(ACCOUNT, motion, NOW)?.kind).toBe("motion");
    ids.push(press, motion, historyEventId({ ...HISTORY, linkedAt }));
  }
  expect(new Set(ids).size).toBe(ids.length);
});

it("gives two accounts with the same link time and Ring id different events", () => {
  const confirmed = { linkedAt: NOW + 1, access: "token" };
  const press = (account: string) => {
    links.confirm(
      { ...LINK, ...confirmed, account },
      `nonce-${account}`,
      NOW,
      NOW,
    );
    return links.callbackIdentity(HOUSEHOLD, { ...PRESS, account }).eventId;
  };
  expect(press("one-account")).not.toBe(press("other-account"));
  expect(historyEventId({ ...HISTORY, account: "one-account" })).not.toBe(
    historyEventId({ ...HISTORY, account: "other-account" }),
  );
});

it("lists the callbacks since a time, oldest first, without the recordings from history", () => {
  const older = save({ ...PRESS, eventId: "older", time: NOW - HOUR_MS });
  save({ ...PRESS, eventId: "too-old", time: NOW - HOUR_MS - 1 });
  const newer = save(PRESS);
  links.saveHistoryRecording(HISTORY);
  const found = links.callbacksSince(ACCOUNT, NOW - HOUR_MS);
  expect(found.map(({ eventId }) => eventId)).toEqual([older, newer]);
  expect(found[1]?.reference).toMatchObject({ ...PRESS, source: "callback" });
  expect(links.callbacksSince("someone-else", 0)).toEqual([]);
});

it("gives back the history references since a time, with their interval, lens and subtype", () => {
  save(PRESS);
  links.saveHistoryRecording({
    ...{ ...HISTORY, eventId: "old", time: NOW - HOUR_MS - 1 },
  });
  links.saveHistoryRecording({ ...HISTORY, lens: "left", subType: "human" });
  const { eventId, time, endedAt } = HISTORY;
  expect(links.historySince(ACCOUNT, NOW - HOUR_MS)).toMatchObject([
    { eventId, time, endedAt, components: ["left"], subType: "human" },
  ]);
  expect(links.historySince("someone-else", 0)).toEqual([]);
});

it("forgets every reference when the account link is removed, and never stores Ring's ids in the clear", async () => {
  const press = save(PRESS);
  links.saveHistoryRecording(HISTORY);
  const file = await readFile(join(folder, "links.sqlite"), "latin1");
  for (const id of [ACCOUNT, HOUSEHOLD, "ring-camera", "ring-event"])
    expect(file).not.toContain(id);
  links.remove(ACCOUNT);
  expect(links.recordingById(ACCOUNT, press, NOW)).toBeUndefined();
  expect(links.callbacksSince(ACCOUNT, 0)).toEqual([]);
});
