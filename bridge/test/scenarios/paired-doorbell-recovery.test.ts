// The failed field test, reproduced (iteration 005, D01; SC-002): someone presses an officially
// paired doorbell while the core or the home link is down, and Ring's signed callback never
// arrives. Two readers with saved cursors must each find the press once, late and HIGH, and one
// summary that counts it.
//
// `it.fails` marks what the bridge does wrong today: the test passes only while the check inside it
// fails. R01 and R02 turn each one into a plain `it`. The preconditions are checked in tests of
// their own, so that a broken fixture cannot pass as the known failure.
import { afterEach, describe, expect, it } from "vitest";
import { driveFor as drive } from "../support/index.ts";
import type { FakeClock } from "../../src/utilities/clock/index.ts";
import {
  CONTACT_ID,
  PAIRED,
  startPairedBridge,
  UNPAIRED,
} from "./paired-bridge.ts";
import type { PairedBridge, ReadEvent } from "./paired-bridge.ts";
import type { CloudDoorbell, CloudPress } from "./simulated-ring-cloud.ts";

const START = Date.UTC(2026, 11, 7, 9, 0, 0);
const PRESSED_AT = Date.UTC(2026, 11, 7, 9, 3, 44);
const MINUTE_MS = 60_000;
const LOW_EVENTS = 6;
/** Past the first catch-up, its marker and the 3 minutes that history evidence may be held. */
const RECOVERY_MS = 5 * MINUTE_MS;
const SCENARIO_TIMEOUT_MS = 60_000;

/** Long waits move in whole seconds, to keep the scenarios quick, and end exactly on time. */
const WAIT_STEP_MS = 1_000;
async function driveFor(clock: FakeClock, ms: number): Promise<void> {
  const until = clock.now() + ms;
  await drive(clock, ms - (ms % WAIT_STEP_MS), undefined, WAIT_STEP_MS);
  await clock.advance(until - clock.now());
}

const bridges: PairedBridge[] = [];
afterEach(async () => {
  for (const bridge of bridges.splice(0)) await bridge.stop();
});

async function bridgeAt(
  options?: Parameters<typeof startPairedBridge>[1],
): Promise<PairedBridge> {
  const bridge = await startPairedBridge(START, options);
  bridges.push(bridge);
  return bridge;
}

type Outage = "core stopped" | "link dropped";

interface Found {
  readonly bridge: PairedBridge;
  readonly press: CloudPress;
  /** What each reader found after the outage, from its cursor saved before it. */
  readonly readers: readonly (readonly ReadEvent[])[];
}

/** An outage with one press in it, and six LOW events of a contact sensor when asked. */
async function pressInOutage(
  outage: Outage,
  options: {
    readonly doorbell?: CloudDoorbell;
    readonly lowEvents?: boolean;
    readonly press?: Parameters<PairedBridge["cloud"]["press"]>[1];
    readonly bridge?: Parameters<typeof startPairedBridge>[1];
    /** What happens after the bridge is back, before the readers return. */
    readonly afterwards?: (
      bridge: PairedBridge,
      press: CloudPress,
    ) => Promise<void>;
  } = {},
): Promise<Found> {
  const bridge = await bridgeAt(options.bridge);
  const { clock } = bridge;
  const agents = ["agent-a", "agent-b"].map((id) => bridge.reader(id));
  for (const agent of agents) await agent.read();

  await driveFor(clock, PRESSED_AT - MINUTE_MS - clock.now());
  if (outage === "core stopped") await bridge.stopCore();
  else bridge.cutLink();
  for (let n = 0; options.lowEvents && n < LOW_EVENTS; n += 1) {
    bridge.setContact(n % 2 === 0);
    await driveFor(clock, 1_000);
  }
  await driveFor(clock, PRESSED_AT - clock.now());
  const press = bridge.cloud.press(options.doorbell ?? PAIRED, options.press);
  await driveFor(clock, 3 * MINUTE_MS);

  if (outage === "core stopped") await bridge.startCore();
  else bridge.restoreLink();
  await bridge.settled();
  await driveFor(clock, RECOVERY_MS);
  await options.afterwards?.(bridge, press);
  await bridge.settled();
  const readers = [];
  for (const agent of agents) readers.push(await agent.read());
  return { bridge, press, readers };
}

const isPress = (event: ReadEvent) => event.kind === "doorbell.ding";
const isSummary = (event: ReadEvent) =>
  event.kind === "bridge.events_recovered";

/** SC-002: the press once, late and HIGH, and one HIGH summary of the whole batch. */
function expectRecoveredOnce(
  events: readonly ReadEvent[],
  batchSize: number,
): void {
  const presses = events.filter(isPress);
  expect(presses, "one press").toHaveLength(1);
  expect(presses[0]).toMatchObject({
    device: { id: PAIRED.deviceId },
    priority: "HIGH",
    late: true,
  });
  const batch = events.filter((event) => event.late);
  expect(batch, "the late events").toHaveLength(batchSize);
  expect(events.filter(isSummary), "one summary").toMatchObject([
    {
      priority: "HIGH",
      recovered: {
        count: batchSize,
        seq_from: batch[0]?.seq,
        seq_to: batch.at(-1)?.seq,
      },
    },
  ]);
}

describe.each(["core stopped", "link dropped"] as const)(
  "a press on the paired doorbell with the %s and no callback (D01)",
  (outage) => {
    it(
      "is in both of Ring's histories, and today the readers get only the six LOW events and a LOW summary",
      async () => {
        const { bridge, press, readers } = await pressInOutage(outage, {
          lowEvents: true,
        });
        expect(press.pressedAt).toBe(PRESSED_AT);
        expect(bridge.cloud.reads.community).toBeGreaterThanOrEqual(1);
        const { entries } = await bridge.cloud.cameraHistory(START);
        expect(entries).toMatchObject([
          { kind: "ding", occurred_at: PRESSED_AT, device_id: PAIRED.deviceId },
        ]);
        for (const events of readers) {
          expect(events.filter(isPress)).toEqual([]);
          const low = events.filter((event) => event.late);
          expect(low).toHaveLength(LOW_EVENTS);
          for (const event of low)
            expect(event).toMatchObject({
              priority: "LOW",
              device: { id: CONTACT_ID },
            });
          expect(events.filter(isSummary)).toMatchObject([
            { priority: "LOW", recovered: { count: LOW_EVENTS } },
          ]);
        }
        expect(readers[0]).toEqual(readers[1]);
      },
      SCENARIO_TIMEOUT_MS,
    );

    it.fails(
      "reaches both readers once, with one HIGH summary of 7 (R02)",
      async () => {
        const { readers } = await pressInOutage(outage, { lowEvents: true });
        for (const events of readers)
          expectRecoveredOnce(events, LOW_EVENTS + 1);
      },
      SCENARIO_TIMEOUT_MS,
    );

    it.fails(
      "alone reaches both readers once, with one HIGH summary of 1 (R02)",
      async () => {
        const { readers } = await pressInOutage(outage);
        for (const events of readers) expectRecoveredOnce(events, 1);
      },
      SCENARIO_TIMEOUT_MS,
    );
  },
);

/** Ring's retry about ten minutes after the press. */
async function lateCallback(
  bridge: PairedBridge,
  press: CloudPress,
): Promise<void> {
  const dueAt = press.pressedAt + 12 * MINUTE_MS;
  await driveFor(bridge.clock, dueAt - bridge.clock.now());
  expect(await bridge.post(bridge.cloud.callback(press))).toBe(200);
}

describe("a callback that Ring retries 12 minutes after the press (D01)", () => {
  it(
    "today goes out as a live press, and no summary mentions it",
    async () => {
      const { bridge, readers } = await pressInOutage("link dropped", {
        afterwards: lateCallback,
      });
      for (const events of readers) {
        const presses = events.filter(isPress);
        expect(presses).toHaveLength(1);
        expect(presses[0]?.late).not.toBe(true);
        expect(events.filter(isSummary)).toEqual([]);
      }
      expect(
        bridge.stored.filter(({ event }) => event.kind === "doorbell.ding"),
      ).toMatchObject([{ event: { late: false } }]);
    },
    SCENARIO_TIMEOUT_MS,
  );

  it.fails(
    "adds nothing to the press already recovered from history (R02)",
    async () => {
      const { readers } = await pressInOutage("link dropped", {
        afterwards: lateCallback,
      });
      for (const events of readers) expectRecoveredOnce(events, 1);
    },
    SCENARIO_TIMEOUT_MS,
  );

  it(
    "becomes a second press when history and the callback are stored separately, and the check refuses it",
    async () => {
      const { readers } = await pressInOutage("link dropped", {
        press: { pushLost: true },
        bridge: { sourceSelection: false },
        afterwards: lateCallback,
      });
      for (const events of readers) {
        const presses = events.filter(isPress);
        expect(presses).toHaveLength(2);
        expect(new Set(presses.map((p) => p.event_id)).size).toBe(2);
        expect(new Set(presses.map((p) => p.occurred_at)).size).toBe(1);
        expect(() => {
          expectRecoveredOnce(events, 1);
        }).toThrow("one press");
      }
    },
    SCENARIO_TIMEOUT_MS,
  );
});

describe("a press on the unpaired doorbell in the outage (D01)", () => {
  const unpaired = { doorbell: UNPAIRED };

  function expectOnce(readers: Found["readers"]): void {
    for (const events of readers) {
      expect(events.filter(isPress)).toMatchObject([
        { device: { id: UNPAIRED.deviceId }, priority: "HIGH", late: true },
      ]);
      expect(events.filter(isSummary)).toMatchObject([
        { priority: "HIGH", recovered: { count: 1 } },
      ]);
    }
  }

  it.each([
    ["from the push kept at home", {}],
    ["from history when the push was lost", { pushLost: true }],
  ])(
    "reaches both readers once %s",
    async (_title, press) => {
      const found = await pressInOutage("link dropped", { ...unpaired, press });
      expectOnce(found.readers);
    },
    SCENARIO_TIMEOUT_MS,
  );

  it.fails(
    "reaches both readers when history lists it only after the first scan (R02)",
    async () => {
      const found = await pressInOutage("link dropped", {
        ...unpaired,
        press: { pushLost: true, listedAfterMs: 6 * MINUTE_MS },
        afterwards: ({ clock }) => driveFor(clock, 65 * MINUTE_MS),
      });
      expect(found.bridge.cloud.reads.community).toBeGreaterThanOrEqual(2);
      expectOnce(found.readers);
    },
    SCENARIO_TIMEOUT_MS,
  );

  it.fails(
    "reaches both readers when its history entry has event_id but no ding_id_str (R02)",
    async () => {
      const found = await pressInOutage("link dropped", {
        ...unpaired,
        press: { pushLost: true, eventIdOnly: true },
      });
      expectOnce(found.readers);
    },
    SCENARIO_TIMEOUT_MS,
  );
});
