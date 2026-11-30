# Iteration 004 seed

## Deferred findings

| Finding | Condition |
| --- | --- |
| 7 · LOW event cost | Measure sensor-heavy delivery with and without LOW opt-ins against SC-001 latency and SC-011 cost before optimizing. |
| 8 · Upstream media domains | Establish the valid Ring download destinations and compatibility evidence before narrowing the allowlist. |
| 9 · Playback quotas | Measure owner views and seek/range traffic against the receiver allowance before choosing separate limits. Audit attribution is 003 work. |

## Open field acceptance from V02

| Task | Pass condition and evidence |
| --- | --- |
| T049 | Measure trigger-to-visible HIGH and MEDIUM notifications against the original ceilings in T049, separately from webhook acceptance. |
| T056 | Confirm Azure evaluation and actual receipt of both alert email and SMS. Preserve the fired/resolved SMS evidence and check timing against SC-010's 15 minutes. |
| T061 · Soak and clocks | Confirm seven consecutive days without manual Ring re-login and complete the original connector/core clock comparison. Record any interruption. |
| T061 · November charges | When the invoice closes, record the actual deployment charges, currency, billing period and days in service against SC-011's $30 monthly ceiling. Identify any partial month. |

Observation started 2026-11-30 at 21:27:34 UTC. Authenticated bridge health returned a cached sample with home link up, Ring session, database and push OK, and zero queued events. Earliest seven-day completion is 2026-12-07 at 21:27:34 UTC, subject to corroborating logs and owner confirmation. The November bill remains open.

[Original field procedures and ceilings](tasks-iteration-002.md) · [Iteration 003 review](iterations/003/review.md)
