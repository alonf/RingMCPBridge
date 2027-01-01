# Retrospective: Iteration 004

**Schema**: v1
**Date**: 2026-12-26

The team completed 11 of 13 tasks. The two [approved deferrals](../../../../.squad/decisions.md#2026-12-20--iteration-004-field-deferrals) account for three of the 42 planned points. Review sign-off on 22 December covers the retained scope. **The controlled outage test failed.** Recovery remains unaccepted and release stays on hold.

## Estimation Accuracy

| Task | Estimated | Actual | Delta |
| ---- | --------- | ------ | ----- |
| D01 | 1 | Unrecorded | Unknown |
| D02 | 2 | Unrecorded | Unknown |
| C01 | 7 | Unrecorded | Unknown |
| C02 | 2 | Unrecorded | Unknown |
| C03 | 5 | Unrecorded | Unknown |
| U01 | 4 | Unrecorded | Unknown |
| A01 | 6 | Unrecorded | Unknown |
| V02 | 2 | Unrecorded | Unknown |
| V03 | 1 | Unrecorded | Unknown |
| V04 | 2 | Unrecorded | Unknown |
| V05 | 2 | Unrecorded | Unknown |
| RV | 3 | Unrecorded | Unknown |
| RW | 5 | Unrecorded | Unknown |

**Average variance**: Unknown. The [plan](plan.md) has no actuals for any task. The [task ledger](tasks-progress.yml) records status and timestamps. Those timestamps include overlapping work, review waits and field observation windows, so they cannot establish effort in story points. V02 and V03 both consumed work before deferral.

## Phase Variance

| Phase | Estimated | Actual | Delta | Notes |
| ----- | --------- | ------ | ----- | ----- |
| Planning | Outside cap | Unrecorded | Unknown | Owner decisions clarified confirmation for Away to Home and the lifetime of lockout notices. |
| Discovery | 3 | Unrecorded | Unknown | D01 and D02 finished. Protected input in Dot remained inconclusive, so the private Disarm page stayed in scope. |
| Implementation | 24 | Unrecorded | Unknown | Five tasks covered controls, notices, administration, access revocation and audit integrity. |
| Verification and pilot | 7 | Unrecorded | Unknown | V04 and V05 account for four completed points. The maintainer deferred V02 and V03 with their original evidence limits. |
| Review | 3 | Unrecorded | Unknown | Incomplete rounds required further independent inspection. All six controller checks passed in the final round. |
| Rework | 5 | Unrecorded | Unknown | Separate reproductions exposed client identity, timer cleanup and archive recovery defects. |
| Total | 42 | Unrecorded | Unknown | 39 planned points completed and three deferred. Actual effort remains unknown. |

## Drift Summary

The [drift log](drift-log.md) records 16 events. Fourteen have a recorded disposition, including the deferral of DRIFT-004-11. DRIFT-004-02 and DRIFT-004-08 changed the specification. DRIFT-004-12 through DRIFT-004-16 led to fixes and verification. Two observations still need a decision.

- **DRIFT-004-09**. Dot reported an outer INVALID_ARGUMENT when the bridge reported retryable CONNECTOR_BUSY. Serial retries succeeded. The layer responsible remains unknown.
- **DRIFT-004-10**. A direct LOW motion receipt conflicts with the published pull-only description. Optional routing exists. The historical rules for that event are unknown.

## What the Review Left Behind

- The review left nothing behind: no finding was still open, kept as a follow-up, or demoted at sign-off.

That statement covers independent review findings. The [technical review](review.md) and [decision packet](closeout-proposal.md) preserve two separate field outcomes.

- **V02, incomplete**. Evidence covers the unattended week, SMS timing and part of the November invoice. The reported 10 HIGH and 9 MEDIUM samples still lack raw event-by-event reconciliation. Paired visible times, field processing p95, actual email receipt and simultaneous end-of-soak clock readings remain missing.
- **V03, failed and unaccepted**. Ring history confirmed the HIGH doorbell press at 2026-12-16 09:03:44 UTC. Neither reader found it in recovered history. The callback at 13:10:05 UTC remains uncorrelated. The later live press confirms online delivery for that separate event. The cause of the missing press remains unproven. See the [field evidence](quality/quality-evidence.md) at commit `ec2555e`.

## What Went Well

- Independent readers resumed saved cursors. Dot reached the last page and Claude checked filtered traversals. Comparing those results with the upstream event exposed a loss that a zero backlog and continuous sequence numbers could not reveal.
- The [partial-day regression](quality/quality-evidence.md#rw--partial-day-archive-recovery) used real append behavior with SQLite and SQL Server plus Azurite. All 12 cases passed, including lost receipts, a confirmed prefix and missing confirmed data. The final local run passed 2,065 tests across 139 files with 17 skips.
- Independent review caught a blind spot in the host test selection. Running the whole simulated control suite included pre-dispatch exceptions and late receipts. The final [review record](state.md) identifies the scope of each round.

## What Didn't Go Well

- The cloud stopped before Dot had reached its final checkpoint. Recovery evidence depended on a partial cursor and a long traversal. A later search used the wrong recovery event name. The six recovered entries at sequences 13663–13668 matched summary 13669, but the source press was absent.
- A substitute archive ignored byte positions. Testing expiry across separate UTC days missed the same-day stall. The team needed another review cycle to expose it.
- The [003 retrospective](../003/retro.md) already called for actual effort and field wait time to be recorded separately. All 13 actuals remained blank in 004, leaving the team unable to calibrate estimates.
- The retrospective and governance checks handled deferred tasks differently. Beta44 accepted the two named deferrals after the Gap Ledger linked the original decision in the form used by 003. The retrospective also expected an Estimated effort header where the reviewed plan used Points. Committing a rename invalidated the review. Revert `45f6068` restored the earlier tree. The temporary working-copy rename allowed scaffolding, and checkout restored the original file hash.

## Lessons Learned

1. Reconcile an independently known source identity through persistence, both readers and the recovery summary. An intact sequence only describes events that entered storage.
2. Test the property on which recovery depends. For append storage that means byte positions, confirmed prefixes and retries after an ambiguous write. For notification timing it means an independent receiver timestamp.
3. Keep the reviewed plan stable. Record later task decisions in the task ledger and verify the retrospective input format before the last review. The approved ledger and review show 11 completed tasks even though the original plan snapshot lists ten.

## Improvement Actions

| Owner | When | Action and evidence |
| --- | --- | --- |
| Codex, with Claude reviewing | First priority if 005 is authorized | Reproduce DRIFT-004-11 in the isolated fixture below. Retain the failing control and the passing replay assertions. |
| Codex | At the next authorized field verification | Join source and receipt IDs, retain original HIGH ≤10 s and MEDIUM ≤30 s criteria, collect missing V02 evidence and label any replacement observations separately. |
| Codex and Claude | At the next planning and task reviews | Record actual effort and field waiting time separately at each completion or deferral. Check every row before review and report the number of measured rows. |
| Codex | Before a future review freeze | Propose a compatibility test for the Specrew maintainer covering both phase headers and named task deferrals. Require the reviewed plan hash to stay unchanged throughout scaffolding. |
| Claude | Before any release recommendation | Reconcile generated dependency counts with the underlying audit metadata, and verify the dependency graph and evidence used for the recommendation. |

## Triage: Reviewer-Instruction Candidates

- **PROMOTE**. Claude should require at least one failing control and an explicit source-to-reader comparison for recovery claims. Include the exact event kind and compare summary members.
- **PROMOTE**. Codex should include same-day retention cutoffs, receipt loss and confirmed-prefix corruption in archive regression selections. Claude should verify the test runner selected the intended cases.
- **DEFER**. Keep client-specific retry mapping as an investigation until a paired, redacted bridge response and Dot classification are available. Codex owns the proposed evidence collection for DRIFT-004-09.
- **DROP**. Exclude queue depth as a standalone acceptance criterion for recovery. The missing HIGH press is a counterexample.

## Calibration Suggestion

Keep the 42-point planning cap provisional. The 39 completed points describe retained scope. There is no measured velocity for increasing or reducing capacity. At the next authorized planning session, separate work the team controls from evidence that depends on calendar time, live traffic or an external recipient. Include a review allowance for failure-path testing and record actual effort before changing the cap.

## Signals for Next Iteration

The [005 backlog](../../iteration-005-seed.md#required-deterministic-regression) remains unauthorized. DRIFT-004-11 comes first. Codex owns the repair and Claude independently checks the evidence.

1. Keep the simulated home connector running and stop only the isolated bridge core. Inject a known, eligible HIGH `doorbell.ding` with a stable identity during the outage. Preserve the source history and both reader checkpoints.
2. Restore the core. Require exactly one retained row with the original identity, occurrence time, HIGH priority and late flag. Each reader must find it exactly once through the final page.
3. Correlate the row with a HIGH `bridge.events_recovered` for the same household and batch. For the isolated press require a count of one and sequence and time bounds matching that row.
4. Repeat recovery and check that neither the row nor its accounting is duplicated. A negative control omitting the press must fail. Use no live devices or production restart.

V02 carries only its missing evidence. Delivery tracing, subscription health and the two undecided drift items remain proposals. This retrospective records lessons and does not authorize release, iteration closeout or work on 005.
