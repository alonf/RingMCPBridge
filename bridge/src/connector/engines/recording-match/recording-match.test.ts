// The Recording Match engine (iteration 005, R01, RW; K1, K18): Ring's own rule, and what it does
// when recordings overlap. The Outbox Store's tests run it through every order of the evidence.
import { describe, expect, it } from "vitest";
import { judgeRecording, recordingsFor } from "./index.ts";
import type { KnownCallback, KnownRecording } from "./index.ts";

function recording(
  key: string,
  startedAt: number,
  endedAt: number,
  state: KnownRecording["state"] = "open",
  lens?: string,
): KnownRecording {
  return { key, startedAt, endedAt, state, lens };
}

const sent = (at: number, lens?: string): KnownCallback => ({
  key: String(at),
  at,
  lens,
  isSent: true,
});
const silent = (at: number): KnownCallback => ({ ...sent(at), isSent: false });

describe("recordingsFor", () => {
  const published = [
    recording("a", 100, 130, "published"),
    recording("b", 120, 150, "published"),
  ];

  it.each([
    ["both, when nothing else needs one", 125, [], ["a", "b"]],
    [
      "both, when another callback still finds one",
      125,
      [silent(122)],
      ["a", "b"],
    ],
    ["none, when the others need both", 125, [silent(122), silent(123)], []],
    ["the one that no other needs", 105, [silent(122)], ["a"]],
    ["none outside the recordings", 99, [], []],
    [
      "both, beside a callback with its own event",
      125,
      [sent(122)],
      ["a", "b"],
    ],
  ])("gives %s", (_title, at, callbacks, expected) => {
    const found = recordingsFor(
      { key: "new", at },
      { callbacks, recordings: published },
    );
    expect(found).toEqual(expected);
  });

  it("never gives a recording without an event of its own", () => {
    const recordings = [
      recording("a", 100, 130, "explained"),
      recording("b", 100, 130),
    ];
    expect(
      recordingsFor({ key: "new", at: 110 }, { callbacks: [], recordings }),
    ).toEqual([]);
  });
});

describe("judgeRecording", () => {
  const a = recording("a", 100, 130);
  const b = recording("b", 120, 150);
  const as = (one: KnownRecording, state: KnownRecording["state"]) => ({
    ...one,
    state,
  });

  it.each([
    ["explained by a callback at its start", a, [], [sent(100)], "explained"],
    ["explained by a callback at its end", a, [], [sent(130)], "explained"],
    ["missing with a callback before it", a, [], [sent(99)], "missing"],
    ["missing with a callback after it", a, [], [sent(131)], "missing"],
    ["missing without callbacks", a, [b], [], "missing"],
    [
      "unclear when another could own the only callback",
      a,
      [b],
      [sent(125)],
      "unclear",
    ],
    [
      "unclear when the other one was explained before",
      b,
      [as(a, "explained")],
      [sent(125)],
      "unclear",
    ],
    [
      "explained when the other has a callback of its own",
      b,
      [a],
      [sent(105), sent(125)],
      "explained",
    ],
    [
      "explained when both share two callbacks",
      a,
      [b],
      [sent(125), sent(126)],
      "explained",
    ],
    [
      "missing when the other one's event stands for the callback",
      b,
      [as(a, "published")],
      [silent(125)],
      "missing",
    ],
    [
      "explained when the callback behind that event can move",
      b,
      [as(a, "published")],
      [silent(125), sent(105)],
      "explained",
    ],
  ] as const)(
    "finds a recording %s",
    (_title, one, others, callbacks, expected) => {
      expect(
        judgeRecording(one, { callbacks, recordings: [one, ...others] }),
      ).toBe(expected);
    },
  );

  it.each([
    ["another lens", "right", "missing"],
    ["the same lens", "left", "explained"],
    ["a lens that Ring does not name", undefined, "explained"],
  ] as const)("compares %s", (_title, lens, expected) => {
    const left = recording("r", 100, 130, "open", "left");
    expect(
      judgeRecording(left, {
        callbacks: [sent(110, lens)],
        recordings: [left],
      }),
    ).toBe(expected);
  });
});
