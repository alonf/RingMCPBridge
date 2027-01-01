// The official history reader (iteration 005, R02; K5, K10, K11).
import { describe, expect, it } from "vitest";
import { readRecordings, RecordingHistoryError } from "./recording-history.ts";

const API = "https://ring.test/v1";
const PATH = `${API}/history/devices/cam/events`;
const SINCE = 100_000;

function row(id: string, start: number, changes: object = {}, device = "cam") {
  return {
    type: "history-events",
    id,
    attributes: {
      event_type: "ding",
      start,
      end: start + 10_000,
      ...changes,
    },
    relationships: { source: { data: { type: "devices", id: device } } },
  };
}

/** Reads pages by URL; a number stands for a failing status. */
function read(pages: Record<string, unknown>) {
  const asked: string[] = [];
  const request = (url: string) => {
    asked.push(url);
    const page = pages[url.slice(PATH.length)];
    return Promise.resolve(
      typeof page === "number"
        ? new Response(null, { status: page })
        : Response.json(page),
    );
  };
  const history = {
    api: API,
    deviceId: "cam",
    kind: "ding" as const,
    since: SINCE,
  };
  return { asked, found: readRecordings(history, request) };
}
const FIRST = "?event_types=ding";

describe("the official history reader", () => {
  it("finds a press on page two, after an empty page and beside a bad row, and does not call the read complete (K10)", async () => {
    const { found, asked } = read({
      [FIRST]: { data: [], links: { next: "?page=2" } },
      "?page=2": {
        data: [{ type: "history-events", id: 7 }, row("press", 200_000)],
        links: { next: null },
      },
    });
    expect(await found).toEqual({
      recordings: [
        expect.objectContaining({
          sourceId: "press",
          startedAt: 200_000,
          endedAt: 210_000,
        }),
      ],
      isComplete: false,
      runningSince: undefined,
      starts: [{ sourceId: "press", startedAt: 200_000 }],
    });
    expect(asked).toHaveLength(2);
  });

  it("keeps what it read before a page failed, and does not call the read complete", async () => {
    const { found } = read({
      [FIRST]: { data: [row("press", 200_000)], links: { next: "?page=2" } },
      "?page=2": 503,
    });
    const { recordings, isComplete, failure } = await found;
    expect(recordings.map((r) => r.sourceId)).toEqual(["press"]);
    expect(isComplete).toBe(false);
    expect(failure).toBeInstanceOf(RecordingHistoryError);
  });

  it("finds a press on a third page, after two pages that ran from new to old", async () => {
    const { found, asked } = read({
      [FIRST]: { data: [row("new", 200_000)], links: { next: "?page=2" } },
      "?page=2": { data: [row("old", 40_000)], links: { next: "?page=3" } },
      "?page=3": { data: [row("press", 300_000)] },
    });
    const { recordings, isComplete } = await found;
    expect(recordings.map((r) => r.sourceId)).toEqual(["new", "press"]);
    expect(isComplete).toBe(true);
    expect(asked).toHaveLength(3);
  });

  /** Forty pages with one row each, which starts at the time that `startOf` gives. */
  function longHistory(startOf: (page: number) => number) {
    return Object.fromEntries(
      Array.from({ length: 40 }, (_, n) => [
        n === 0 ? FIRST : `?page=${String(n)}`,
        {
          data: [row(`r${String(n)}`, startOf(n))],
          links: { next: `?page=${String(n + 1)}` },
        },
      ]),
    );
  }

  it.each([
    [
      "complete, when they ran from new to old past the time asked",
      (n: number) => 200_000 - n * 9_000,
      true,
    ],
    [
      "incomplete, when they did not come that far",
      (n: number) => 900_000 - n * 9_000,
      false,
    ],
    [
      "incomplete, when a page broke the order",
      (n: number) => (n === 7 ? 500_000 : 200_000 - n * 9_000),
      false,
    ],
  ])(
    "reads twenty pages of a long history and calls it %s",
    async (_title, startOf, expected) => {
      const { found, asked } = read(longHistory(startOf));
      expect((await found).isComplete).toBe(expected);
      expect(asked).toHaveLength(20);
    },
  );

  it("finds a newer press on the pages after an old one", async () => {
    const { found, asked } = read({
      [FIRST]: { data: [row("old", 40_000)], links: { next: "?page=2" } },
      "?page=2": { data: [row("press", 300_000)], links: { next: "?page=3" } },
      "?page=3": { data: [row("older", 30_000)], links: { next: "?page=4" } },
      "?page=4": { data: [row("last", 400_000)] },
    });
    const { recordings, isComplete } = await found;
    expect(recordings.map((r) => r.sourceId)).toEqual(["press", "last"]);
    expect(isComplete).toBe(true);
    expect(asked).toHaveLength(4);
  });

  it("does not take a recording that ends before it starts, keeps the others, and does not call the read complete", async () => {
    const { found } = read({
      [FIRST]: {
        data: [
          row("reversed", 300_000, { end: 240_000 }),
          row("press", 200_000),
        ],
      },
    });
    const { recordings, isComplete } = await found;
    expect(recordings.map((r) => r.sourceId)).toEqual(["press"]);
    expect(isComplete).toBe(false);
  });

  it("goes on past an old last row when the page is not in order", async () => {
    const { found } = read({
      [FIRST]: {
        data: [row("old", 40_000), row("new", 200_000), row("older", 30_000)],
        links: { next: "?page=2" },
      },
      "?page=2": { data: [row("press", 300_000)] },
    });
    const { recordings } = await found;
    expect(recordings.map((r) => r.sourceId)).toEqual(["new", "press"]);
  });

  it("does not call a read complete at its page limit", async () => {
    const pages: Record<string, unknown> = {
      [FIRST]: { data: [], links: { next: "?page=1" } },
    };
    for (let n = 1; n < 40; n += 1)
      pages[`?page=${String(n)}`] = {
        data: [],
        links: { next: `?page=${String(n + 1)}` },
      };
    const { found, asked } = read(pages);
    expect((await found).isComplete).toBe(false);
    expect(asked).toHaveLength(20);
  });

  it.each([
    "https://elsewhere.test/v1/history/devices/cam/events?page=2",
    "/v1/history/devices/other/events?page=2",
    "https://[bad",
    FIRST,
  ])("never takes the access token to %s", async (next) => {
    const { found, asked } = read({ [FIRST]: { data: [], links: { next } } });
    const { isComplete, failure } = await found;
    expect(isComplete).toBe(false);
    expect(failure).toBeInstanceOf(RecordingHistoryError);
    expect(asked).toHaveLength(1);
  });

  it.each([
    ["ended before the time asked", SINCE - 10_000],
    ["is still running", null],
  ])(
    "gives a recording listed twice its earliest start, also from a row that %s",
    async (_title, end) => {
      const early = SINCE - 20_000;
      const { found } = read({
        [FIRST]: {
          data: [row("twice", SINCE + 2_000), row("twice", early, { end })],
        },
      });
      const { recordings, starts } = await found;
      expect(recordings).toMatchObject([
        { sourceId: "twice", startedAt: early, endedAt: SINCE + 12_000 },
      ]);
      expect(starts).toContainEqual({ sourceId: "twice", startedAt: early });
    },
  );

  it("reports a recording still running, and leaves out other kinds and cameras", async () => {
    const { found } = read({
      [FIRST]: {
        data: [
          row("running", 300_000, { end: null }),
          row("motion", 250_000, { event_type: "motion" }),
          row("other", 240_000, {}, "other-cam"),
        ],
      },
    });
    expect(await found).toEqual({
      recordings: [],
      isComplete: true,
      runningSince: 300_000,
      starts: [{ sourceId: "running", startedAt: 300_000 }],
    });
  });

  it("takes the subtype and the only lens, and ignores either in another shape (K11)", async () => {
    const { found } = read({
      [FIRST]: {
        data: [
          row("a", 300_000, { sub_type: "human", component_ids: ["lens"] }),
          row("b", 200_000, { sub_type: 4, component_ids: ["one", "two"] }),
          row("c", 150_000, { sub_type: "" }),
          row("d", 120_000, { component_ids: [""] }),
        ],
      },
    });
    expect((await found).recordings).toMatchObject([
      { subType: "human", lens: "lens" },
      { subType: undefined, lens: undefined },
      { subType: undefined, lens: undefined },
      { subType: undefined, lens: undefined },
    ]);
  });

  it.each([
    ["a refusal", { [FIRST]: 503 }],
    ["another shape", { [FIRST]: { rows: [] } }],
  ])("throws on %s", async (_title, pages) => {
    await expect(read(pages).found).rejects.toThrow(RecordingHistoryError);
  });
});
