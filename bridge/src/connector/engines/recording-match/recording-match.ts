// Ring's own rule matches a callback to a recording: the same camera and kind, and a callback time
// within the recording. The caller compares one camera and one kind at a time, and passes only
// callbacks that belong to no recording yet, so a match once made never moves (K18).
//
// - A callback that only one recording covers belongs to it. A recording can have several, because
//   people can press more than once while it runs.
// - A recording with a callback of its own needs no other. A callback it shares then goes to the
//   other recording.
// - When recordings share a callback and nothing tells them apart, none of them gets it. The
//   caller reports them, and never guesses that a press is missing or a duplicate.

/** A recording in Ring's official history, in UTC milliseconds. Both ends belong to it. */
export interface RecordingSpan {
  readonly key: string;
  readonly startedAt: number;
  readonly endedAt: number;
  /** The camera's lens, when Ring names it. */
  readonly lens?: string | undefined;
}

/** A signed callback: the exact time of a press or motion. */
export interface Trigger {
  readonly key: string;
  readonly at: number;
  readonly lens?: string | undefined;
}

/** What became of each recording. Every recording is in exactly one of the three. */
export interface RecordingMatches {
  /** The recordings with callbacks, and the callbacks of each, earliest first. */
  readonly matched: ReadonlyMap<string, readonly string[]>;
  /** Recordings that share a callback which cannot be assigned. */
  readonly ambiguous: readonly string[];
  /** Recordings that no callback falls into. */
  readonly unmatched: readonly string[];
}

/** Whether the callback falls into the recording, on the same lens as far as Ring names both. */
function covers(recording: RecordingSpan, trigger: Trigger): boolean {
  const sameLens =
    recording.lens === undefined ||
    trigger.lens === undefined ||
    recording.lens === trigger.lens;
  return (
    sameLens &&
    recording.startedAt <= trigger.at &&
    trigger.at <= recording.endedAt
  );
}

/** How many of the callbacks can have a recording of their own at the same time. */
function placeable(
  triggers: readonly Trigger[],
  recordings: readonly RecordingSpan[],
): number {
  const holders = new Map<string, Trigger>();
  const place = (trigger: Trigger, tried: Set<string>): boolean =>
    recordings.some((recording) => {
      if (tried.has(recording.key) || !covers(recording, trigger)) return false;
      tried.add(recording.key);
      const holder = holders.get(recording.key);
      if (holder && !place(holder, tried)) return false;
      holders.set(recording.key, trigger);
      return true;
    });
  return triggers.filter((trigger) => place(trigger, new Set())).length;
}

/**
 * The published recordings a new callback may belong to. Each recording stands for one press only.
 * `waiting` are the callbacks that fitted several of these recordings and were assigned to none:
 * each still needs one. No recording is left when the callback is a further press.
 */
export function recordingsFor(
  callback: Trigger,
  recordings: readonly RecordingSpan[],
  waiting: readonly Trigger[],
): readonly string[] {
  const before = placeable(waiting, recordings);
  const takesNoOther = ({ key }: RecordingSpan) => {
    const others = recordings.filter((other) => other.key !== key);
    return placeable(waiting, others) === before;
  };
  return recordings
    .filter((recording) => covers(recording, callback))
    .filter(takesNoOther)
    .map(({ key }) => key);
}

export function matchRecordings(
  recordings: readonly RecordingSpan[],
  triggers: readonly Trigger[],
): RecordingMatches {
  const matched = new Map<string, string[]>();
  let open = recordings;
  let free = [...triggers].sort((a, b) => a.at - b.at);
  for (let progress = true; progress;) {
    const alone = free.flatMap((trigger) => {
      const [first, second] = open.filter((r) => covers(r, trigger));
      return first && !second ? [{ trigger, recording: first.key }] : [];
    });
    for (const { trigger, recording } of alone) {
      matched.set(recording, [...(matched.get(recording) ?? []), trigger.key]);
    }
    const used = new Set(alone.map(({ trigger }) => trigger.key));
    free = free.filter((trigger) => !used.has(trigger.key));
    open = open.filter((recording) => !matched.has(recording.key));
    progress = alone.length > 0;
  }
  const isAmbiguous = (r: RecordingSpan) => free.some((t) => covers(r, t));
  return {
    matched,
    ambiguous: open.filter(isAmbiguous).map((r) => r.key),
    unmatched: open.filter((r) => !isAmbiguous(r)).map((r) => r.key),
  };
}
