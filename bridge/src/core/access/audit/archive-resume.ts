import type {
  QueryLayer,
  SqlRow,
} from "../../../utilities/query-layer/index.ts";
import { IntegrityFailure } from "./integrity.ts";

export type Container = "audit-90d" | "audit-1y";
export interface AuditArchive {
  length?(
    container: Container,
    day: string,
    signal: AbortSignal,
  ): Promise<number>;
  // A retry can encounter a prefix already persisted by the previous interrupted append.
  match(
    container: Container,
    day: string,
    offset: number,
    bytes: Buffer,
    verifyOnly: boolean,
    signal: AbortSignal,
  ): Promise<void>;
}

// A gap can affect only the first retained UTC day. Logical byte positions are
// hashed into every entry, so keep the physical adjustment outside the chain.
export async function resumeShift(
  store: QueryLayer,
  archive: AuditArchive,
  chain: Container,
  tip: SqlRow,
  day: number,
  name: string,
  offset: number,
  signal: AbortSignal,
) {
  const previous = tip.resume_day === day ? Number(tip.resume_shift) : 0;
  const base = Number(tip.base_seq ?? 0);
  const copied = Number(tip.copied_seq ?? 0);
  if (
    base <= copied ||
    tip.copy_gap_seq !== base ||
    tip.resume_seq === base ||
    offset === 0 ||
    !archive.length
  )
    return previous;
  const length = await archive.length(chain, name, signal);
  const confirmed = tip.copied_day === day ? Number(tip.copied_bytes) : 0;
  // A lost receipt may already have left a matching prefix. Never move an
  // acknowledged boundary backwards or repair a truncated confirmed copy.
  const expected = offset - previous;
  if (length < confirmed || expected < confirmed)
    throw new IntegrityFailure(chain);
  const shift = offset - Math.min(expected, length);
  // Pin before appending. On a lost acknowledgement we must compare bytes
  // at exactly the same position, even if the physical length has changed.
  const changed = await store.run(
    {
      sql: "UPDATE audit_chain SET resume_day=@day,resume_shift=@shift,resume_seq=@base WHERE chain=@chain AND base_seq=@base AND copy_gap_seq=@base AND COALESCE(copied_seq,0)=@copied AND (resume_seq IS NULL OR resume_seq<@base)",
      params: { chain, day, shift, base, copied },
    },
    signal,
  );
  if (changed !== 1) throw new Error("Audit cursor changed during recovery");
  return shift;
}
