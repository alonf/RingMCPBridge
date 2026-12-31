import {
  resumeShift,
  type Container,
  type AuditArchive,
} from "./archive-resume.ts";
import type { QueryLayer } from "../../../utilities/query-layer/index.ts";
import type { Clock } from "../../../utilities/clock/index.ts";
import {
  IntegrityFailure,
  verifyChain,
  auditPage,
  encodedEntry,
  checkEntry,
  retentionDays,
} from "./integrity.ts";
import {
  checkSections,
  sectionsReport,
  type SectionsReport,
} from "./restart.ts";

export type { AuditArchive } from "./archive-resume.ts";

function checkPosition(
  seq: unknown,
  byte: unknown,
  expected: number,
  offset: number,
  chain: Container,
) {
  if (seq !== expected || byte !== offset) throw new IntegrityFailure(chain);
}
async function transfer(
  store: QueryLayer,
  archive: AuditArchive,
  chain: Container,
  verifyOnly: boolean,
  signal: AbortSignal,
) {
  const tip = await store.get(
    {
      sql: "SELECT * FROM audit_chain WHERE chain=@chain",
      params: { chain },
    },
    signal,
  );
  if (!tip) return;
  let after = Number(tip.base_seq ?? 0);
  const copied = Number(tip.copied_seq ?? 0);
  const end = verifyOnly ? copied : Number(tip.next_seq) - 1;
  if (!verifyOnly) after = Math.max(after, copied);
  if (copied >= Number(tip.next_seq)) throw new IntegrityFailure(chain);
  let resumeDay = tip.resume_day;
  let shift = Number(tip.resume_shift ?? 0);
  while (after < end) {
    const rows = (await auditPage(store, chain, after, signal)).filter(
      (r) => Number(r.seq) <= end,
    );
    if (!rows.length) throw new IntegrityFailure(chain);
    let i = 0;
    while (i < rows.length) {
      const first = rows[i];
      if (!first) throw new IntegrityFailure(chain);
      const offset = Number(first.archive_byte);
      const day = new Date(Number(first.archive_day) * 86400000)
        .toISOString()
        .slice(0, 10);
      const parts: Buffer[] = [];
      let size = 0;
      const boundary = rows.findIndex(
        (row, j) => j > i && row.archive_day !== first.archive_day,
      );
      for (const row of rows.slice(
        i,
        boundary === -1 ? rows.length : boundary,
      )) {
        checkEntry(row, chain);
        checkPosition(
          row.seq,
          row.archive_byte,
          after + 1,
          offset + size,
          chain,
        );
        const part = encodedEntry(row);
        size += part.length;
        parts.push(part);
        after++;
        i++;
      }
      const dayNumber = Number(first.archive_day);
      if (!verifyOnly && first.seq === Number(tip.base_seq ?? 0) + 1) {
        shift = await resumeShift(
          store,
          archive,
          chain,
          tip,
          dayNumber,
          day,
          offset,
          signal,
        );
        resumeDay = dayNumber;
      }
      const physical = offset - (dayNumber === resumeDay ? shift : 0);
      if (!Number.isSafeInteger(physical) || physical < 0)
        throw new IntegrityFailure(chain);
      await archive.match(
        chain,
        day,
        physical,
        Buffer.concat(parts),
        verifyOnly,
        signal,
      );
      if (!verifyOnly)
        await store.run(
          {
            sql: "UPDATE audit_chain SET copied_seq=@after,copied_day=@day,copied_bytes=@bytes WHERE chain=@chain AND (copied_seq IS NULL OR copied_seq<@after)",
            params: { after, chain, day: dayNumber, bytes: physical + size },
          },
          signal,
        );
    }
  }
}

export class AuditMonitor {
  #verifiedAt: number | undefined;
  #pendingSince: number | undefined;
  #failedAt: number | undefined;
  #mismatch = false;
  #copyGap = false;
  #sections: SectionsReport = { mismatch: false, notices: [] };
  #running: Promise<void> | undefined;
  readonly #cancel: AbortController = new AbortController();
  private readonly store: QueryLayer;
  private readonly clock: Clock;
  private readonly archive: AuditArchive | undefined;
  private readonly eventRetentionMs: number;
  constructor(
    store: QueryLayer,
    clock: Clock,
    archive?: AuditArchive,
    eventRetentionDays: number = retentionDays["events-30d"],
  ) {
    this.store = store;
    this.clock = clock;
    this.archive = archive;
    this.eventRetentionMs = eventRetentionDays * 86400000;
  }
  sample() {
    const since = Math.min(
      this.#pendingSince ?? Infinity,
      this.#failedAt ?? Infinity,
    );
    return {
      audit_mismatch: Number(this.#mismatch || this.#sections.mismatch),
      ...(this.#copyGap && { audit_copy_gap: 1 }),
      ...(this.#sections.notices.length > 0 && {
        audit_restarts: `seq_${this.#sections.notices.join("_")}`,
      }),
      audit_lag_ms: Math.max(0, this.clock.now() - since),
    };
  }
  run() {
    this.#running ??= this.#cycle().finally(() => {
      this.#running = undefined;
    });
    return this.#running;
  }
  async stop() {
    this.#cancel.abort();
    await this.#running;
  }
  async #verify(signal: AbortSignal) {
    for (const chain of ["audit-90d", "audit-1y", "events-30d"] as const) {
      await verifyChain(this.store, chain, signal);
      if (chain !== "events-30d" && this.archive)
        await transfer(this.store, this.archive, chain, true, signal);
    }
  }
  async #cycle() {
    const signal = AbortSignal.any([
      this.#cancel.signal,
      AbortSignal.timeout(600000),
    ]);
    const now = this.clock.now();
    try {
      // First, so that an unreachable archive delays neither the check nor the notice.
      await checkSections(
        this.store,
        this.clock,
        this.eventRetentionMs,
        signal,
      );
      this.#sections = await sectionsReport(this.store, now, signal);
      if (this.archive) {
        const gap = await this.store.get(
          {
            sql: "SELECT MAX(copy_gap_seq) AS gap FROM audit_chain WHERE chain IN ('audit-90d','audit-1y')",
            params: {},
          },
          signal,
        );
        this.#copyGap = gap?.gap != null;
        const pending = await this.store.get(
          {
            sql: "SELECT MIN(e.ts) AS oldest FROM audit_entry e JOIN audit_chain c ON c.chain=e.chain WHERE e.chain IN ('audit-90d','audit-1y') AND e.seq>COALESCE(c.copied_seq,0)",
            params: {},
          },
          signal,
        );
        this.#pendingSince =
          typeof pending?.oldest === "number" ? pending.oldest : undefined;
        for (const chain of ["audit-90d", "audit-1y"] as const)
          await transfer(this.store, this.archive, chain, false, signal);
        this.#pendingSince = undefined;
      }
      if (
        this.#verifiedAt === undefined ||
        now - this.#verifiedAt >= 86400000 ||
        this.#mismatch
      ) {
        await this.#verify(signal);
        this.#mismatch = false;
        this.#verifiedAt = now;
      }
      this.#failedAt = undefined;
    } catch (error) {
      if (error instanceof IntegrityFailure) this.#mismatch = true;
      this.#failedAt ??= now;
    }
  }
}
