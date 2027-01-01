// Orders of the evidence about more recordings (iteration 005, RW; K1, K6, K18): one inside another,
// a chain of three, and random ones with lenses, revised starts and lost callbacks.
import { expect, it } from "vitest";
import {
  everyOrder,
  Ledger,
  press,
  problemsOf,
  randomCase,
  reopened,
  subsets,
  take,
  useOutboxFolder,
} from "../../../../test/support/recording-orders.ts";
import type { Step } from "../../../../test/support/recording-orders.ts";

const RANDOM_CASES = 250;

useOutboxFolder();

it.each([
  [
    "a recording inside another",
    everyOrder(
      [
        { id: "outer", from: 0, to: 40 },
        { id: "inner", from: 10, to: 20 },
      ],
      subsets([press(5), press(15), press(30)]),
    ),
  ],
  [
    "a chain of three",
    everyOrder(
      [
        { id: "first", from: 0, to: 12 },
        { id: "second", from: 8, to: 30 },
        { id: "third", from: 20, to: 40 },
      ],
      [[press(10), press(25)]],
    ),
  ],
  [
    "random recordings",
    Array.from({ length: RANDOM_CASES }, (_, seed) => randomCase(seed)),
  ],
  [
    "random recordings that later reads leave out",
    Array.from({ length: RANDOM_CASES }, (_, seed) =>
      randomCase(seed, { isForgetful: true }),
    ),
  ],
  [
    "random recordings whose lens Ring names later",
    Array.from({ length: RANDOM_CASES }, (_, seed) =>
      randomCase(seed, { isLensLate: true }),
    ),
  ],
])(
  "keeps one event for each press, or says that one may be missing: %s",
  async (_title, cases) => {
    expect((await problemsOf(cases)).slice(0, 5)).toEqual([]);
  },
  300_000,
);

it("sends a press that no event can stand for, although another event is one too many", async () => {
  const recordings = [
    { id: "early", from: 0, to: 12 },
    { id: "middle", from: 8, to: 30 },
    { id: "late", from: 20, to: 40 },
  ];
  const steps: Step[] = [
    { press: press(10) },
    { listed: recordings },
    { press: press(25) },
    { press: press(15) },
  ];
  const ledger = new Ledger();
  const current = await reopened();
  const route = {
    account: "account",
    linkedAt: 0,
    householdId: "household",
    deviceId: "camera",
  };
  for (const step of steps) await take(current, route, step, ledger);
  expect(ledger.events).toContain("press-15");
});
