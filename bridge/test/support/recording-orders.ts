// Runs the recording journal through every order in which Ring's evidence can arrive (iteration 005,
// RW; K1, K6, K18), on real SQLite files. The file is closed and opened again between all steps, so each order also covers a restart
// at every point. The judge below tries every way to explain the evidence. It shares no code with
// the matching engine.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach } from "vitest";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import { OutboxStore } from "../../src/connector/access/outbox-store/index.ts";
import type {
  OfficialRecording,
  RecordingRoute,
} from "../../src/connector/access/outbox-store/index.ts";

const START = Date.UTC(2026, 11, 7, 9, 0, 0);
const SECOND = 1_000;
const signal = new AbortController().signal;

export interface Press {
  readonly id: string;
  readonly at: number;
  readonly lens?: string | undefined;
}
export interface Recording {
  readonly id: string;
  readonly from: number;
  readonly to: number;
  readonly lens?: string | undefined;
}
export type Step =
  | { readonly press: Press }
  | {
      readonly listed: readonly Recording[];
      readonly holdAfter?: number | undefined;
    };
export interface Case {
  readonly name: string;
  readonly steps: readonly Step[];
  /** Ring moved a recording's start, so an event sent earlier can turn out to be one too many. */
  readonly isRevised?: boolean;
  /** Ring named a lens late, so a callback matched earlier can turn out to have no event. */
  readonly isLensLate?: boolean;
}

/** What the home has done for one case so far. */
export class Ledger {
  readonly presses: Press[] = [];
  readonly recordings = new Map<string, Recording>();
  readonly events = new Set<string>();
  reported = 0;
  held = 0;

  list(listed: readonly Recording[]): void {
    for (const recording of listed) {
      const { from, to, lens } = this.recordings.get(recording.id) ?? recording;
      this.recordings.set(recording.id, {
        ...recording,
        from: Math.min(from, recording.from),
        to: Math.max(to, recording.to),
        lens: recording.lens ?? lens,
      });
    }
  }

  /** What is wrong, or nothing. */
  problem({ isRevised, isLensLate }: Case): string | undefined {
    const recordings = [...this.recordings.values()];
    const published = recordings.filter(({ id }) => this.events.has(id));
    const silent = this.presses.filter(({ id }) => !this.events.has(id));
    const quiet = recordings.filter(({ id }) => !this.events.has(id));
    const least =
      this.presses.length + recordings.length - most(this.presses, recordings);
    if (!isRevised && this.events.size > least)
      return `${String(this.events.size)} events for ${String(least)} presses`;
    // A notice stands for one press: of a recording, or of a callback when its lens came late.
    const isKept = without(silent, isLensLate ? this.reported : 0).some(
      (matched) =>
        assignments(matched, published, fits).some((standIns) =>
          without(
            quiet,
            this.reported + this.held - (silent.length - matched.length),
          ).some(
            (explained) =>
              assignments(
                [...explained, ...standIns],
                this.presses,
                (recording, press) => fits(press, recording),
              ).length > 0,
          ),
        ),
    );
    return isKept ? undefined : "a press was lost without a notice";
  }
}

function fits(press: Press, { from, to, lens }: Recording): boolean {
  const isSameLens =
    lens === undefined || press.lens === undefined || lens === press.lens;
  return isSameLens && from <= press.at && press.at <= to;
}

/** Every way to give each of `items` a partner of its own. */
function assignments<A, B>(
  items: readonly A[],
  partners: readonly B[],
  isPair: (item: A, partner: B) => boolean,
): readonly (readonly B[])[] {
  const [first, ...rest] = items;
  if (first === undefined) return [[]];
  return partners
    .filter((partner) => isPair(first, partner))
    .flatMap((partner) => {
      const left = partners.filter((other) => other !== partner);
      return assignments(rest, left, isPair).map((found) => [
        partner,
        ...found,
      ]);
    });
}

/** The list without up to `count` of its members, in every way. */
function without<T>(
  list: readonly T[],
  count: number,
): readonly (readonly T[])[] {
  const [first, ...rest] = list;
  if (first === undefined || count === 0) return [list];
  return [
    ...without(rest, count - 1),
    ...without(rest, count).map((kept) => [first, ...kept]),
  ];
}

/** The most presses that can each have a recording of their own. */
function most(
  presses: readonly Press[],
  recordings: readonly Recording[],
): number {
  const [first, ...rest] = presses;
  if (first === undefined) return 0;
  const taken = recordings
    .filter((recording) => fits(first, recording))
    .map(
      (recording) =>
        1 +
        most(
          rest,
          recordings.filter((other) => other !== recording),
        ),
    );
  return Math.max(most(rest, recordings), ...taken);
}

function orders<T>(items: readonly T[]): readonly (readonly T[])[] {
  if (items.length === 0) return [[]];
  return items.flatMap((item, n) =>
    orders(items.filter((_, other) => other !== n)).map((rest) => [
      item,
      ...rest,
    ]),
  );
}

export function subsets<T>(items: readonly T[]): readonly (readonly T[])[] {
  return items.reduce<readonly (readonly T[])[]>(
    (found, item) => [...found, ...found.map((some) => [...some, item])],
    [[]],
  );
}

/** Steps where each listing also names everything that was listed before it. */
function stepsOf(order: readonly (Press | readonly Recording[])[]): Step[] {
  let listed: readonly Recording[] = [];
  return order.map((item) => {
    if ("id" in item) return { press: item };
    listed = [...listed, ...item];
    return { listed };
  });
}

export const press = (at: number): Press => ({ id: `press-${String(at)}`, at });

export function everyOrder(
  recordings: readonly Recording[],
  presses: readonly (readonly Press[])[],
): Case[] {
  const listings = [recordings.map((recording) => [recording]), [recordings]];
  return presses.flatMap((some) =>
    listings.flatMap((listing) =>
      orders([...some, ...listing]).map((order) => ({
        name: order
          .map((item) =>
            "id" in item ? item.id : item.map(({ id }) => id).join("+"),
          )
          .join(", "),
        steps: stepsOf(order),
      })),
    ),
  );
}

// Mulberry32: the same cases in every run.
function seeded(seed: number): (below: number) => number {
  let state = seed;
  return (below) => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) % below;
  };
}

/**
 * Up to four recordings with lenses, revised starts, recent recordings and lost callbacks. When
 * Ring forgets, a later read can leave out what an earlier one listed. When it names lenses late, a
 * recording can be listed without its lens at first.
 */
export function randomCase(
  seed: number,
  { isForgetful = false, isLensLate = false } = {},
): Case {
  const random = seeded(seed);
  const isRevised = random(3) === 0;
  const hasLenses = random(3) === 0 || isLensLate;
  const lenses = hasLenses ? ["left", "right"] : [undefined];
  const presses: Press[] = [];
  const recordings = Array.from({ length: 1 + random(4) }, (_, n) => {
    const from = random(30);
    const to = from + 1 + random(20);
    const lens = lenses[random(lenses.length)];
    for (let count = 1 + random(2); count > 0; count -= 1)
      if (random(3) > 0 && presses.length < 5)
        presses.push({
          id: `press-${String(presses.length)}`,
          at: from + random(to - from + 1),
          lens: random(3) > 0 ? lens : undefined,
        });
    return {
      id: `recording-${String(n)}`,
      from,
      to,
      lens: random(3) > 0 ? lens : undefined,
    };
  });
  const items = [...presses, ...recordings]
    .map((item) => ({ item, rank: random(1_000_000) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item);
  let listed: readonly Recording[] = [];
  const steps = items.map((item): Step => {
    if ("at" in item) return { press: item };
    const { from, to } = item;
    const first = isRevised ? Math.min(to, from + random(4)) : from;
    const kept = isForgetful ? listed.filter(() => random(2) > 0) : listed;
    const isUnnamed = isLensLate && random(2) === 0;
    const lens = isUnnamed ? undefined : item.lens;
    listed = [...kept, { ...item, from: first, lens }];
    return { listed, holdAfter: random(4) === 0 ? random(50) : undefined };
  });
  return {
    name: `random ${String(seed)}`,
    steps: [...steps, { listed: isForgetful ? [] : recordings }],
    isRevised,
    isLensLate,
  };
}

let folder: string;
let store: OutboxStore | undefined;

/** Gives each test of the file a folder of its own. */
export function useOutboxFolder(): void {
  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), "recording-orders-"));
  });

  afterEach(async () => {
    await store?.close();
    store = undefined;
    await rm(folder, { recursive: true, force: true });
  });
}

export async function reopened(): Promise<OutboxStore> {
  await store?.close();
  store = await OutboxStore.open(
    {
      path: join(folder, "outbox.db"),
      clock: new FakeClock(START + 3_600_000),
    },
    signal,
  );
  return store;
}

export async function take(
  { recordings }: OutboxStore,
  route: RecordingRoute,
  step: Step,
  ledger: Ledger,
): Promise<void> {
  const draft = (id: string) => ({
    eventId: `${route.deviceId}-${id}`,
    body: {},
    remember: () => {
      ledger.events.add(id);
    },
  });
  const camera = { route, kind: "ding" } as const;
  if ("press" in step) {
    const { id, at, lens } = step.press;
    ledger.presses.push(step.press);
    await recordings.storeCallback(
      {
        ...camera,
        sourceId: id,
        at: START + at * SECOND,
        lens,
        delayed: false,
        event: draft(id),
      },
      signal,
    );
    return;
  }
  ledger.list(step.listed);
  const outcome = await recordings.storeScan(
    {
      ...camera,
      recordings: step.listed.map(
        ({ id, from, to, lens }): OfficialRecording => ({
          sourceId: id,
          startedAt: START + from * SECOND,
          endedAt: START + to * SECOND,
          lens,
        }),
      ),
      scannedTo: START,
      holdAfter: START + (step.holdAfter ?? 3_600) * SECOND,
      activeSince: START,
      hold: ({ sourceId }) => ({
        eventId: sourceId,
        remember: () => undefined,
      }),
      publish: ({ sourceId }) => draft(sourceId),
      publishHeld: ({ eventId }) => draft(eventId),
      unclear: () => undefined,
    },
    signal,
  );
  ledger.reported += outcome.ambiguous;
  ledger.held = outcome.held;
}

/** Runs all cases side by side, each on a camera of its own, with a restart before every step. */
export async function problemsOf(cases: readonly Case[]): Promise<string[]> {
  const ledgers = cases.map(() => new Ledger());
  const problems = new Set<string>();
  const longest = Math.max(...cases.map(({ steps }) => steps.length));
  for (let n = 0; n < longest; n += 1) {
    const current = await reopened();
    for (const [index, tried] of cases.entries()) {
      const step = tried.steps[n];
      const ledger = ledgers[index];
      if (!step || !ledger) continue;
      const route = {
        account: "account",
        linkedAt: START,
        householdId: "household",
        deviceId: `camera-${String(index)}`,
      };
      await take(current, route, step, ledger);
      const problem = ledger.problem(tried);
      if (problem) problems.add(`${tried.name}: ${problem}`);
    }
  }
  return [...problems];
}
