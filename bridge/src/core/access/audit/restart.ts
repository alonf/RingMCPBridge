// The event chain after the owner went back to an older core and upgraded again (006, R01;
// data-model.md, "Restart of the event chain"). The core released before migration 25 writes event
// entries without check values, and it deletes expired ones without moving the anchor.
// - `restartEventChain` runs at the start of each lease term, before any event. It only sets the
//   old section aside, so no event waits for the check.
// - `checkSections` runs in the background and says whether the old section holds only what the
//   two versions write. Until then the purge leaves the section alone.
import type { Clock } from "../../../utilities/clock/index.ts";
import type {
  QueryLayer,
  SqlRow,
  SqlSession,
} from "../../../utilities/query-layer/index.ts";
import {
  auditPage,
  isIntact,
  recordAudit,
  ROOT_HASH,
  type Chain,
} from "./integrity.ts";

const CHAIN: Chain = "events-30d";
const DAY_MS = 86_400_000;
const NOTICE_MS = DAY_MS;
/** The log keeps a short code only. Five numbers always fit, and the newest matter most. */
const MAX_NOTICES = 5;

/** The columns the older core never fills. */
const NEWER_COLUMNS = [
  "client_id",
  "sub",
  "action",
  "result",
  "prev_hash",
  "entry_hash",
  "archive_day",
  "archive_byte",
] as const;
/** The columns the older core always fills. */
const EVENT_COLUMNS = ["event_id", "location_id", "event_seq"] as const;

interface Section {
  readonly baseSeq: number;
  readonly baseHash: string;
  /** The last protected entry. Absent when the section never had one. */
  readonly head:
    | { readonly seq: number; readonly hash: string; readonly day: number }
    | undefined;
  readonly lastSeq: number;
}

/**
 * Sets the chain's old section aside if an older core has used it, and starts a new protected
 * part. It does nothing when there is no sign of an older core. Resolves to whether it restarted.
 */
export async function restartEventChain(
  store: QueryLayer,
  clock: Clock,
  signal: AbortSignal,
): Promise<boolean> {
  if (!(await usedByOlderCore(store, "", signal))) return false;
  // The first look ran without the lock. The older core may have finished a write since then.
  return store.transaction(async (tx) => {
    const lock = tx.dialect === "tsql" ? " WITH (UPDLOCK,HOLDLOCK)" : "";
    const tip = await usedByOlderCore(tx, lock, signal);
    if (!tip) return false;
    await setAside(tx, tip, clock.now(), signal);
    return true;
  }, signal);
}

/** The chain's row, when its entries show that an older core wrote or deleted some. */
async function usedByOlderCore(
  session: SqlSession,
  lock: "" | " WITH (UPDLOCK,HOLDLOCK)",
  signal: AbortSignal,
): Promise<SqlRow | undefined> {
  const tip = await session.get(
    {
      sql: "SELECT * FROM audit_chain" + lock + " WHERE chain=@chain",
      params: { chain: CHAIN },
    },
    signal,
  );
  if (tip?.base_seq == null) return undefined;
  const base = Number(tip.base_seq);
  const first = await edgeEntry(session, base, "ASC", signal);
  const deleted = first
    ? Number(first.seq) !== base + 1
    : Number(tip.next_seq) - 1 > base;
  if (deleted) return tip;
  const last = await edgeEntry(session, base, "DESC", signal);
  return last?.entry_hash === null ? tip : undefined;
}

function edgeEntry(
  session: SqlSession,
  base: number,
  order: "ASC" | "DESC",
  signal: AbortSignal,
) {
  const [top, limit] =
    session.dialect === "tsql" ? ["TOP (1) ", ""] : ["", " LIMIT 1"];
  return session.get(
    {
      sql: `SELECT ${top}seq,entry_hash FROM audit_entry WHERE chain=@chain AND seq>@base ORDER BY seq ${order}${limit}`,
      params: { chain: CHAIN, base },
    },
    signal,
  );
}

async function setAside(
  tx: SqlSession,
  tip: SqlRow,
  now: number,
  signal: AbortSignal,
): Promise<void> {
  const last = Number(tip.next_seq) - 1;
  const base = Number(tip.base_seq);
  const notice = await recordAudit(
    tx,
    {
      kind: "security",
      ts: now,
      action: "event_audit_restarted",
      reference: range(base, last),
    },
    signal,
  );
  await tx.run(
    {
      sql: "INSERT INTO audit_section(chain,last_seq,base_seq,base_hash,head_seq,head_hash,head_day,state,restarted_at,notice_seq) VALUES(@chain,@last,@base,@baseHash,@headSeq,@headHash,@headDay,'unchecked',@now,@notice)",
      params: {
        chain: CHAIN,
        last,
        base,
        baseHash: tip.base_hash ?? null,
        headSeq: tip.head_seq ?? null,
        headHash: tip.head_hash ?? null,
        headDay: tip.last_day ?? null,
        now,
        notice,
      },
    },
    signal,
  );
  await tx.run(
    {
      sql: "UPDATE audit_chain SET base_seq=@last,base_hash=NULL,head_hash=NULL,head_seq=NULL WHERE chain=@chain",
      params: { chain: CHAIN, last },
    },
    signal,
  );
}

function range(base: number, last: number): string {
  return `${String(base + 1)}-${String(last)}`;
}

/** What the monitor reports about old sections. */
export interface SectionsReport {
  readonly mismatch: boolean;
  /** The restarts of the last 24 hours, by the number of their entry in `audit-1y`, oldest first. */
  readonly notices: readonly number[];
}

/** Reads the state of the old sections, for the health sample. */
export async function sectionsReport(
  store: SqlSession,
  now: number,
  signal: AbortSignal,
): Promise<SectionsReport> {
  const rows = await store.all(
    {
      sql: "SELECT state,restarted_at,notice_seq FROM audit_section WHERE chain=@chain ORDER BY notice_seq",
      params: { chain: CHAIN },
    },
    signal,
  );
  return {
    mismatch: rows.some((row) => row.state === "mismatch"),
    notices: rows
      .filter((row) => Number(row.restarted_at) > now - NOTICE_MS)
      .map((row) => Number(row.notice_seq))
      .slice(-MAX_NOTICES),
  };
}

/** Checks every old section that has no result yet, and records each result once. */
export async function checkSections(
  store: QueryLayer,
  clock: Clock,
  retentionMs: number,
  signal: AbortSignal,
): Promise<void> {
  const rows = await store.all(
    {
      sql: "SELECT * FROM audit_section WHERE chain=@chain AND state='unchecked' ORDER BY last_seq",
      params: { chain: CHAIN },
    },
    signal,
  );
  for (const section of rows.map(sectionOf)) {
    const check = new SectionCheck(section, clock.now() - retentionMs);
    await readEntries(store, section, check, signal);
    await store.transaction(
      (tx) => recordResult(tx, section, check.result(), clock.now(), signal),
      signal,
    );
  }
}

function sectionOf(row: SqlRow): Section {
  const base = Number(row.base_seq);
  // After a restart without a new event, the chain has no protected entry after its anchor.
  const head =
    row.head_hash !== null && Number(row.head_seq) > base
      ? {
          seq: Number(row.head_seq),
          hash: String(row.head_hash),
          day: Number(row.head_day),
        }
      : undefined;
  return {
    baseSeq: base,
    baseHash: String(row.base_hash ?? ROOT_HASH),
    head,
    lastSeq: Number(row.last_seq),
  };
}

async function readEntries(
  store: QueryLayer,
  section: Section,
  check: SectionCheck,
  signal: AbortSignal,
): Promise<void> {
  let after = section.baseSeq;
  while (after < section.lastSeq) {
    const rows = await auditPage(store, CHAIN, after, signal);
    if (!rows.length) return;
    for (const row of rows) {
      after = Number(row.seq);
      if (after > section.lastSeq) return;
      check.next(row);
    }
  }
}

async function recordResult(
  tx: SqlSession,
  section: Section,
  { ok, entries }: { readonly ok: boolean; readonly entries: number },
  now: number,
  signal: AbortSignal,
): Promise<void> {
  const state = ok ? "checked" : "mismatch";
  const changed = await tx.run(
    {
      sql: "UPDATE audit_section SET state=@state WHERE chain=@chain AND last_seq=@last AND state='unchecked'",
      params: { chain: CHAIN, last: section.lastSeq, state },
    },
    signal,
  );
  if (changed !== 1) return;
  await recordAudit(
    tx,
    {
      kind: "security",
      ts: now,
      action: "event_audit_checked",
      result: state,
      reference: `${String(entries)} of ${range(section.baseSeq, section.lastSeq)}`,
    },
    signal,
  );
}

/** The rules for one old section, over its remaining entries in order. It does no I/O. */
class SectionCheck {
  readonly #section: Section;
  readonly #cutoff: number;
  #previous: SqlRow | undefined;
  #firstSeq: number | undefined;
  #entries = 0;
  #ok = true;

  constructor(section: Section, cutoff: number) {
    this.#section = section;
    this.#cutoff = cutoff;
  }

  next(row: SqlRow): void {
    const seq = Number(row.seq);
    const { head } = this.#section;
    const isProtected = head !== undefined && seq <= head.seq;
    this.#ok &&=
      (this.#previous === undefined ||
        seq === Number(this.#previous.seq) + 1) &&
      (isProtected ? this.#isLinked(row) : hasOlderForm(row));
    this.#firstSeq ??= seq;
    this.#previous = row;
    this.#entries++;
  }

  result() {
    return { ok: this.#ok && this.#isComplete(), entries: this.#entries };
  }

  #isLinked(row: SqlRow): boolean {
    const { head, baseSeq, baseHash } = this.#section;
    const seq = Number(row.seq);
    const before =
      this.#previous?.entry_hash ??
      (seq === baseSeq + 1 ? baseHash : row.prev_hash);
    return (
      isIntact(row) &&
      row.prev_hash === before &&
      (seq !== head?.seq || row.entry_hash === head.hash)
    );
  }

  // The older core deletes from the start and by age. So the end is there, or nothing is, and the
  // last protected entry can be gone only when it was old enough.
  #isComplete(): boolean {
    const { head, lastSeq } = this.#section;
    const endsWell =
      this.#previous === undefined || Number(this.#previous.seq) === lastSeq;
    const headLeft =
      head !== undefined &&
      this.#firstSeq !== undefined &&
      this.#firstSeq <= head.seq;
    const headExpired = head === undefined || head.day * DAY_MS < this.#cutoff;
    return endsWell && (headLeft || headExpired);
  }
}

function hasOlderForm(row: SqlRow): boolean {
  return (
    row.kind === "event_ingested" &&
    NEWER_COLUMNS.every((column) => row[column] === null) &&
    EVENT_COLUMNS.every((column) => row[column] !== null)
  );
}
