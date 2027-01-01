// What the home says about recovery inside an event's `data` (iteration 005, R02;
// contracts/connector-link.md "Recovery batches and estimated times"). The core reads it with care:
// a connector of another release may send nothing, or something this one does not know.
import { z } from "zod";

/** The batch an event was written in, and whether Ring's callback for it was too late to be live. */
export interface RecoveryFacts {
  readonly batchId?: string;
  readonly delayed: boolean;
}

const FACTS = z.object({
  recovery: z.object({
    batch_id: z.uuid(),
    delayed: z.literal(true).optional(),
  }),
});

export function recoveryFactsOf(
  data: Readonly<Record<string, unknown>> | undefined,
): RecoveryFacts {
  const facts = FACTS.safeParse(data);
  if (!facts.success) return { delayed: false };
  const { batch_id: batchId, delayed } = facts.data.recovery;
  return { batchId, delayed: delayed === true };
}
