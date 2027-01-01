// The limits on every outgoing Ring call (FR-026, FR-042, R25; spec Edge Cases "Ring blocks or
// rate-limits the bridge"). Every call to either of Ring's APIs waits in one queue:
//   - one call at a time. Ring's signed callbacks go first and history reads last (iteration 005,
//     K15). A callback's call does not wait for the end of another one either: that can be a
//     recording's request, which takes longer than Ring waits for the callback's answer.
// Each API has a gate of its own to that queue:
//   - each call starts at least `spacingMs` after that API's last one, so there is no burst. A call
//     that reaches Ring later than its turn began books the spacing again from then;
//   - after a `ring_unavailable` failure, the next call waits a growing, randomised backoff;
//   - after 5 such failures in a row the circuit opens: calls are refused without reaching Ring,
//     and one probe goes through each minute. A success closes it.
// Calls already waiting when the circuit opens are refused too. Only `ring_unavailable` counts as
// a failure: a lost session, an abort or any other error neither counts nor keeps a probe slot.
import type { Cancel, Clock } from "../../../utilities/clock/index.ts";
import { RingAdapterError } from "./ring-adapter-error.ts";

/** How the wait grows after consecutive failures. */
export interface BackoffPolicy {
  readonly initialMs: number;
  readonly capMs: number;
}

/** When the circuit opens and how often it probes. */
export interface CircuitPolicy {
  readonly failureThreshold: number;
  readonly probeIntervalMs: number;
}

/** The gate's settings. */
export interface RingCallLimits {
  /** The least time between the starts of two calls to one API. */
  readonly spacingMs: number;
  readonly backoff: BackoffPolicy;
  readonly circuit: CircuitPolicy;
}

/** The bridge's settings: R25's backoff (2 s doubling to a 60 s cap) and circuit (5, 1 minute). */
export const RING_CALL_LIMITS: RingCallLimits = {
  spacingMs: 1_000,
  backoff: { initialMs: 2_000, capMs: 60_000 },
  circuit: { failureThreshold: 5, probeIntervalMs: 60_000 },
};

/**
 * The official API's settings. Ring documents 100 requests a second for each partner (research.md
 * "Limits"), so its calls start closer together than the community API's [P].
 */
export const OFFICIAL_CALL_LIMITS: RingCallLimits = {
  ...RING_CALL_LIMITS,
  spacingMs: 200,
};

const PAUSED_MESSAGE =
  "Ring calls are paused after repeated failures; one try is made each minute.";

/**
 * The wait before the next call after `failures` failures in a row: a random time between half
 * and all of `initialMs × 2^(failures − 1)`, capped at `capMs`. No failures, no wait.
 */
export function backoffDelayMs(
  failures: number,
  policy: BackoffPolicy,
  random: () => number,
): number {
  if (failures < 1) {
    return 0;
  }
  const ceiling = Math.min(
    policy.capMs,
    policy.initialMs * 2 ** (failures - 1),
  );
  const half = ceiling / 2;
  return Math.round(half + half * random());
}

/** What the circuit allows now: an ordinary call, the minute's probe, or nothing. */
export type CircuitAdmission = "call" | "probe" | "refuse";

/** Counts failures in a row and opens after the threshold, probing once per interval. */
export class Circuit {
  readonly #clock: Clock;
  readonly #policy: CircuitPolicy;
  #failures = 0;
  #nextProbeAt = 0;
  #probing = false;

  constructor(clock: Clock, policy: CircuitPolicy) {
    this.#clock = clock;
    this.#policy = policy;
  }

  /** Failures in a row since the last success. */
  get failures(): number {
    return this.#failures;
  }

  get isOpen(): boolean {
    return this.#failures >= this.#policy.failureThreshold;
  }

  /** Whether `admit` would refuse a call now. */
  get refuses(): boolean {
    return (
      this.isOpen && (this.#probing || this.#clock.now() < this.#nextProbeAt)
    );
  }

  admit(): CircuitAdmission {
    if (!this.isOpen) {
      return "call";
    }
    if (this.refuses) {
      return "refuse";
    }
    this.#probing = true;
    return "probe";
  }

  succeeded(): void {
    this.#failures = 0;
    this.#probing = false;
  }

  failed(): void {
    this.#failures += 1;
    this.#probing = false;
    if (this.isOpen) {
      this.#nextProbeAt = this.#clock.now() + this.#policy.probeIntervalMs;
    }
  }

  /** A call ended without saying whether Ring is up; a probe slot is freed. */
  ended(): void {
    this.#probing = false;
  }
}

/**
 * Who goes first when several calls wait: `live` for Ring's signed callback, whose alert someone
 * waits for, and `background` for history that nobody waits for.
 */
export type RingCallPriority = "live" | "normal" | "background";

const PRIORITY_RANK: Readonly<Record<RingCallPriority, number>> = {
  live: 0,
  normal: 1,
  background: 2,
};

interface Waiter {
  readonly rank: number;
  /** When its own API's spacing and backoff end. */
  readonly notBefore: () => number;
  /** True when its own API's circuit is open: it leaves the queue without a call. */
  readonly isRefused: () => boolean;
  /** Books its own API's spacing as its turn begins. */
  readonly onStart: () => void;
  readonly start: (admitted: boolean) => void;
}

/**
 * The one queue for every call to Ring (FR-026): one call at a time, but for a live one, which can
 * start beside another. The next caller is chosen when a call can start, not before, so a live
 * call never waits behind one that is only waiting for its backoff.
 */
export class RingCallTurns {
  readonly #clock: Clock;
  // In the order they came.
  readonly #waiting = new Set<Waiter>();
  #running = 0;
  #cancelTimer: Cancel = () => undefined;

  constructor(clock: Clock) {
    this.#clock = clock;
  }

  /**
   * Waits for a turn. Resolves with what ends the turn, or with `undefined` when the call is
   * refused. Rejects with the signal's reason if it aborts first.
   */
  take(
    call: Omit<Waiter, "start">,
    signal: AbortSignal,
  ): Promise<(() => void) | undefined> {
    return new Promise((resolve, reject) => {
      if (signal.aborted) {
        reject(signal.reason as Error);
        return;
      }
      const onAbort = (): void => {
        this.#waiting.delete(waiter);
        reject(signal.reason as Error);
        this.#next();
      };
      const waiter: Waiter = {
        ...call,
        start: (admitted) => {
          signal.removeEventListener("abort", onAbort);
          if (admitted) call.onStart();
          resolve(admitted ? this.#begin() : undefined);
        },
      };
      signal.addEventListener("abort", onAbort, { once: true });
      this.#waiting.add(waiter);
      this.#next();
    });
  }

  #begin(): () => void {
    this.#running += 1;
    return () => {
      this.#running -= 1;
      this.#next();
    };
  }

  #next(): void {
    this.#cancelTimer();
    for (const waiter of [...this.#waiting].filter((w) => w.isRefused())) {
      this.#waiting.delete(waiter);
      waiter.start(false);
    }
    const now = this.#clock.now();
    const candidates = [...this.#waiting].filter(
      (w) => this.#running === 0 || w.rank === PRIORITY_RANK.live,
    );
    // A stable sort keeps the order they came in for equal ranks.
    const [first] = candidates
      .filter((w) => w.notBefore() <= now)
      .sort((a, b) => a.rank - b.rank);
    if (first) {
      this.#waiting.delete(first);
      first.start(true);
      this.#next();
      return;
    }
    if (candidates.length === 0) return;
    const at = Math.min(...candidates.map((w) => w.notBefore()));
    this.#cancelTimer = this.#clock.schedule(at - now, () => {
      this.#next();
    });
  }
}

function isRingUnavailable(error: unknown): boolean {
  return error instanceof RingAdapterError && error.kind === "ring_unavailable";
}

/** How one call passes the gate. */
export interface RingCallOptions<T> {
  /** `normal` when left out. */
  readonly priority?: RingCallPriority;
  /**
   * False for a read the library answers from its own memory: its success proves nothing about
   * Ring, so it does not close the circuit (CP-09 review round 5).
   */
  readonly reachesRing?: boolean;
  /** Whether an answer that did not throw still says that Ring is failing. */
  readonly isFailure?: (value: T) => boolean;
}

/**
 * The gate to one of Ring's APIs. Each has its own backoff and circuit, so an outage of one never
 * stops the other. Gates given the same `turns` share one queue and its spacing.
 */
export class RingCallGate {
  readonly #clock: Clock;
  readonly #limits: RingCallLimits;
  readonly #random: () => number;
  readonly #circuit: Circuit;
  readonly #turns: RingCallTurns;
  #nextStartAt = Number.NEGATIVE_INFINITY;
  #holdUntil = Number.NEGATIVE_INFINITY;

  constructor(
    clock: Clock,
    limits: RingCallLimits = RING_CALL_LIMITS,
    random: () => number = Math.random,
    turns: RingCallTurns = new RingCallTurns(clock),
  ) {
    this.#clock = clock;
    this.#limits = limits;
    this.#random = random;
    this.#circuit = new Circuit(clock, limits.circuit);
    this.#turns = turns;
  }

  /** True while the circuit is open and calls are refused between probes. */
  get isPaused(): boolean {
    return this.#circuit.isOpen;
  }

  /**
   * Books the spacing again from now. For work whose Ring call starts later than its turn did,
   * such as one that first waits for an earlier call to end: the next call then starts at least
   * `spacingMs` after this one really reached Ring.
   */
  markCallStarted(): void {
    this.#nextStartAt = this.#clock.now() + this.#limits.spacingMs;
  }

  /**
   * Runs `work` when its turn comes. Throws `RingAdapterError` (`ring_unavailable`) without
   * calling Ring while the circuit is open, the signal's reason if it aborts first, and whatever
   * `work` throws. A live call passes the backoff and the circuit: Ring sends few of them, and
   * stops waiting for the answer after 5 seconds.
   */
  async call<T>(
    signal: AbortSignal,
    work: (signal: AbortSignal) => Promise<T>,
    options: RingCallOptions<T> = {},
  ): Promise<T> {
    const { priority = "normal", reachesRing = true, isFailure } = options;
    const isLive = priority === "live";
    const release = await this.#turns.take(
      {
        rank: PRIORITY_RANK[priority],
        notBefore: () =>
          isLive
            ? this.#nextStartAt
            : Math.max(this.#nextStartAt, this.#holdUntil),
        isRefused: () => !isLive && this.#circuit.refuses,
        onStart: () => {
          this.markCallStarted();
        },
      },
      signal,
    );
    if (release === undefined) {
      throw new RingAdapterError("ring_unavailable", PAUSED_MESSAGE);
    }
    try {
      if (!isLive) this.#circuit.admit();
      const value = await work(signal);
      if (isFailure?.(value)) this.#failed();
      else if (reachesRing) this.#circuit.succeeded();
      else this.#circuit.ended();
      return value;
    } catch (error) {
      if (isRingUnavailable(error)) this.#failed();
      else this.#circuit.ended();
      throw error;
    } finally {
      release();
    }
  }

  #failed(): void {
    this.#circuit.failed();
    const { backoff } = this.#limits;
    this.#holdUntil =
      this.#clock.now() +
      backoffDelayMs(this.#circuit.failures, backoff, this.#random);
  }
}
