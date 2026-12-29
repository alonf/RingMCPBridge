// Every order of the evidence about two overlapping recordings (iteration 005, RW; K1, K6, K18).
import { expect, it } from "vitest";
import {
  everyOrder,
  press,
  problemsOf,
  useOutboxFolder,
} from "../../../../test/support/recording-orders.ts";

useOutboxFolder();

// Seconds 15 and 16 fall into both recordings, second 5 only into the first, second 25 only into
// the second.
const PRESSES = [
  [],
  [5],
  [15],
  [25],
  [5, 15],
  [5, 25],
  [15, 16],
  [15, 25],
  [5, 15, 16],
  [5, 15, 25],
  [15, 16, 25],
].map((times) => times.map(press));

it("keeps one event for each press, or says that one may be missing", async () => {
  const cases = everyOrder(
    [
      { id: "first", from: 0, to: 20 },
      { id: "second", from: 10, to: 30 },
    ],
    PRESSES,
  );
  expect((await problemsOf(cases)).slice(0, 5)).toEqual([]);
}, 300_000);
