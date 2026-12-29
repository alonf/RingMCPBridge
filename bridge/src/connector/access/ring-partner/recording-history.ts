// Ring's official recording history, metadata only (iteration 005, R02; K5, K10, K11): which
// recordings one camera has for one kind. It downloads no media.
//
// - **Every page.** The read follows `links.next` on the same host and path until Ring gives none.
//   A page can be empty and still have a next one, and an old page can come before a newer one.
// - **The page limit.** A long history has more pages than one read takes. The read is still complete
//   when all its rows ran from new to old, as Ring documents, and its last page was past the time
//   asked.
// - **A page that fails** after the first one ends the read. What came before it is kept, and the
//   read is not complete.
// - **One bad row** never fails a page, and neither does a recording that ends before it starts.
//   The read reports it, so that nobody takes the read for a complete one.
// - Ring lists a recording once it has ended. A row without an end is still running.
import { z } from "zod";
import type { RecordingCallback } from "./camera-callback.ts";

/** The history could not be read. Its message never quotes Ring. */
export class RecordingHistoryError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "RecordingHistoryError";
  }
}

/** One recording as Ring's history lists it. Times are UTC milliseconds. */
export interface RecordingRow {
  readonly sourceId: string;
  readonly startedAt: number;
  readonly endedAt: number;
  /** The camera's lens, when Ring names exactly one. */
  readonly lens?: string | undefined;
  /** Ring's subtype of a motion, such as `human`, when it gives one. */
  readonly subType?: string | undefined;
}

/** When a recording began, as one row of Ring's history says. */
export interface ListedStart {
  readonly sourceId: string;
  readonly startedAt: number;
}

/** What a read found. */
export interface RecordingRead {
  /** The recordings that ended at or after the time asked. */
  readonly recordings: readonly RecordingRow[];
  /** False when a row could not be read, or when later pages may hold a recording asked for. */
  readonly isComplete: boolean;
  /** The start of the earliest recording still running, if there is one. */
  readonly runningSince: number | undefined;
  /** The earliest start of every recording listed, also of one running or ended before the time asked. */
  readonly starts: readonly ListedStart[];
  /** Why the read ended before its last page. */
  readonly failure?: RecordingHistoryError | undefined;
}

/** One request to Ring for a history page. */
export type PageRequest = (url: string) => Promise<Response>;

const MAX_PAGES = 20;

const stamp = z
  .union([z.number(), z.string().regex(/^\d+$/)])
  .transform(Number)
  .pipe(z.number().int().nonnegative());

/** One row of Ring's history. */
export const historyRow = z.object({
  type: z.literal("history-events"),
  id: z.string().min(1),
  attributes: z.object({
    event_type: z.string(),
    start: stamp,
    end: stamp.nullish(),
    // Ring documents neither for history rows, so a value in another shape counts as absent. So
    // does an empty subtype: it must not hide a person that Ring named before.
    sub_type: z.string().min(1).optional().catch(undefined),
    component_ids: z.array(z.string().min(1)).optional().catch(undefined),
  }),
  relationships: z.object({
    source: z.object({
      data: z.object({ type: z.literal("devices"), id: z.string() }),
    }),
  }),
});
type HistoryRow = z.infer<typeof historyRow>;

const historyPage = z.object({
  data: z.array(z.unknown()),
  links: z.object({ next: z.string().nullish() }).nullish(),
});

/** The lens a callback or a recording names, when it names exactly one. */
export function onlyLens(
  components: readonly string[] | undefined,
): string | undefined {
  return components?.length === 1 ? components[0] : undefined;
}

export async function readRecordings(
  history: {
    readonly api: string;
    readonly deviceId: string;
    readonly kind: RecordingCallback["kind"];
    readonly since: number;
  },
  request: PageRequest,
): Promise<RecordingRead> {
  const { api, deviceId, kind, since } = history;
  const rows: HistoryRow[] = [];
  let unreadable = 0;
  let lastPage: readonly HistoryRow[] = [];
  let next: URL | undefined = new URL(
    `${api}/history/devices/${encodeURIComponent(deviceId)}/events?event_types=${kind}`,
  );
  let failure: RecordingHistoryError | undefined;
  for (let page = 0; next && page < MAX_PAGES; page += 1) {
    const answer = await laterPage(next, request, page > 0);
    if (answer instanceof RecordingHistoryError) {
      failure = answer;
      break;
    }
    const parsed = answer.data.map((row) => historyRow.safeParse(row));
    const readable = parsed.flatMap((row) =>
      row.success && !isReversed(row.data) ? [row.data] : [],
    );
    unreadable += parsed.length - readable.length;
    rows.push(...readable);
    lastPage = readable;
    const following = nextPage(next, answer.links?.next);
    if (following instanceof RecordingHistoryError) failure = following;
    next = following instanceof URL ? following : undefined;
  }
  const ours = rows.filter(
    ({ attributes, relationships }) =>
      attributes.event_type === kind &&
      relationships.source.data.id === deviceId,
  );
  const running = ours
    .filter(({ attributes }) => attributes.end == null)
    .map(({ attributes }) => attributes.start);
  // Ring can list one recording twice, with two intervals (K18).
  const starts = new Map<string, number>();
  for (const { id, attributes } of ours)
    starts.set(id, Math.min(starts.get(id) ?? Infinity, attributes.start));
  return {
    recordings: ours.flatMap((row) => recordingIn(row, since, starts)),
    isComplete:
      unreadable === 0 &&
      failure === undefined &&
      (next === undefined || (isNewestFirst(rows) && isPast(lastPage, since))),
    runningSince: running.length === 0 ? undefined : Math.min(...running),
    starts: [...starts].map(([sourceId, startedAt]) => ({
      sourceId,
      startedAt,
    })),
    failure,
  };
}

// A failed first page fails the read. A later one gives its failure back, so that the pages before
// it are kept.
async function laterPage(url: URL, request: PageRequest, isLater: boolean) {
  try {
    return await readPage(url, request);
  } catch (error) {
    if (!isLater) throw error;
    return error instanceof RecordingHistoryError
      ? error
      : new RecordingHistoryError("A later history page could not be read.", {
          cause: error,
        });
  }
}

async function readPage(url: URL, request: PageRequest) {
  const response = await request(url.href);
  if (!response.ok) {
    await response.body?.cancel();
    throw new RecordingHistoryError(
      `Ring history returned HTTP ${String(response.status)}.`,
    );
  }
  const page = historyPage.safeParse(await response.json());
  if (!page.success)
    throw new RecordingHistoryError("Ring history returned another shape.");
  return page.data;
}

// The access token goes with every page, so a link to another place is refused.
function nextPage(
  current: URL,
  link: string | null | undefined,
): URL | RecordingHistoryError | undefined {
  if (!link) return undefined;
  const next = URL.canParse(link, current.href)
    ? new URL(link, current.href)
    : undefined;
  if (
    next?.origin !== current.origin ||
    next.pathname !== current.pathname ||
    next.href === current.href
  )
    return new RecordingHistoryError("Ring history named an unexpected page.");
  return next;
}

function isNewestFirst(rows: readonly HistoryRow[]): boolean {
  const starts = rows.map(({ attributes }) => attributes.start);
  return starts.every((start, n) => start <= (starts[n - 1] ?? start));
}

// Whether the whole page is older than the time asked. In a known order, the later ones are too.
function isPast(rows: readonly HistoryRow[], since: number): boolean {
  return (
    rows.length > 0 &&
    rows.every(({ attributes: { end } }) => end != null && end < since)
  );
}

function isReversed({ attributes: { start, end } }: HistoryRow): boolean {
  return end != null && end < start;
}

function recordingIn(
  row: HistoryRow,
  since: number,
  starts: ReadonlyMap<string, number>,
): RecordingRow[] {
  const { start, end, sub_type: subType, component_ids: ids } = row.attributes;
  if (end == null || end < since) return [];
  return [
    {
      sourceId: row.id,
      startedAt: starts.get(row.id) ?? start,
      endedAt: end,
      lens: onlyLens(ids),
      subType,
    },
  ];
}
