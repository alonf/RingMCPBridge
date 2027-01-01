// The recovery passes (iteration 005, R02) over a real outbox and made-up histories: what each pass
// keeps, when the batch ends, and when the next pass is due (K1 to K11, K13).
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { officialMotion } from "../../../../test/scenarios/index.ts";
import { FakeClock, formatUtc } from "../../../utilities/clock/index.ts";
import { Logger } from "../../../utilities/logging/index.ts";
import { OutboxStore } from "../../access/outbox-store/index.ts";
import type { EarlierRules } from "../../access/outbox-store/index.ts";
import type {
  CameraPair,
  HistoryReference,
  PairedCameraLink,
  PairedReference,
  RecordingRead,
  RecordingRow,
} from "../../access/ring-partner/index.ts";
import { HomeView } from "./home-view.ts";
import { Recovery } from "./recovery.ts";
import { RuleHistory } from "./rule-history.ts";
import type { CommunityRead, RecoveryParts } from "./recovery.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const START = Date.UTC(2026, 11, 7, 9, 0, 0);
const signal = new AbortController().signal;
const PAIR: CameraPair = {
  accountId: "account",
  ringHouseholdId: "ring-home",
  ringDeviceId: "ring-cam",
  locationId: "home",
  deviceId: "42",
  activeFrom: formatUtc(START - 48 * HOUR),
};
const NONE: RecordingRead = {
  recordings: [],
  isComplete: true,
  runningSince: undefined,
  starts: [],
};

let clock: FakeClock;
let store: OutboxStore;
let recovery: Recovery;
let lines: string[];
// What the test changes.
let session: boolean;
let inventoryQueued: boolean;
let community: CommunityRead;
let account: "linked" | "gone" | "down";
let linkedAt: number;
let isCurrent: boolean;
let inHousehold: boolean;
let isCameraListed: boolean;
let canRemember: (deviceId: string) => boolean;
let crashAfterRemembering: boolean;
let pairs: CameraPair[];
let callbacks: { eventId: string; reference: PairedReference }[];
let recordings: Record<"ding" | "motion", RecordingRead>;
let failing: "ding" | "motion" | undefined;
let asked: { kind: string; since: number }[];
let remembered: HistoryReference[];
let keeps: RecoveryParts["keeps"];
let earlierRules: EarlierRules[];
let counted: string[];

beforeEach(async () => {
  clock = new FakeClock(START);
  store = await OutboxStore.open({ path: ":memory:", clock }, signal);
  lines = [];
  session = true;
  inventoryQueued = true;
  community = { state: "read", missedCameras: [] };
  account = "linked";
  linkedAt = START - 30 * HOUR;
  isCurrent = true;
  inHousehold = true;
  isCameraListed = true;
  canRemember = () => true;
  crashAfterRemembering = false;
  pairs = [PAIR];
  callbacks = [];
  recordings = { ding: NONE, motion: NONE };
  failing = undefined;
  asked = [];
  remembered = [];
  keeps = () => true;
  earlierRules = [];
  counted = [];
  recovery = open();
});
afterEach(() => store.close());

const linkOf = ({
  ringDeviceId: deviceId,
  activeFrom,
}: CameraPair): PairedCameraLink => ({
  route: {
    account: "account",
    linkedAt,
    householdId: "ring-home",
    deviceId,
  },
  activeSince: Math.max(linkedAt, Date.parse(activeFrom)),
  isCurrent: () => isCurrent,
  callbacks: (since) => callbacks.filter((c) => c.reference.time >= since),
  recordings: (kind, since) => {
    asked.push({ kind, since });
    if (kind === failing) return Promise.reject(new Error("Ring said 503."));
    return Promise.resolve(recordings[kind]);
  },
  isInHousehold: () => Promise.resolve(inHousehold),
  remember: (reference) => {
    if (!canRemember(deviceId)) throw new Error("The file is damaged.");
    remembered.push(reference);
    if (crashAfterRemembering) throw new Error("The process ends here.");
  },
  remembered: (kind, since) =>
    remembered
      .filter((r) => r.kind === kind && r.time >= since)
      .map(({ eventId, time, endedAt, lens, subType }) => ({
        ...{ sourceId: eventId, startedAt: time, endedAt, lens, subType },
      })),
});

function open(): Recovery {
  const view = (deviceIds: readonly string[]) =>
    HomeView.fromRead(
      [
        {
          location_id: pairs[0]?.locationId ?? "home",
          name: "Home",
          time_zone: "UTC",
          alarm_mode: "disarmed",
          ownership: "owned",
        },
      ],
      deviceIds.map((deviceId) => ({
        location_id: pairs[0]?.locationId ?? "home",
        device_id: deviceId,
        name: "Front door",
        type: "doorbell",
        power_mode: "wired",
        online: true,
        state: {},
      })),
      START,
    );
  return new Recovery({
    pairs,
    pairedHistory: (pair) =>
      account === "down"
        ? Promise.reject(new Error("Ring is down."))
        : Promise.resolve(account === "linked" ? linkOf(pair) : undefined),
    outbox: store,
    clock,
    logger: new Logger({
      sink: (line) => lines.push(line),
      now: () => clock.now(),
      minLevel: "debug",
    }),
    view: () => view(isCameraListed ? pairs.map((p) => p.deviceId) : []),
    keeps: (event, rules) => keeps(event, rules),
    ruleHistory: new RuleHistory(() => Promise.resolve(earlierRules)),
    count: (code) => {
      counted.push(code);
    },
    step: (work) => work(),
    readCommunity: () => Promise.resolve(community),
    communityDueAt: () => Infinity,
    isSessionOpen: () => session,
    isInventoryQueued: () => inventoryQueued,
  });
}

function recording(
  sourceId: string,
  startedAt: number,
  changes: Partial<RecordingRow> = {},
): RecordingRow {
  return { sourceId, startedAt, endedAt: startedAt + 20_000, ...changes };
}
function listed(...rows: RecordingRow[]): RecordingRead {
  return { ...NONE, recordings: rows };
}

/** Unpaired cameras whose history could not be read, each with its household. */
function missing(...cameras: [string, string][]): CommunityRead {
  return {
    state: "failed",
    missedCameras: cameras.map(([cameraId, locationId]) => ({
      cameraId,
      locationId,
    })),
  };
}
/** The households told of missing history in these minutes, with a pass at each tick. */
async function toldIn(minutes: number): Promise<unknown[]> {
  const told: unknown[] = [];
  for (let n = 0; n < minutes; n += 1) {
    await recovery.runIfDue(signal);
    for (const { body } of (await sent()).events) told.push(body.location_id);
    await clock.advance(MINUTE);
  }
  return told;
}

/** Everything waiting: the events, then the marker once they are acknowledged. */
async function sent() {
  await store.markAllUnsent(signal);
  const events = await store.takeDueEvents(signal);
  for (const { eventId } of events) await store.acknowledge(eventId, signal);
  const markers = await store.takeDue(10, signal);
  for (const { messageId } of markers)
    await store.acknowledge(messageId, signal);
  return { events, markers: markers.map(({ kind }) => kind) };
}
/** Runs the scheduler's minute ticks and gives the minutes at which a pass ran. */
async function minutesOfPasses(minutes: number): Promise<number[]> {
  const from = clock.now();
  const ran: number[] = [];
  for (let n = 0; n <= minutes; n += 1) {
    if (await recovery.runIfDue(signal))
      ran.push((clock.now() - from) / MINUTE);
    if (n < minutes) await clock.advance(MINUTE);
  }
  return ran;
}

describe("a recovery pass", () => {
  it("sends a press that only history shows as estimated, with its private reference, and ends the batch", async () => {
    recordings.ding = listed(recording("r1", START - HOUR, { lens: "left" }));
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    const { events, markers } = await sent();
    expect(events).toHaveLength(1);
    expect(events[0]?.body).toMatchObject({
      kind: "doorbell.ding",
      device_id: "42",
      from_history: true,
      occurred_at: formatUtc(START - HOUR),
      summary: "The doorbell Front door was pressed. (time estimated)",
      data: {
        recording: {
          started_at: formatUtc(START - HOUR),
          ended_at: formatUtc(START - HOUR + 20_000),
        },
      },
    });
    expect(remembered).toMatchObject([
      {
        eventId: "r1",
        time: START - HOUR,
        endedAt: START - HOUR + 20_000,
        lens: "left",
        linkedAt: START - 30 * HOUR,
      },
    ]);
    expect(markers).toEqual(["catchup_done"]);
  });

  it("reads again a little of what it read, and never before the link, the pairing or 24 hours", async () => {
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    expect(asked).toEqual([
      { kind: "ding", since: START - 24 * HOUR },
      { kind: "motion", since: START - 24 * HOUR },
    ]);
    await clock.advance(3 * MINUTE);
    await recovery.runIfDue(signal);
    expect(asked[2]).toEqual({ kind: "ding", since: START - 15 * MINUTE });
  });

  it("does not move past a row it could not read, nor past a running recording (K5, K10)", async () => {
    recordings.ding = { ...NONE, isComplete: false };
    recordings.motion = { ...NONE, runningSince: START - 20 * MINUTE };
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    await clock.advance(3 * MINUTE);
    asked = [];
    await recovery.runIfDue(signal);
    expect(asked).toEqual([
      // The day's window moved on by the 3 minutes; the progress did not, and is still read from.
      { kind: "ding", since: START - 24 * HOUR },
      { kind: "motion", since: START - 35 * MINUTE },
    ]);
  });

  it.each([
    ["ding", "motion"],
    ["motion", "ding"],
  ] as const)(
    "keeps the %s it read when the %s history fails, and does not end the batch",
    async (kind, broken) => {
      recordings[kind] = listed(recording("r1", START - 23.9 * HOUR));
      failing = broken;
      recovery.sessionOpened();
      await recovery.runIfDue(signal);
      const { events, markers } = await sent();
      expect(events).toHaveLength(1);
      expect(markers).toEqual([]);
      // The window has moved past the recording by the next successful read.
      recordings[kind] = NONE;
      failing = undefined;
      await clock.advance(10 * MINUTE);
      await recovery.runIfDue(signal);
      expect(await sent()).toEqual({ events: [], markers: ["catchup_done"] });
    },
  );

  it.each([
    ["", false],
    [", also after a restart", true],
  ])(
    "sends a held press that Ring stops listing%s",
    async (_title, isRestarted) => {
      recovery.sessionOpened();
      const held = recording("held", START - 50_000, { lens: "left" });
      recordings.ding = listed(held);
      await recovery.runIfDue(signal);
      expect(await sent()).toEqual({ events: [], markers: [] });
      expect(remembered).toMatchObject([{ eventId: "held", lens: "left" }]);

      recordings.ding = NONE;
      if (isRestarted) {
        recovery = open();
        recovery.sessionOpened();
      }
      await clock.advance(MINUTE);
      await recovery.runIfDue(signal);
      expect(await sent()).toEqual({ events: [], markers: [] });
      await minutesOfPasses(3);
      const { events, markers } = await sent();
      expect(events).toMatchObject([
        {
          body: {
            kind: "doorbell.ding",
            occurred_at: formatUtc(START - 50_000),
            data: { recording: { ended_at: formatUtc(START - 30_000) } },
          },
        },
      ]);
      expect(markers).toEqual(["catchup_done"]);
      recordings.ding = listed(held);
      await minutesOfPasses(10);
      expect((await sent()).events).toEqual([]);
    },
  );

  it("still knows a person in a held motion that Ring stops listing, and still applies the rules", async () => {
    recovery.sessionOpened();
    recordings.motion = listed(
      recording("person", START - 50_000, { subType: "human" }),
      recording("unwanted", START - 51_000),
    );
    await recovery.runIfDue(signal);
    recordings.motion = NONE;
    keeps = ({ person }) => person === true;
    await minutesOfPasses(5);
    expect((await sent()).events).toMatchObject([
      { body: { kind: "motion", person: true } },
    ]);
  });

  it.each([
    ["one kind's read", () => (failing = "ding")],
    ["the account", () => (account = "down")],
  ])(
    "loses no press that passes out of the 24 hours while %s fails at first, and reports it after an hour",
    async (_title, fail) => {
      const recover = () => {
        failing = undefined;
        account = "linked";
      };
      fail();
      recovery.sessionOpened();
      await recovery.runIfDue(signal);
      recover();
      recordings.ding = listed(recording("old", START - 24 * HOUR));
      await clock.advance(MINUTE);
      await recovery.runIfDue(signal);
      expect(asked.at(-2)).toEqual({ kind: "ding", since: START - 24 * HOUR });
      const { events, markers } = await sent();
      expect(events).toMatchObject([{ body: { kind: "doorbell.ding" } }]);
      expect(markers).toEqual(["catchup_done"]);

      // Another home, whose link was down as well, so that no try counts as given up.
      await store.close();
      store = await OutboxStore.open({ path: ":memory:", clock }, signal);
      recordings.ding = NONE;
      session = false;
      recovery = open();
      fail();
      await recovery.runIfDue(signal);
      await clock.advance(HOUR + MINUTE);
      recover();
      session = true;
      recovery.sessionOpened();
      await recovery.runIfDue(signal);
      expect((await sent()).events).toMatchObject([
        { body: { kind: "health.history_incomplete", location_id: "home" } },
      ]);
    },
  );

  it.each([
    ["just under 24 hours", 24 * HOUR - 5 * MINUTE],
    ["a little more than 24 hours", 24 * HOUR + 20 * MINUTE],
  ])(
    "finds a press that Ring listed only after the last read, when the next one is %s later",
    async (_title, gap) => {
      recovery.sessionOpened();
      await recovery.runIfDue(signal);
      expect(await sent()).toEqual({ events: [], markers: ["catchup_done"] });
      session = false;
      await clock.advance(gap);
      session = true;
      recordings.ding = listed(recording("late", START - 10 * MINUTE));
      recovery.sessionOpened();
      await recovery.runIfDue(signal);
      expect(asked.at(-2)?.since).toBeLessThanOrEqual(START - 10 * MINUTE);
      expect((await sent()).events).toMatchObject([
        { body: { kind: "doorbell.ding" } },
      ]);
    },
  );

  it("sends a press whose reference was saved before a crash, when Ring no longer lists it", async () => {
    recovery.sessionOpened();
    recordings.motion = listed(
      recording("person", START - 10 * MINUTE, { subType: "human" }),
    );
    // The process ends after the sealed file is written and before the outbox is.
    crashAfterRemembering = true;
    await recovery.runIfDue(signal);
    expect(await sent()).toEqual({ events: [], markers: [] });
    crashAfterRemembering = false;
    recordings.motion = NONE;
    recovery = open();
    recovery.sessionOpened();
    await clock.advance(MINUTE);
    await recovery.runIfDue(signal);
    const { events, markers } = await sent();
    expect(events).toMatchObject([{ body: { kind: "motion", person: true } }]);
    expect(markers).toEqual(["catchup_done"]);
    await minutesOfPasses(10);
    expect((await sent()).events).toEqual([]);
  });

  it("never sends a press from before a new pairing, although it was held", async () => {
    recovery.sessionOpened();
    recordings.ding = listed(recording("held", START - 50_000));
    await recovery.runIfDue(signal);
    recordings.ding = NONE;
    const activeFrom = formatUtc(START + MINUTE);
    pairs = [{ ...PAIR, locationId: "other-home", activeFrom }];
    await clock.advance(2 * MINUTE);
    recovery = open();
    recovery.sessionOpened();
    await minutesOfPasses(10);
    expect((await sent()).events).toEqual([]);
  });

  it.each(["on the same page", "in an earlier read", "while it still ran"])(
    "never sends a recording from before the pairing that Ring lists with a later start, first listed %s",
    async (where) => {
      const pairedAt = START - HOUR;
      pairs = [{ ...PAIR, activeFrom: formatUtc(pairedAt) }];
      const endedAt = pairedAt + 20_000;
      const early = { sourceId: "early", startedAt: pairedAt - 5_000, endedAt };
      const late = { ...early, startedAt: pairedAt + 2_000 };
      const { sourceId, startedAt } = early;
      if (where === "on the same page") recordings.ding = listed(early, late);
      else if (where === "in an earlier read") recordings.ding = listed(early);
      else
        recordings.ding = {
          ...NONE,
          ...{ runningSince: startedAt, starts: [{ sourceId, startedAt }] },
        };
      const all: unknown[] = [];
      for (let n = 0; n < 2; n += 1) {
        recovery = open();
        recovery.sessionOpened();
        await recovery.runIfDue(signal);
        all.push(...(await sent()).events);
        recordings.ding = listed(late);
        await clock.advance(MINUTE);
      }
      expect(all).toEqual([]);
    },
  );

  it("sends a press saved before a crash when the first good read comes more than 24 hours after it", async () => {
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    await sent();
    const pressed = START + MINUTE;
    callbacks = [
      {
        eventId: "pressed",
        reference: {
          ...{ account: "account", householdId: "ring-home" },
          ...{ deviceId: "ring-cam", eventId: "ring-id", kind: "ding" },
          ...{ time: pressed, components: [], identity: undefined },
          source: "callback",
        },
      },
    ];
    account = "down";
    await clock.advance(24 * HOUR - MINUTE);
    recovery = open();
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    await clock.advance(3 * MINUTE);
    account = "linked";
    const all: unknown[] = [];
    for (let n = 0; n < 5; n += 1) {
      await recovery.runIfDue(signal);
      all.push(...(await sent()).events.map(({ eventId }) => eventId));
      await clock.advance(MINUTE);
    }
    expect(all).toEqual(["pressed"]);
  });

  it("still knows a person in a held motion that Ring lists again without its subtype", async () => {
    recovery.sessionOpened();
    const motion = recording("person", START - 50_000);
    recordings.motion = listed({ ...motion, subType: "human" });
    await recovery.runIfDue(signal);
    recordings.motion = listed(motion);
    await minutesOfPasses(5);
    expect((await sent()).events).toMatchObject([{ body: { person: true } }]);
  });

  it("still drops a person when Ring lists the held motion again with an empty subtype", async () => {
    keeps = ({ person }) => person !== true;
    recordings.motion = await officialMotion(START - 50_000, "human");
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    recordings.motion = await officialMotion(START - 50_000, "");
    await minutesOfPasses(5);
    expect((await sent()).events).toEqual([]);
  });

  it("takes a motion whose only subtype is empty as one without a subtype", async () => {
    recordings.motion = await officialMotion(START - 50_000, "");
    recovery.sessionOpened();
    await minutesOfPasses(5);
    const [event] = (await sent()).events;
    expect(event?.body).toMatchObject({ kind: "motion" });
    expect(event?.body).not.toHaveProperty("person");
    // To the core, an estimated time also says that nobody ruled a person out.
    expect(event?.body).toHaveProperty("data.recording");
  });

  it("takes no recording from the future, and does not let it hold the batch", async () => {
    recovery.sessionOpened();
    const press = recording("press", START - HOUR);
    recordings.ding = listed(press, {
      ...recording("future", START - MINUTE),
      endedAt: START * 1_000,
    });
    await recovery.runIfDue(signal);
    expect((await sent()).events).toHaveLength(1);
    expect(await toldIn(17)).toEqual(["home"]);
    expect(remembered.map(({ eventId }) => eventId)).toEqual(["press"]);
    // The batch ended, so the next one can end as well.
    await clock.advance(HOUR);
    await recovery.runIfDue(signal);
    expect((await sent()).markers).toEqual(["catchup_done"]);
  });

  it("does not send a press again when only its recording's end is within the 24 hours", async () => {
    const pressed = START - 24 * HOUR - 10_000;
    const reference: PairedReference = {
      account: "account",
      householdId: "ring-home",
      deviceId: "ring-cam",
      eventId: "callback-1",
      kind: "ding",
      time: pressed,
      components: [],
      source: "callback",
    };
    // An earlier release sent it, so the journal is empty.
    callbacks = [{ eventId: "sent-before", reference }];
    recordings.ding = listed(
      recording("r1", pressed - 4_000, { endedAt: pressed + 25_000 }),
    );
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    const { events } = await sent();
    expect(events.map(({ eventId }) => eventId)).toEqual(["sent-before"]);
  });

  it("sends a kept callback whose event was lost, under its own id, and no second press for its recording (K1, K6)", async () => {
    const reference: PairedReference = {
      account: "account",
      householdId: "ring-home",
      deviceId: "ring-cam",
      eventId: "callback-1",
      kind: "ding",
      time: START - HOUR,
      components: [],
      source: "callback",
    };
    callbacks = [{ eventId: "kept-id", reference }];
    recordings.ding = listed(recording("r1", START - HOUR - 4_000));
    inHousehold = false;
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    // Not while Ring lists the camera in another household (K7).
    expect(
      (await sent()).events.filter((e) => e.eventId === "kept-id"),
    ).toEqual([]);
    inHousehold = true;
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    expect((await sent()).events).toMatchObject([
      { eventId: "kept-id", body: { data: { recovery: { delayed: true } } } },
    ]);
    recovery = open();
    await recovery.runIfDue(signal);
    expect((await sent()).events).toEqual([]);
  });

  it.each([
    ["the account link changed during the read", () => (isCurrent = false)],
    ["the camera left the household", () => (inHousehold = false)],
    ["the account link is gone", () => (account = "gone")],
  ])("keeps nothing when %s (K7)", async (_title, change) => {
    recordings.ding = listed(recording("r1", START - HOUR));
    change();
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    const { events } = await sent();
    expect(events.filter((e) => e.body.kind === "doorbell.ding")).toEqual([]);
    expect(remembered).toEqual([]);
  });

  it("takes a person from the subtype only, and counts what a rule drops (K11)", async () => {
    recordings.motion = listed(
      recording("plain", START - 2 * HOUR),
      recording("person", START - HOUR, { subType: "human" }),
    );
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    const bodies = (await sent()).events.map(({ body }) => body);
    expect(bodies).toHaveLength(2);
    expect(bodies[0]).not.toHaveProperty("person");
    expect(bodies[1]).toMatchObject({ person: true });
    keeps = () => false;
    recordings.motion = listed(recording("dropped", START - 3 * HOUR));
    await clock.advance(3 * MINUTE);
    await recovery.runIfDue(signal);
    expect((await sent()).events).toEqual([]);
    expect(counted).toEqual(["history_dropped"]);
  });
});

it.each([
  ["10 minutes before the rule went", -10 * MINUTE, []],
  ["just before that, by a clock that is ahead", MINUTE / 2, []],
  ["2 minutes after it", 2 * MINUTE, ["told"]],
  ["in a recording that began just before the rule", -2 * HOUR - 1000, []],
  ["before the rule came", -3 * HOUR, ["told"]],
])(
  "judges a press by the rules of its own time: %s",
  async (_title, fromRemoval, told) => {
    const removedAt = START - HOUR;
    earlierRules = [
      { until: removedAt - 2 * HOUR, rules: [] },
      {
        until: removedAt,
        rules: [{ location_id: "home", camera_id: "42", action: "drop" }],
      },
    ];
    keeps = (_event, rules = []) => rules.length === 0;
    recordings.ding = listed(recording("press", removedAt + fromRemoval));
    await recovery.runIfDue(signal);
    expect((await sent()).events.map(() => "told")).toEqual(told);
  },
);

describe("a pairing that comes into force while the home knows the camera", () => {
  const from = (at: number) => [{ ...PAIR, activeFrom: formatUtc(at) }];
  /** A new process with these pairs. Gives the times of the presses its first pass sends. */
  async function restartWith(next: typeof pairs): Promise<unknown[]> {
    pairs = next;
    recovery = open();
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    return (await sent()).events.map(({ body }) => body.occurred_at);
  }
  const pressAt = (at: number) => {
    recordings.ding = listed(recording("r" + String(at), at));
  };

  it.each([
    ["new", [[]]],
    ["restored", [[PAIR], []]],
    ["moved back from a later start", [[PAIR], from(START + 5 * HOUR)]],
  ])(
    "leaves a press from before that to the community history: %s",
    async (_title, before) => {
      for (const next of before) expect(await restartWith(next)).toEqual([]);
      // Its community copy was told while no pairing was in force.
      pressAt(START + 5 * MINUTE);
      await clock.advance(10 * MINUTE);
      expect(await restartWith([PAIR])).toEqual([]);
      await clock.advance(10 * MINUTE);
      pressAt(START + 12 * MINUTE);
      const found = [formatUtc(START + 12 * MINUTE)];
      expect(await restartWith([PAIR])).toEqual(found);
    },
  );

  // Ring gives a press its own time, and its clock can be ahead of the home's.
  it.each([
    ["the pairing came back", () => restartWith([PAIR])],
    [
      "the account was linked again",
      () => {
        linkedAt = clock.now();
        return restartWith([PAIR]);
      },
    ],
  ])(
    "leaves out a press told just before %s, when Ring's clock is ahead",
    async (_title, comeBack) => {
      for (const next of [[PAIR], []])
        expect(await restartWith(next)).toEqual([]);
      await clock.advance(10 * MINUTE);
      const at = clock.now();
      pressAt(at + MINUTE / 2);
      expect(await comeBack()).toEqual([]);
      await clock.advance(10 * MINUTE);
      expect(await restartWith([PAIR])).toEqual([]);
      pressAt(at + 2 * MINUTE);
      expect(await restartWith([PAIR])).toEqual([formatUtc(at + 2 * MINUTE)]);
    },
  );

  it("still recovers from before the start of a home that has always had the pairing", async () => {
    pressAt(START - HOUR);
    expect(await restartWith([PAIR])).toEqual([formatUtc(START - HOUR)]);
  });

  it("keeps recovering across a new start time that was already past", async () => {
    expect(await restartWith([PAIR])).toEqual([]);
    pressAt(START + 5 * MINUTE);
    await clock.advance(10 * MINUTE);
    const found = [formatUtc(START + 5 * MINUTE)];
    expect(await restartWith(from(START - HOUR))).toEqual(found);
  });
});

describe("a camera that cannot be used for a while", () => {
  it("loses no press while the home's inventory lacks it", async () => {
    recordings.ding = listed(recording("r1", START - HOUR));
    isCameraListed = false;
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    expect(await sent()).toEqual({ events: [], markers: [] });
    isCameraListed = true;
    await clock.advance(MINUTE);
    await recovery.runIfDue(signal);
    expect((await sent()).events).toHaveLength(1);
  });

  it("does not stop another camera's recovery, and holds the batch for 15 minutes", async () => {
    pairs = [PAIR, { ...PAIR, deviceId: "43", ringDeviceId: "ring-cam-2" }];
    canRemember = (deviceId) => deviceId !== PAIR.ringDeviceId;
    recovery = open();
    recordings.ding = listed(recording("r1", START - HOUR));
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    const first = await sent();
    expect(first.events).toMatchObject([{ body: { device_id: "43" } }]);
    expect(first.markers).toEqual([]);
    await clock.advance(MINUTE);
    await minutesOfPasses(14);
    const end = await sent();
    expect(end.events).toMatchObject([
      { body: { kind: "health.history_incomplete" } },
    ]);
    expect(end.markers).toEqual(["catchup_done"]);
  });
});

describe("the end of a recovery batch", () => {
  it("waits for a recording from before the session that may still get its callback (K2)", async () => {
    recordings.ding = listed(recording("r1", START - 30_000));
    recovery.sessionOpened();
    expect(await minutesOfPasses(2)).toEqual([0, 1, 2]);
    expect(await sent()).toEqual({ events: [], markers: [] });
    await clock.advance(MINUTE);
    await recovery.runIfDue(signal);
    const { events, markers } = await sent();
    expect(events).toHaveLength(1);
    expect(markers).toEqual(["catchup_done"]);
  });

  it("does not wait for a newer recording", async () => {
    recovery.sessionOpened();
    await clock.advance(MINUTE);
    recordings.ding = listed(recording("r1", START + 30_000));
    await recovery.runIfDue(signal);
    expect(await sent()).toEqual({ events: [], markers: ["catchup_done"] });
  });

  it("waits for a session and for its inventory (K13)", async () => {
    session = false;
    await recovery.runIfDue(signal);
    expect((await sent()).markers).toEqual([]);
    session = true;
    inventoryQueued = false;
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    expect((await sent()).markers).toEqual([]);
    inventoryQueued = true;
    await clock.advance(MINUTE);
    await recovery.runIfDue(signal);
    expect((await sent()).markers).toEqual(["catchup_done"]);
  });

  it("gives up after 15 minutes of failures, with one report for the household, and later recovers (K4)", async () => {
    account = "down";
    recovery.sessionOpened();
    expect(await minutesOfPasses(14)).toEqual([0, 1, 3, 7]);
    expect(await sent()).toEqual({ events: [], markers: [] });
    await clock.advance(MINUTE);
    await recovery.runIfDue(signal);
    const first = await sent();
    expect(first.events).toMatchObject([
      {
        body: {
          kind: "health.history_incomplete",
          location_id: "home",
          from_history: false,
        },
      },
    ]);
    expect(first.markers).toEqual(["catchup_done"]);
    // The same failure is not reported again, and holds no later batch.
    await clock.advance(HOUR);
    await recovery.runIfDue(signal);
    expect(await sent()).toEqual({ events: [], markers: ["catchup_done"] });
    account = "linked";
    recordings.ding = listed(recording("r1", START - HOUR));
    await clock.advance(HOUR);
    await recovery.runIfDue(signal);
    // Two hours passed out of the 24 before the first read, so that part is reported.
    const kinds = (await sent()).events.map(({ body }) => body.kind);
    expect(kinds.sort()).toEqual([
      "doorbell.ding",
      "health.history_incomplete",
    ]);
  });

  it("reports nothing when only the home's own outage made the reads fail", async () => {
    session = false;
    account = "down";
    await minutesOfPasses(40);
    session = true;
    account = "linked";
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    expect(await sent()).toEqual({ events: [], markers: ["catchup_done"] });
  });

  it("reports a missing account link at once, and the unpaired cameras' households after 15 minutes", async () => {
    account = "gone";
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    expect((await sent()).events).toHaveLength(1);
    account = "linked";
    community = missing(["one", "home"], ["two", "home"]);
    await minutesOfPasses(20);
    expect((await sent()).events).toMatchObject([
      { body: { kind: "health.history_incomplete" } },
    ]);
  });

  it("tells each household of its own cameras, also while another one keeps failing", async () => {
    recovery.sessionOpened();
    community = missing(["one", "first"]);
    expect(await toldIn(30)).toEqual(["first"]);
    community = missing(["one", "first"], ["two", "second"]);
    expect(await toldIn(200)).toEqual(["second"]);
    // A camera that was read again starts anew.
    community = missing(["two", "second"]);
    await clock.advance(HOUR);
    expect(await toldIn(2)).toEqual([]);
    community = missing(["one", "first"], ["two", "second"]);
    await clock.advance(HOUR);
    expect(await toldIn(200)).toEqual(["first"]);
  });

  it("reports once what a gap of more than 24 hours lost, also after a crash before the batch ended", async () => {
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    expect(await sent()).toEqual({ events: [], markers: ["catchup_done"] });
    await clock.advance(30 * HOUR);
    session = false;
    await recovery.runIfDue(signal);
    // The process ends here. Its progress is already past the gap.
    session = true;
    recovery = open();
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    const { events, markers } = await sent();
    expect(events).toMatchObject([
      { body: { kind: "health.history_incomplete", location_id: "home" } },
    ]);
    expect(markers).toEqual(["catchup_done"]);
    await clock.advance(HOUR);
    await recovery.runIfDue(signal);
    expect(await sent()).toEqual({ events: [], markers: ["catchup_done"] });
  });

  it("reports no gap from before the account link", async () => {
    recordings = {
      ding: { ...NONE, runningSince: START - 29 * HOUR },
      motion: NONE,
    };
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    expect(await sent()).toEqual({ events: [], markers: ["catchup_done"] });
    await clock.advance(HOUR);
    await recovery.runIfDue(signal);
    expect(await sent()).toEqual({ events: [], markers: ["catchup_done"] });
  });

  it("names the household only in the report's location, so a long ID fits the log", async () => {
    account = "gone";
    pairs = [{ ...PAIR, locationId: "h".repeat(128) }];
    recovery = open();
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    const [report] = (await sent()).events;
    expect(report?.eventId.length).toBeLessThanOrEqual(128);
    expect(report?.body).toMatchObject({ location_id: "h".repeat(128) });
  });

  it("only logs the report when a household rule refuses it", async () => {
    keeps = () => false;
    account = "gone";
    recovery.sessionOpened();
    await recovery.runIfDue(signal);
    expect(await sent()).toEqual({ events: [], markers: ["catchup_done"] });
    expect(lines.join("\n")).toContain("recovery_history_incomplete");
  });
});

describe("when a recovery pass is due", () => {
  it("repeats every 3 minutes until 15 minutes after a session opened, then hourly (K5)", async () => {
    recovery.sessionOpened();
    expect(await minutesOfPasses(80)).toEqual([0, 3, 6, 9, 12, 15, 75]);
  });

  it("runs at the next tick after a delayed callback opened a batch (K9)", async () => {
    await recovery.runIfDue(signal);
    await clock.advance(MINUTE);
    expect(await recovery.runIfDue(signal)).toBe(false);
    recovery.batchOpened();
    expect(await recovery.runIfDue(signal)).toBe(true);
  });

  it("tries again in a minute after an error nobody expected", async () => {
    keeps = () => {
      throw new TypeError("A mistake in the rules.");
    };
    account = "gone";
    await expect(recovery.runIfDue(signal)).rejects.toThrow(TypeError);
    keeps = () => true;
    await clock.advance(MINUTE);
    expect(await recovery.runIfDue(signal)).toBe(true);
  });

  it("tries again in a minute when the outbox cannot be written", async () => {
    community = { state: "outbox_unavailable", missedCameras: [] };
    await recovery.runIfDue(signal);
    expect(counted).toEqual(["outbox_unavailable"]);
    await clock.advance(MINUTE);
    community = { state: "read", missedCameras: [] };
    expect(await recovery.runIfDue(signal)).toBe(true);
  });
});
