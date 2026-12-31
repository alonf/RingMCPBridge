# Hardening Gate: Iteration 006

**Schema**: v1
**Gate ID**: `pre-implementation-hardening`
**Feature Ref**: `specs/001-ring-mcp-bridge/spec.md`
**Iteration Ref**: `specs/001-ring-mcp-bridge/iterations/006`
**Requested Review Class**: `strongest-available`
**Effective Review Class**: `independent host, gpt-6.3-astra in codex-cli 0.180.0, class not attested`
**Overall Verdict**: `ready`
**Approval Ref**: `—`
**Reviewed By**: Codex, first checkpoint, `ready with corrections` on `303c43e`. The Implementer made the corrections, and Codex has not read them yet
**Reviewed At**: 2026-12-31T17:36:38Z

<!--
  Concern Review schema (validator-enforced):
  - Status MUST be one of: `addressed` | `not-applicable` | `deferred-with-approval`. The validator
    rejects placeholder values like `tbd`. Pick a real status per concern before implementation.
  - When Status is `addressed`: EvidenceBasis = `planning-time-analysis`, RuntimeEvidenceStatus =
    `pending-post-implementation`, ExpectedControls = concrete controls you will enforce.
  - When Status is `not-applicable`: EvidenceBasis = `not-applicable`, RuntimeEvidenceStatus =
    `not-needed`, ExpectedControls = `—`. Rationale must explain WHY this concern does not apply.
  - When Status is `deferred-with-approval`: same evidence fields as `addressed`, AND the Approval
    column must reference an approval record (decision or defer) with a recorded human approval.
  - Overall Verdict is computed: `ready` when every concern is addressed/not-applicable/deferred-
    with-approval; `blocked` otherwise. Update the metadata above when you change the table.
-->

## Concern Review

| Concern | Category | Status | Evidence Basis | Runtime Evidence Status | Expected Controls | Blocking | Rationale | Approval |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `security-surface` | `security` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | The audit check still finds a changed, emptied or removed entry in the protected part. The chain starts again only after the released version ran, and never without a record in the one-year audit and a notice to the owner. Updated dependencies pass the audit gate. Notices and logs carry no private identifiers. | `true` | R01 must not turn a missing check value into a way to hide a change. D01 closes known gaps. | `—` |
| `error-handling-expectations` | `robustness` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | A failed restart of the chain rolls back completely and is tried again. Until there is a definite result, events wait at home. After a mismatch they are stored as before. A household that is unknown now is not the same as one that may not receive pushes. A silent core still raises an alert. | `true` | R01, F01 and A01 change what happens after a failure. Each has a test for the failure and for the normal case. | `—` |
| `retry-idempotency-requirements` | `resilience` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | A second start does not restart the chain again. A saved push arrives once after its household returns. Overlapping reads never move a saved place back. | `true` | R01, F01 and F02 repeat work after a restart, a reconnect or an overlap. | `—` |
| `test-integrity-targets` | `verification` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | Each correction has a test that fails without it. R01 and F02 run on a real SQL Server and not only on SQLite. The tests for R01 include a changed, an emptied and a removed entry, which must still fail. | `true` | The review of 005 found evidence that claimed more than its tests checked. The Reviewer compares each claim with its test. | `—` |
| `operational-resilience-concerns` | `operability` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | The core works with the previous home before the home is upgraded. Going back and upgrading again works on one filled database. Migrations, speed on slow storage, steps, way back and stop conditions are in the report before the owner decides. Each health problem raises its own alert. | `true` | V01 prepares the first deployment since 2 December. V02 needs the owner's approval and may stay open. | `—` |

## Lens Activation (Planning Baseline)

| Lens Ref | Activation | Planned Evidence Path |
| --- | --- | --- |
| `security-baseline@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/006/quality/lenses/security-baseline.md` |
| `robustness-baseline@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/006/quality/lenses/robustness-baseline.md` |
| `test-integrity@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/006/quality/lenses/test-integrity.md` |

## Independent review, first checkpoint

Codex read the rules, the plan and the code at `303c43e` without running tests. Its verdict was "ready with corrections". The Implementer checked each point against the code. The controls below belong to the acceptance of the tasks they name.

| Control | Codex found | Correction | Task |
| --- | --- | --- | --- |
| H1 | A changed event with cleared check values could pass as an entry of the released version | An unprotected entry must have exactly the form that the released version writes. The first protected entry must link to the anchor. The entry after the anchor must be gone if the head entry is gone | R01 |
| H2 | A normal empty chain without a protected entry would count as a mismatch | A chain without a head value may miss any number of entries. Tested on both databases | R01 |
| H3 | The check at the start of the process is too early, because the lease comes later | The check runs in each lease term, before links and maintenance. A test takes over the lease while an old transaction is still open | R01 |
| H4 | A failed restart followed by a new event leaves a mix that no later try accepts | No event is stored before there is a definite result. The home keeps its events meanwhile | R01 |
| H5 | An audit mismatch stops the sending of saved recovery pushes, because both are in one maintenance run. `77cf043` does not have this problem | The pushes are sent also when the purge fails | R01 |
| H6 | Two restarts in 30 minutes, or an outage, could hide a notice. The log filter would drop the new field | One alert for each restart entry, for 24 hours, read from the database. The field is added to the allowed log fields | R01, A01 |
| H7 | A changed alert query could lose the case of a silent core. The present test treats "no sample" as impossible | The first step stays without a grouping key. Each reason stands alone, and the combined reason goes away. Tests cover no data, repeated runs and separate recovery | A01 |
| H8 | The first send of a push does not check the permission again. `77cf043` has the same short gap | The permission is checked before every webhook send. "Unknown now" goes through all retry paths separately | F01 |
| H9 | A comparison of the event number alone would block a client after a change of the epoch | The epoch is compared first, then the number. Tests cover two first reads at once and a late read of an old epoch | F02 |
| H10 | The deployment report lacks a rehearsed way back, limits for stopping and proof of the lease change | Going back and upgrading again is rehearsed on one filled database, with saved pushes, the audit check, the deletion and both home versions. The report names the image to go back to, measurable stop limits, the way out of a failed migration and the proof that the lease changed. The restart check takes at most 60 seconds on slow storage [P] | V01 |

**F03 needs a different design.** Codex showed three gaps in the frame rules:

- A picture taken up to one second before the deletion could still pass.
- The released core already sends the planned "drop" signal for a normal request. A picture would then be lost and the battery used again.
- A picture that is being taken during the deletion could come back into memory.

A safe version needs its own capability and message on the link.

## Size and scope

| Task | Approved plan | Codex |
| --- | ---: | ---: |
| R01 | 5 | 8 |
| A01 | 2 | 3 |
| F01 | 2 | 3 |
| V01 | 4 | 5 |
| F03 | 2 | 5 |
| All other tasks | 27 | 27 |
| Total | 42 | 51 |

The Implementer agrees with these estimates and proposes **46 points without F03**. F03 moves to iteration 007. Its finding `cfa2c62b` exists in `77cf043` too, so a deployment does not make it worse. The plan and the capacity stay at 42 until the owner decides.

## Notes

The computed verdict `ready` means only that the plan covers the five concerns. The displayed date is that of the Codex review. Codex gave a conditional sign-off, and the corrections are in the text. It reads them again at the code review. All runtime checks are open. No permission to implement is claimed.
