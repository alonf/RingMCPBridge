// The Recording Match engine (iteration 005, R01; K1, K18): Ring's own rule, and what it does when
// recordings overlap.
import { describe, expect, it } from "vitest";
import { matchRecordings, recordingsFor } from "./index.ts";
import type { RecordingSpan, Trigger } from "./index.ts";

function span(
  key: string,
  startedAt: number,
  endedAt: number,
  lens?: string,
): RecordingSpan {
  return { key, startedAt, endedAt, lens };
}

function press(key: string, at: number, lens?: string): Trigger {
  return { key, at, lens };
}

function result(
  recordings: readonly RecordingSpan[],
  triggers: readonly Trigger[],
) {
  const { matched, ...rest } = matchRecordings(recordings, triggers);
  return { matched: Object.fromEntries(matched), ...rest };
}

describe("recordingsFor", () => {
  const recordings = [span("a", 100, 130), span("b", 120, 150)];

  it.each([
    ["both, when nothing waits", 125, [], ["a", "b"]],
    ["both, when another still finds one", 125, [122], ["a", "b"]],
    ["none, when the others need both", 125, [122, 123], []],
    ["the one that no other needs", 105, [122], ["a"]],
    ["none outside the recordings", 99, [], []],
    [
      "the one it falls into, beside a callback with no recording",
      105,
      [500],
      ["a"],
    ],
  ])("gives %s", (_title, at, waiting, expected) => {
    const others = waiting.map((w) => press(String(w), w));
    expect(recordingsFor(press("new", at), recordings, others)).toEqual(
      expected,
    );
  });
});

describe("matchRecordings", () => {
  it.each([
    ["at the start", 100],
    ["inside", 120],
    ["at the end", 130],
  ])("matches a callback %s of the recording", (_title, at) => {
    expect(result([span("r", 100, 130)], [press("p", at)])).toEqual({
      matched: { r: ["p"] },
      ambiguous: [],
      unmatched: [],
    });
  });

  it.each([
    ["before the start", 99],
    ["after the end", 131],
  ])("leaves a callback %s alone", (_title, at) => {
    expect(result([span("r", 100, 130)], [press("p", at)])).toEqual({
      matched: {},
      ambiguous: [],
      unmatched: ["r"],
    });
  });

  it("gives a recording every press made while it ran, earliest first", () => {
    const triggers = [press("second", 125), press("first", 105)];
    expect(result([span("r", 100, 130)], triggers).matched).toEqual({
      r: ["first", "second"],
    });
  });

  it("gives a shared press to the recording that has none of its own", () => {
    const recordings = [span("a", 100, 130), span("b", 120, 150)];
    const triggers = [press("only-a", 105), press("shared", 125)];
    expect(result(recordings, triggers)).toEqual({
      matched: { a: ["only-a"], b: ["shared"] },
      ambiguous: [],
      unmatched: [],
    });
  });

  it("assigns no press that two recordings share with nothing to tell them apart", () => {
    const recordings = [span("a", 100, 130), span("b", 120, 150)];
    expect(result(recordings, [press("shared", 125)])).toEqual({
      matched: {},
      ambiguous: ["a", "b"],
      unmatched: [],
    });
  });

  it("does not match another lens, and matches when Ring names only one of the two", () => {
    expect(
      result([span("r", 100, 130, "left")], [press("p", 110, "right")]),
    ).toMatchObject({ unmatched: ["r"] });
    expect(
      result([span("r", 100, 130)], [press("p", 110, "right")]),
    ).toMatchObject({ matched: { r: ["p"] } });
  });

  it("reports every recording when there are no callbacks at all", () => {
    expect(result([span("a", 1, 2), span("b", 3, 4)], [])).toEqual({
      matched: {},
      ambiguous: [],
      unmatched: ["a", "b"],
    });
  });
});
