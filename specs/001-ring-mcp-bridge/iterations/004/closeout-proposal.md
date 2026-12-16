# Iteration 004 · Decision packet

Prepared 16 December 2026 against field evidence at `ec2555e`. The iteration is executing. Of 13 tasks, 10 are done and three remain in progress. No scope change is recorded as approved. The estimate totals 42 points, including 6 for the three open tasks. Actual effort was not recorded, so delivered points and estimation variance are unknown.

## Proposed dispositions

| Task and owner | Evidence and gap | Recommendation pending approval |
| --- | --- | --- |
| V02 · Codex · 2 points | The unattended week, SMS timing and partial November invoice have evidence. The reported 10 HIGH and 9 MEDIUM samples lack raw per-event reconciliation. T049 lacks paired visible times and the field processing p95. T056 lacks proof of actual alert email receipt. T061 lacks the simultaneous end-of-soak clock check. | Propose moving only the missing verification to 005. Preserve the original thresholds. Keep historical unknowns separate from new measurements. Do not award a pass for the missing observations. |
| V03 · Codex · 1 point | **SC-002 failed.** Ring history confirms the known HIGH doorbell at 2026-12-16 09:03:44 UTC. Neither client recovered it. The 13:10:05 UTC callback remains uncorrelated. The independent retained-ID comparison is incomplete. | Propose carrying the unresolved recovery defect, deterministic reproduction, fix and verification to 005 as first priority. Preserve the failed result in 004. Recovery is unaccepted and the cause remains unknown. |
| RV · Claude · 3 points | The independent RW review passed at `fdee58c`. Later pilot findings and a new production audit result require a final disposition. The SQL Server matrix and mechanical findings also need reconciliation. | Retain in 004. Resolve the production dependency finding, check the findings and outstanding evidence, confirm current independent review eligibility and obtain the required human decision. No exception requested for the dependency. |

See the [review](review.md), [field results](quality/quality-evidence.md), [audit](dependency-report.md) and [005 candidate backlog](../../iteration-005-seed.md). DRIFT-004-09 and DRIFT-004-10 remain proposed follow-ups alongside delivery tracing and subscription health. The recovery failure takes priority over those improvements.

## Evidence and limits

The two consumers resumed their saved cursors. Dot reached its end through an unfiltered traversal. Claude checked independent filtered traversals. The LOW summary accounted for six late entries. It did not account for the missing press. A later HIGH press worked online. A timestamp discrepancy between Ring history and the live event remains unexplained. No inference about pairing, routing or connector behavior has been accepted as a root cause.

The missed delivery prevents an unqualified reliability claim. No deployment or release is part of this proposal. Any approved deferral must retain the requirement, rationale, named owner, acceptance check and recorded human decision. Until that happens the original tasks remain open.

## Retrospective inputs for the later ceremony

**What worked.** Two real clients and an independent upstream record exposed a gap that a green health response and continuous sequence numbers could not reveal. The original checkpoints remained usable.

**What was hard.** Dot was still paging at shutdown. Readiness was relayed before a final checkpoint existed. The recovery summary filter was later mistyped. Neither callback timing nor the six-row batch proves that every source event entered storage.

**Lessons and next actions.** Codex should use explicit ready acknowledgments from both readers and a recorded source inventory before a controlled interruption. For the proposed fixture, bind expected IDs to persisted rows and to the summary. Claude should check coverage independently and require a failing control. Keep the natural latency sample separate from fault injection.

These notes provide input to retro. The formal retrospective, closeout dashboard capture and iteration seal follow their own gates. No 005 work is started by recording the proposal.
