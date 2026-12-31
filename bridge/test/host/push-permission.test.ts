// Whether a household's event may be pushed now, and when a saved push has to wait (006, F01).
import { expect, it } from "vitest";
import type {
  HealthSnapshot,
  LocationState,
} from "../../src/core/access/state/index.ts";
import { pushPermission } from "../../src/host/push-permission.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";

const NOW = 1_000_000_000;
const OFFLINE_AFTER_MS = 120_000;
const signal = new AbortController().signal;

interface Case {
  readonly ownership?: "owned" | "shared";
  readonly sharedAtIngest?: boolean;
  readonly isSaved?: boolean;
  readonly kind?: string;
  /** How long ago the home gave a sign of life. */
  readonly silentMs?: number;
  readonly isOwed?: boolean;
  /** How long the home has been connected. */
  readonly connectedMs?: number;
}

function answer(test: Case) {
  const health = {
    home_link_status: "up",
    home_link_since: NOW - (test.connectedMs ?? 10_000),
    as_of: NOW - (test.silentMs ?? 0),
    ...(test.isOwed && { refresh_owed_since: NOW - 60_000 }),
  } as HealthSnapshot;
  return pushPermission(
    {
      state: {
        health: () => Promise.resolve(health),
        location: () =>
          Promise.resolve(
            test.ownership && ({ ownership: test.ownership } as LocationState),
          ),
      },
      priorityPolicy: {
        lateAfterMs: 0,
        defaultPriority: "LOW",
        rules: [],
        sharedLocationKinds: ["alarm.triggered"],
      },
      clock: new FakeClock(NOW),
      homeOfflineAfterMs: OFFLINE_AFTER_MS,
    },
    {
      locationId: "loc-1",
      kind: test.kind ?? "doorbell.ding",
      sharedAtIngest: test.sharedAtIngest ?? false,
      isSaved: test.isSaved ?? false,
    },
    signal,
  );
}

it.each<[string, Case, string]>([
  ["an owned household", { ownership: "owned" }, "allowed"],
  ["a household that State does not hold", {}, "unknown"],
  [
    "a household that became shared after the event",
    { ownership: "shared", kind: "alarm.triggered" },
    "refused",
  ],
  [
    "a kind that a shared household pushes",
    { ownership: "shared", kind: "alarm.triggered", sharedAtIngest: true },
    "allowed",
  ],
  [
    "another kind of a shared household",
    { ownership: "shared", sharedAtIngest: true },
    "refused",
  ],
  [
    "a saved push while the connected home still owes its inventory",
    { ownership: "owned", isSaved: true, isOwed: true },
    "unknown",
  ],
  [
    "a live event at that time",
    { ownership: "owned", isOwed: true },
    "allowed",
  ],
  [
    "a saved push while the home is offline",
    {
      ownership: "owned",
      isSaved: true,
      isOwed: true,
      silentMs: OFFLINE_AFTER_MS,
    },
    "allowed",
  ],
  [
    "a saved push once the inventory is stored",
    { ownership: "owned", isSaved: true },
    "allowed",
  ],
])("answers for %s", async (_name, test, expected) => {
  expect(await answer(test)).toBe(expected);
});

it.fails(
  "stops waiting for an inventory that does not come (006, F01)",
  async () => {
    const waiting = {
      ownership: "owned",
      isSaved: true,
      isOwed: true,
    } as const;
    expect(await answer({ ...waiting, connectedMs: 299_999 })).toBe("unknown");
    expect(await answer({ ...waiting, connectedMs: 300_000 })).toBe("allowed");
  },
);
