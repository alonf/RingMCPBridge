// Whether a household's event may be pushed now, and when a saved push has to wait (006, F01).
import { expect, it } from "vitest";
import type { PushOrigin } from "../../src/core/clients/delivery/index.ts";
import type { PriorityPolicy } from "../../src/core/engines/classify/index.ts";
import type {
  HealthSnapshot,
  LocationState,
} from "../../src/core/access/state/index.ts";
import {
  afterHeartbeat,
  afterRefresh,
  afterSessionOpened,
  asOf,
  type HealthView,
} from "../../src/core/engines/health/index.ts";
import type { EventTopics } from "../../src/core/managers/event/index.ts";
import { PushPermissions } from "../../src/host/push-permission.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import { PubSub } from "../../src/utilities/pub-sub/index.ts";

const NOW = 1_000_000_000;
const OFFLINE_AFTER_MS = 120_000;
const HEARTBEAT_MS = 15_000;
const POLICY: PriorityPolicy = {
  lateAfterMs: 0,
  defaultPriority: "LOW",
  rules: [],
  sharedLocationKinds: ["alarm.triggered"],
};
const ORIGIN: PushOrigin = {
  locationId: "loc-1",
  kind: "doorbell.ding",
  sharedAtIngest: false,
  isSaved: false,
};
const signal = new AbortController().signal;

interface Case {
  readonly ownership?: "owned" | "shared";
  readonly sharedAtIngest?: boolean;
  readonly isSaved?: boolean;
  readonly kind?: string;
  /** How long ago the home gave a sign of life. */
  readonly silentMs?: number;
  readonly isOwed?: boolean;
}

function answer(test: Case) {
  const health = {
    home_link_status: "up",
    home_link_since: NOW - 10_000,
    as_of: NOW - (test.silentMs ?? 0),
    ...(test.isOwed && { refresh_owed_since: NOW - 60_000 }),
  } as HealthSnapshot;
  const permissions = new PushPermissions({
    state: {
      health: () => Promise.resolve(health),
      location: () =>
        Promise.resolve(
          test.ownership && ({ ownership: test.ownership } as LocationState),
        ),
    },
    events: new PubSub<EventTopics>(() => undefined),
    leaseTerm: () => signal,
    priorityPolicy: POLICY,
    clock: new FakeClock(NOW),
    homeOfflineAfterMs: OFFLINE_AFTER_MS,
  });
  return permissions.ask(
    {
      ...ORIGIN,
      ...(test.kind !== undefined && { kind: test.kind }),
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

/** A connected home and its saved push, with the health as the engine's own rules change it. */
function connectedHome() {
  const clock = new FakeClock(NOW);
  let health: HealthView = afterRefresh(
    afterSessionOpened(undefined, "1.0.0", NOW),
  );
  const held = Promise.withResolvers<undefined>();
  let isHealthHeld = false;
  // The value is read at once. It arrives late when the test holds it back.
  const readHealth = async () => {
    const read = health;
    if (isHealthHeld) await held.promise;
    return read;
  };
  /** A core on the same database, with messages and lease terms of its own. */
  const core = () => {
    const events = new PubSub<EventTopics>(() => undefined);
    let term: object | undefined = {};
    const permissions = new PushPermissions({
      events,
      leaseTerm: () => term,
      state: {
        health: readHealth,
        location: () =>
          Promise.resolve({ ownership: "owned" } as LocationState),
      },
      priorityPolicy: POLICY,
      clock,
      homeOfflineAfterMs: OFFLINE_AFTER_MS,
    });
    return {
      ask: (options = { isHealthHeld: false }) => {
        isHealthHeld = options.isHealthHeld;
        return permissions.ask({ ...ORIGIN, isSaved: true }, signal);
      },
      storeInventory: () => {
        health = afterRefresh(health);
        events.publish("inventory.paid", {});
        return events.drain();
      },
      endTerm: () => {
        term = undefined;
      },
      startTerm: () => {
        term = {};
      },
    };
  };
  const beat = (ringSession: "ok" | "unavailable" = "ok") => {
    health = afterHeartbeat(
      health,
      { ring_session: ringSession, outbox_depth: 0, inventory_owed: false },
      clock.now(),
    );
  };
  return {
    ...core(),
    releaseHealth: () => {
      held.resolve(undefined);
    },
    /** Another core, which takes the lease over. */
    nextCore: core,
    /** Time passes without a sign of life. */
    silence: (ms: number) => clock.advance(ms),
    reconnect: () => {
      // As the Event manager does it: from the view as of now.
      const now = clock.now();
      const view = asOf(health, now, { homeOfflineAfterMs: OFFLINE_AFTER_MS });
      health = afterSessionOpened(view, "1.0.0", now);
    },
    /** Time passes with a heartbeat every 15 seconds. */
    pass: async (ms: number, ringSession?: "ok" | "unavailable") => {
      for (let passed = 0; passed < ms; passed += HEARTBEAT_MS) {
        await clock.advance(HEARTBEAT_MS);
        beat(ringSession);
      }
    },
  };
}

it.each(["ok", "unavailable"] as const)(
  "waits for the new inventory after a quick reconnect, with the Ring session %s before (RW)",
  async (ringSession) => {
    const home = connectedHome();
    await home.pass(60 * 60_000, ringSession);
    home.reconnect();
    expect(await home.ask()).toBe("unknown");
    await home.storeInventory();
    expect(await home.ask()).toBe("allowed");
  },
);

it("stops waiting after 5 minutes for an inventory that does not come, also when the home reconnects (006, F01)", async () => {
  const home = connectedHome();
  home.reconnect();
  expect(await home.ask()).toBe("unknown");
  await home.pass(4 * 60_000);
  home.reconnect();
  expect(await home.ask()).toBe("unknown");
  await home.pass(60_000);
  expect(await home.ask()).toBe("allowed");
});

it.each(["ok", "unavailable"] as const)(
  "waits again for the next inventory, with the Ring session %s all the time (RW)",
  async (ringSession) => {
    const home = connectedHome();
    await home.pass(60_000, ringSession);
    home.reconnect();
    expect(await home.ask()).toBe("unknown");
    await home.pass(5 * 60_000, ringSession);
    expect(await home.ask()).toBe("allowed");
    // Nothing waits any more when the inventory comes at last, so nobody asks then.
    await home.storeInventory();
    await home.pass(60_000, ringSession);
    home.reconnect();
    expect(await home.ask()).toBe("unknown");
  },
);

it("waits again when the core gets the lease back after another one had it (RW)", async () => {
  const first = connectedHome();
  first.reconnect();
  expect(await first.ask()).toBe("unknown");
  first.endTerm();
  const second = first.nextCore();
  await second.storeInventory();
  await first.pass(6 * 60_000);
  second.endTerm();
  first.startTerm();
  first.reconnect();
  expect(await first.ask()).toBe("unknown");
  await first.storeInventory();
  expect(await first.ask()).toBe("allowed");
});

it("waits again when the home comes back after it was offline, also when no push asked meanwhile (RW)", async () => {
  const home = connectedHome();
  home.reconnect();
  expect(await home.ask()).toBe("unknown");
  await home.pass(5 * 60_000);
  expect(await home.ask()).toBe("allowed");
  await home.silence(6 * 60_000);
  home.reconnect();
  expect(await home.ask()).toBe("unknown");
});

it("does not take a wait over to the next inventory when this one is stored during the question (RW)", async () => {
  const home = connectedHome();
  home.reconnect();
  const answer = home.ask({ isHealthHeld: true });
  await home.storeInventory();
  home.releaseHealth();
  expect(await answer).toBe("unknown");
  expect(await home.ask()).toBe("allowed");
  await home.pass(6 * 60_000);
  home.reconnect();
  expect(await home.ask()).toBe("unknown");
});
