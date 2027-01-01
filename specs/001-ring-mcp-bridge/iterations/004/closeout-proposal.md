# Iteration 004 · Decision packet

Field evidence at `ec2555e`. Alon deferred V02 and V03 to the 005 backlog on 20 December 2026. Review approval, closeout and starting 005 remain unauthorized. [Maintainer decision](../../../../.squad/decisions.md#2026-12-20--iteration-004-field-deferrals). The 42 planned points cover 10 completed tasks (36), two deferred tasks (3) and RV in progress (3). Actual effort is unknown.

## Task dispositions

| Task and owner | Evidence and gap | Disposition on 20 December |
| --- | --- | --- |
| V02 · Codex · 2 points | The unattended week, SMS timing and partial November invoice have evidence. The reported 10 HIGH and 9 MEDIUM samples lack raw per-event reconciliation. T049 lacks paired visible times and the field processing p95. T056 lacks proof of actual alert email receipt. T061 lacks the simultaneous end-of-soak clock check. | Deferred only the missing verification to the 005 backlog. Preserve the original thresholds. Keep historical unknowns separate from new measurements. Do not award a pass for the missing observations. |
| V03 · Codex · 1 point | **SC-002 failed.** Ring history confirms the known HIGH doorbell at 2026-12-16 09:03:44 UTC. Neither client recovered it. The 13:10:05 UTC callback remains uncorrelated. The independent retained-ID comparison is incomplete. | Deferred to the 005 backlog as first priority for deterministic reproduction, repair and verification. Preserve the failed result in 004. Recovery is unaccepted and the cause remains unknown. |
| RV · Claude · 3 points | The RW review at `fdee58c` predates the field observations and dependency updates. The 18 December production recheck found zero advisories. See [field triage](quality/field-triage.md) and [verification](coverage-evidence.md). | Retain in 004. Require independent verification of the updated dependencies and field dispositions. The owner decided both field dispositions. Review sign-off remains pending. |

See the [review](review.md), [field results](quality/quality-evidence.md), [audit](dependency-report.md) and [005 candidate backlog](../../iteration-005-seed.md). DRIFT-004-09 and DRIFT-004-10 remain proposed follow-ups alongside delivery tracing and subscription health. The recovery failure takes priority over those improvements.

## Evidence and limits

The two consumers resumed their saved cursors. Dot reached its end through an unfiltered traversal. Claude checked independent filtered traversals. The LOW summary accounted for six late entries. It did not account for the missing press. A later HIGH press worked online. A timestamp discrepancy between Ring history and the live event remains unexplained. No inference about pairing, routing or connector behavior has been accepted as a root cause.

The missed delivery prevents an unqualified reliability claim. No deployment or release is part of this proposal. The [task ledger](tasks-progress.yml) records both deferrals. Codex owns the follow-up work and Claude reviews the evidence independently.

## Retrospective inputs for the later ceremony

**What worked.** Two real clients and an independent upstream record exposed a gap that a green health response and continuous sequence numbers could not reveal. The original checkpoints remained usable.

**What was hard.** Dot was still paging at shutdown. Readiness was relayed before a final checkpoint existed. The recovery summary filter was later mistyped. Neither callback timing nor the six-row batch proves that every source event entered storage.

**Lessons and next actions.** Codex should use explicit ready acknowledgments from both readers and a recorded source inventory before a controlled interruption. For the proposed fixture, bind expected IDs to persisted rows and to the summary. Claude should check coverage independently and require a failing control. Keep the natural latency sample separate from fault injection.

These notes provide input to retro. The formal retrospective, closeout dashboard capture and iteration seal follow their own gates. No 005 work is started by recording the proposal.
