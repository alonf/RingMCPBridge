// Ring's own rule matches a callback to a recording: the same camera and kind, and a callback time
// within the recording. The caller compares one camera and one kind at a time.
//
// Ring's evidence comes in any order, and later evidence can change what earlier evidence meant. So
// nothing is assigned for good. Each decision looks at everything known around it and keeps two
// promises, whatever the order:
//
// - **Every press has an event of its own.** A callback without an event has a published recording
//   that stands for it, and no other callback has the same one. A recording without an event has a
//   callback of its own.
// - **There are never more events than presses.** The fewest presses that explain the evidence are
//   one for each callback, and one for each recording that is left without a callback.
//
// When a recording is left without a callback, but it could be any of several, none is chosen. The
// caller reports them, and never guesses which press is missing.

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

/** A callback the home has recorded, and whether it became an event. */
export interface KnownCallback extends Trigger {
  readonly isSent: boolean;
}

/**
 * A recording the home knows: `published` as an event of its own, `explained` by a callback, or
 * still `open`.
 */
export interface KnownRecording extends RecordingSpan {
  readonly state: "published" | "explained" | "open";
}

/** What is known of one camera and one kind around the time in question. */
export interface Evidence {
  readonly callbacks: readonly KnownCallback[];
  readonly recordings: readonly KnownRecording[];
}

/**
 * What an open recording turns out to be: `explained` by a callback, `missing` an event, or
 * `unclear`, when another recording could be the one that misses it.
 */
export type RecordingVerdict = "explained" | "missing" | "unclear";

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

/** Gives as many callbacks as possible a recording of their own: the callback by recording key. */
function paired<T extends Trigger>(
  triggers: readonly T[],
  recordings: readonly RecordingSpan[],
): ReadonlyMap<string, T> {
  const holders = new Map<string, T>();
  const place = (trigger: T, tried: Set<string>): boolean =>
    recordings.some((recording) => {
      if (tried.has(recording.key) || !covers(recording, trigger)) return false;
      tried.add(recording.key);
      const holder = holders.get(recording.key);
      if (holder && !place(holder, tried)) return false;
      holders.set(recording.key, trigger);
      return true;
    });
  for (const trigger of triggers) place(trigger, new Set());
  return holders;
}

const isPublished = ({ state }: KnownRecording) => state === "published";
const isUnsent = ({ isSent }: KnownCallback) => !isSent;

/**
 * The published recordings that can stand for a new callback, while every other callback without an
 * event keeps one too. Without any, the callback is a further press and needs an event.
 */
export function recordingsFor(
  callback: Trigger,
  { callbacks, recordings }: Evidence,
): readonly string[] {
  const published = recordings.filter(isPublished);
  const unsent = callbacks.filter(isUnsent);
  const before = paired(unsent, published).size;
  const takesNoOther = ({ key }: RecordingSpan) => {
    const others = published.filter((other) => other.key !== key);
    return paired(unsent, others).size === before;
  };
  return published
    .filter((recording) => covers(recording, callback))
    .filter(takesNoOther)
    .map(({ key }) => key);
}

/** What an open recording of this evidence is. Callbacks and other recordings may be as well. */
export function judgeRecording(
  recording: KnownRecording,
  evidence: Evidence,
): RecordingVerdict {
  const group = connectedTo(recording, evidence);
  const { callbacks, recordings } = group;
  const holders = paired(callbacks, recordings);
  const presses = callbacks.length + recordings.length - holders.size;
  const events =
    callbacks.filter(({ isSent }) => isSent).length +
    recordings.filter(isPublished).length;
  const missing = presses - events;
  const spare = withoutCallback(group, holders);
  const mayBeSpare = spare.some(({ key }) => key === recording.key);
  if ((missing <= 0 || !mayBeSpare) && canBeExplained(recording, group))
    return "explained";
  const candidates = spare.filter((other) => !isPublished(other));
  return missing > 0 && candidates.length <= missing ? "missing" : "unclear";
}

/**
 * Whether a callback without an event has no published recording left to stand for it. Ring can name
 * a recording's lens later than the recording, and it can be another one than the callback's.
 */
export function isPressMissing({ callbacks, recordings }: Evidence): boolean {
  const unsent = callbacks.filter(isUnsent);
  return paired(unsent, recordings.filter(isPublished)).size < unsent.length;
}

// Everything that callbacks connect with the recording, directly or through other recordings.
function connectedTo(first: KnownRecording, evidence: Evidence): Evidence {
  const recordings = new Set([first]);
  const callbacks = new Set<KnownCallback>();
  // A set also visits what is added while it is read.
  for (const recording of recordings) {
    const within = evidence.callbacks.filter(
      (callback) => !callbacks.has(callback) && covers(recording, callback),
    );
    for (const callback of within) {
      callbacks.add(callback);
      const sharing = evidence.recordings.filter((r) => covers(r, callback));
      for (const other of sharing) recordings.add(other);
    }
  }
  return { callbacks: [...callbacks], recordings: [...recordings] };
}

// The recordings that some way of giving out the callbacks leaves without one.
function withoutCallback(
  { callbacks, recordings }: Evidence,
  holders: ReadonlyMap<string, Trigger>,
): readonly KnownRecording[] {
  const spare = new Set(recordings.filter(({ key }) => !holders.has(key)));
  for (const recording of spare) {
    const within = callbacks.filter((callback) => covers(recording, callback));
    for (const other of recordings) {
      const holder = holders.get(other.key);
      if (holder && within.some(({ key }) => key === holder.key))
        spare.add(other);
    }
  }
  return [...spare];
}

// Whether it can have a callback of its own beside those that must have one: the explained
// recordings, and the published ones that stand for a callback without an event.
function canBeExplained(
  recording: KnownRecording,
  { callbacks, recordings }: Evidence,
): boolean {
  const standIns = paired(
    callbacks.filter(isUnsent),
    recordings.filter(isPublished),
  );
  const needing = recordings.filter(
    ({ key, state }) =>
      key === recording.key || state === "explained" || standIns.has(key),
  );
  return paired(callbacks, needing).size === needing.length;
}
