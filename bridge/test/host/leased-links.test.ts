// The lease guard on Event's intake (T027 part 2): while the lease is held, each message reaches
// Event; while it is not, each is refused as `unavailable` and Event sees nothing, so the message
// stays unacked and the home sends it again. Also what runs before a term's first event (006, R01).
import { describe, expect, it } from "vitest";
import { EventError } from "../../src/core/managers/event/index.ts";
import type {
  EventIntake,
  HomeLinkSession,
  IncomingHeartbeat,
  IncomingInventory,
  IncomingDeviceState,
} from "../../src/core/managers/event/index.ts";
import type { AdminManager } from "../../src/core/managers/admin/index.ts";
import type { EventManager } from "../../src/core/managers/event/index.ts";
import {
  LEASE_CHECK_MS,
  LeasedLinks,
  leasedIntake,
} from "../../src/host/leased-links.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import { Logger } from "../../src/utilities/logging/index.ts";
import { RecordingIntake } from "../support/index.ts";

const SESSION: HomeLinkSession = {
  session_id: "session-1",
  key_id: "key-1",
  connector_version: "0.1.0",
  version: 1,
};

function never(): AbortSignal {
  return new AbortController().signal;
}

/** Every intake call once, with bodies the recorder does not look into. */
function everyCall(intake: EventIntake): Promise<unknown>[] {
  return [
    intake.homeSessionOpened(SESSION, never()),
    intake.inventory({} as IncomingInventory, SESSION, never()),
    intake.deviceState({} as IncomingDeviceState, SESSION, never()),
    intake.heartbeat({} as IncomingHeartbeat, SESSION, never()),
  ];
}

describe("Event's intake under the lease", () => {
  it("hands every message to Event while the lease is held", async () => {
    const event = new RecordingIntake();

    await Promise.all(everyCall(leasedIntake(event, { held: true })));

    expect(event.calls.map((call) => call.method)).toEqual([
      "homeSessionOpened",
      "inventory",
      "deviceState",
      "heartbeat",
    ]);
  });

  it("refuses every message as unavailable while the lease is not held, and Event sees none", async () => {
    const event = new RecordingIntake();
    const lease = { held: true };
    const intake = leasedIntake(event, lease);
    lease.held = false;

    const outcomes = await Promise.allSettled(everyCall(intake));

    for (const outcome of outcomes) {
      expect(outcome.status).toBe("rejected");
      if (outcome.status === "rejected") {
        expect(outcome.reason).toBeInstanceOf(EventError);
        expect(outcome.reason).toMatchObject({ kind: "unavailable" });
      }
    }
    expect(event.calls).toEqual([]);
  });
});

describe("the preparation of a lease term", () => {
  /** Lets the steps after a settled promise run. */
  const settle = () => new Promise((resolve) => setImmediate(resolve));

  function gate() {
    const clock = new FakeClock(0);
    const lease = { held: true };
    const lines: string[] = [];
    const attempts: {
      readonly signal: AbortSignal;
      readonly resolve: () => void;
      readonly reject: (error: Error) => void;
    }[] = [];
    let terms = 0;
    const links = new LeasedLinks({
      lease,
      clock,
      logger: new Logger({
        sink: (line) => lines.push(line),
        now: () => clock.now(),
        minLevel: "debug",
      }),
      prepareTerm: (signal) => {
        const attempt = Promise.withResolvers<undefined>();
        attempts.push({
          signal,
          resolve: () => {
            attempt.resolve(undefined);
          },
          reject: attempt.reject,
        });
        return attempt.promise;
      },
      newEvent: () => {
        terms += 1;
        return {
          stop: () => Promise.resolve(),
          maintenance: () => Promise.resolve(),
        } as unknown as EventManager;
      },
      link: {
        admin: {} as AdminManager,
        clock,
        logger: new Logger({
          sink: () => undefined,
          now: () => 0,
          minLevel: "debug",
        }),
      },
    });
    const errors = () =>
      lines.filter((line) =>
        line.includes("core_lease_term_preparation_failed"),
      ).length;
    return { clock, lease, links, attempts, terms: () => terms, errors };
  }

  it("serves no link until it has finished", async () => {
    const test = gate();
    test.links.start();
    await test.clock.advance(5 * LEASE_CHECK_MS);
    expect(test.attempts).toHaveLength(1);
    expect(test.links.serving).toBe(false);

    test.attempts[0]?.resolve();
    await settle();
    expect(test.links.serving).toBe(true);
    await test.links.stop();
  });

  it("tries again after a failure, with one log line for a run of failures", async () => {
    const test = gate();
    test.links.start();
    for (let i = 0; i < 3; i++) {
      test.attempts[i]?.reject(new Error("store down"));
      await settle();
      await test.clock.advance(LEASE_CHECK_MS);
    }
    expect(test.links.serving).toBe(false);
    expect(test.errors()).toBe(1);

    test.attempts[3]?.resolve();
    await settle();
    expect(test.links.serving).toBe(true);
    await test.links.stop();
  });

  it("starts no term when the lease was lost meanwhile, and prepares again for the next one", async () => {
    const test = gate();
    test.links.start();
    test.lease.held = false;
    await test.clock.advance(LEASE_CHECK_MS);
    expect(test.attempts[0]?.signal.aborted).toBe(true);
    test.lease.held = true;
    test.attempts[0]?.resolve();
    await settle();
    expect(test.terms()).toBe(0);

    await test.clock.advance(LEASE_CHECK_MS);
    test.attempts[1]?.resolve();
    await settle();
    expect(test.terms()).toBe(1);
    await test.links.stop();
  });

  it("gives each term its own identity, and none without the lease (006, RW)", async () => {
    const test = gate();
    test.links.start();
    expect(test.links.currentTerm).toBeUndefined();
    test.attempts[0]?.resolve();
    await settle();
    const first = test.links.currentTerm;
    expect(first).toBeDefined();

    test.lease.held = false;
    expect(test.links.currentTerm).toBeUndefined();
    await test.clock.advance(LEASE_CHECK_MS);
    await settle();
    test.lease.held = true;
    await test.clock.advance(LEASE_CHECK_MS);
    test.attempts[1]?.resolve();
    await settle();
    expect(test.links.currentTerm).toBeDefined();
    expect(test.links.currentTerm).not.toBe(first);
    await test.links.stop();
  });

  it("is aborted by a stop, which waits for it and starts no term", async () => {
    const test = gate();
    test.links.start();
    const stopped = test.links.stop();
    expect(test.attempts[0]?.signal.aborted).toBe(true);
    test.attempts[0]?.reject(new Error("aborted"));
    await stopped;
    expect(test.terms()).toBe(0);
    expect(test.errors()).toBe(0);
  });
});
