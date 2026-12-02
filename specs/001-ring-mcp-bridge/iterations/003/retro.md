# Retrospective: Iteration 003

**Schema**: v1
**Date**: 2026-12-02

## Estimation Accuracy

| Task | Estimated | Actual | Delta |
| ---- | --------- | ------ | ----- |
| M01 | 3 | Unrecorded | Unknown |
| M02 | 5 | Unrecorded | Unknown |
| M03 | 5 | Unrecorded | Unknown |
| M04 | 3.5 | Unrecorded | Unknown |
| M05 | 2 | Unrecorded | Unknown |
| M06 | 4 | Unrecorded | Unknown |
| F01 | 3.5 | Unrecorded | Unknown |
| Q01 | 3 | Unrecorded | Unknown |
| Q02 | 2 | Unrecorded | Unknown |
| V01 | 2 | Unrecorded | Unknown |
| RV | 3 | Unrecorded | Unknown |
| RW | 4 | Unrecorded | Unknown |

**Average variance**: Unknown. Final effort was not recorded for any retained task. The original plan allocated 42 points. Its 12 retained rows total 40 after the two-point V02 field task moved to iteration 004. Scope moved by two points. Actual effort cannot be derived from that difference. [Plan](plan.md)

## Phase Variance

| Phase | Estimated points | Actual | Delta | Evidence |
| --- | ---: | --- | --- | --- |
| Planning | Outside cap | Unrecorded | Unknown | The owner chose one approval per camera and receiving service for photos and clips. |
| Discovery | 3 | Unrecorded | Unknown | The pilot identified media for a particular event and established browser playback. |
| Implementation | 26 | Unrecorded | Unknown | The retained tasks cover media access, capture, preferences, history and battery reporting. |
| Verification and pilot | 6 | Unrecorded | Unknown | Four points retained. V02's two points and original field criteria moved to 004. |
| Review | 3 | Unrecorded | Unknown | Claude's final run took about 8 minutes 38 seconds. This is elapsed time for one run. |
| Rework | 4 | Unrecorded | Unknown | Committed failing tests preceded fixes. The final run verified webhook retry eligibility and examined the seven previously uncovered tests. |
| Total | 42 | Unrecorded | Unknown | Twelve retained tasks accepted. V02 remains blocked in the historical ledger. |

## Drift Summary

The [drift log](drift-log.md) records six entries. Five have a recorded resolution. DRIFT-003-03 still calls for reconciliation of the generated progress summary. Two sign-off entries document the plan-state conflict, the records-only changes after review and the exception for the unrelated November 7 review block. The approved December 1 review remains identifiable by run and tree. [Sign-off evidence](review.md)

## What Went Well

- On deployed revision `3b5afcf`, the separate receiver used its own login to download the exact approved event's 85,423-byte JPEG and 1,211,701-byte MP4. Both returned HTTP 200. A 1,024-byte MP4 range returned 206 and matched the full file. The owner separately confirmed browser playback with the expected sound. [Production acceptance](review.md#production-acceptance)
- All 97 observed webhook deliveries returned 200. Separating webhook dispatch from slow stream preference lookups reduced local p95 from 767 ms to 6.2 ms in the two-reader test. The final rework run measured 16.3 ms over 24 events. Two independent test cursors each recovered the same five events with zero duplicates. [Delivery evidence](quality/quality-evidence.md)
- On the rework branch, 1,945 regression tests passed, 28 were skipped and all 150 browser checks passed. Claude checked withdrawal and household authorization on retry and identified the two remaining test gaps. [Final review](review.md#final-independent-review)

## What Didn't Go Well

- The separate-receiver exercise initially selected a same-named camera in another household. Checking household, camera, receiver and event together exposed the mismatch. Opening the owner's playback link alone could not exercise receiver authorization.
- Concurrent clip staging and permission checks on webhook retries required rework after the monitored release. The first review rounds left some test bodies unread. The deployed ChatGPT and Claude clients still need an owner-scheduled restart and cursor-resumption check.
- The review and sign-off gates required different plan states. The validator later suggested an unrelated independent review. Recovering the actual decision required comparing the stored authorizations, review digest and changes between commits. [Drift record](drift-log.md)
- The scaffold's dependency report lists 28 high/critical findings in its summary. Its embedded npm metadata reports five high, one critical and 13 moderate. The scaffold did not run a coverage command. Production exposure and a fresh coverage percentage remain unverified. [Dependency report](dependency-report.md) and [coverage evidence](coverage-evidence.md)

## Lessons Learned

A webhook 200 measures endpoint acceptance. A notification stopwatch measures what the owner saw. Likewise, supplying two saved cursors proves pull recovery for those readers. Observing real clients resume on their own requires a separate test. Preserve the observer, revision and credential used for each claim.

## Improvement Actions

| Owner | When | Action and evidence |
| --- | --- | --- |
| Implementer and reviewer | Before the next release decision | Reconcile the dependency counts against the lockfile and production dependency graph. Identify affected versions and record the disposition of each applicable high or critical advisory. |
| Implementer | At each task completion in 004 | Record actual effort and field wait time separately so the next retro can calculate variance. |
| Implementer and reviewer | Next media and delivery test review | Exercise the 64-stream global limit and recovery, and test a recorded clip including key frames at exactly 32 MiB. Verify the test bodies and both sides of each limit. |
| Alon and implementer | During 004 field acceptance | Collect ten user-visible notification timings, confirm alert email receipt, verify the seven-day soak and clock comparison, and reconcile the November invoice with days in service. Preserve the original pass conditions. [Field criteria](../../iteration-004-seed.md#open-field-acceptance-from-v02) |
| Alon and implementer | At an owner-scheduled restart | Observe ChatGPT and Claude independently. Compare recovered IDs with the retained log and report gaps and duplicates for each client. |

## Triage: Reviewer-Instruction Candidates

- Promote verifying media with the receiver's own credential, the exact event, full file bytes and a range request. For a revoked grant, check authorization again on the next read.
- Promote inspecting retry paths after permission changes and reading regression assertions. Track the three advisory notes on persistent label failures, battery-cap auditing and oversized permission forms with the two specific boundary tests. [Gap ledger](review.md#gap-ledger)

## Calibration Suggestion

Keep 42 points as the provisional planning cap. The iteration supplies no measured velocity for changing it. Schedule calendar-dependent observations before assigning their acceptance to an iteration.

## Signals for Next Iteration

The soak started on November 30 at 21:27:34 UTC. The earliest seven-day observation is December 7 at 21:27:34 UTC and requires corroborating logs. The November bill needs the actual invoice and verified days in service. Notification timing and email receipt remain open. The reviewed rework awaits a separate release decision. Production remains in monitored use on `3b5afcf`.
