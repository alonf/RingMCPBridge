// The official client behind the shared gate (iteration 005, R02; FR-026, K15).
import { expect, it } from "vitest";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import {
  OFFICIAL_CALL_LIMITS,
  RingCallGate,
} from "../../src/connector/access/ring-adapter/call-limits.ts";
import { ringClient } from "../../src/connector/access/ring-partner/client.ts";

const signal = new AbortController().signal;

function setup(answer: () => Promise<Response>) {
  const clock = new FakeClock(0);
  const gate = new RingCallGate(clock, OFFICIAL_CALL_LIMITS, () => 1);
  const starts: number[] = [];
  const client = ringClient(
    "app",
    "secret",
    () => {
      starts.push(clock.now());
      return answer();
    },
    gate,
  );
  const household = (priority?: "live") =>
    client
      .currentCameraHousehold("token", "cam", signal, priority)
      .catch((error: unknown) => (error instanceof Error ? error.name : ""));
  return { clock, client, gate, starts, household };
}

it("spaces its requests, and sends each access token only through its turn", async () => {
  const empty = () => Promise.resolve(Response.json({ data: [] }));
  const { clock, client, starts } = setup(empty);
  const reads = (["ding", "motion"] as const).map((kind) =>
    client.recordings("token", "cam", kind, 0, signal),
  );
  await clock.advance(1_000);
  for (const read of await Promise.all(reads))
    expect(read).toMatchObject({ recordings: [], isComplete: true });
  expect(starts).toEqual([0, 200]);
});

it.each([
  [
    "a server error",
    () => Promise.resolve(new Response(null, { status: 503 })),
  ],
  [
    "too many requests",
    () => Promise.resolve(new Response(null, { status: 429 })),
  ],
  ["no answer", () => Promise.reject(new TypeError("fetch failed"))],
])(
  "backs off and pauses after %s, but not for a callback",
  async (_t, answer) => {
    const { clock, gate, starts, household } = setup(answer);
    for (let n = 0; n < 5; n += 1) {
      const read = household();
      await clock.advance(33_000);
      await read;
    }
    expect(starts).toHaveLength(5);
    expect(gate.isPaused).toBe(true);
    expect(await household()).toBe("RingAdapterError");
    expect(starts).toHaveLength(5);
    await household("live");
    expect(starts).toHaveLength(6);
  },
);

it("does not count a refusal that says nothing about Ring's health", async () => {
  const { clock, gate, household } = setup(() =>
    Promise.resolve(new Response(null, { status: 404 })),
  );
  for (let n = 0; n < 6; n += 1) {
    const read = household();
    await clock.advance(1_000);
    await read;
  }
  expect(gate.isPaused).toBe(false);
});
