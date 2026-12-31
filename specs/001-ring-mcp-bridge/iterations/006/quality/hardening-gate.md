# Hardening Gate: Iteration 006

**Schema**: v1
**Gate ID**: `pre-implementation-hardening`
**Feature Ref**: `specs/001-ring-mcp-bridge/spec.md`
**Iteration Ref**: `specs/001-ring-mcp-bridge/iterations/006`
**Requested Review Class**: `strongest-available`
**Effective Review Class**: `(pending hardening review)`
**Overall Verdict**: `ready`
**Approval Ref**: `—`
**Reviewed By**: Reviewer (pending)
**Reviewed At**: 2026-12-31T16:19:17Z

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
| `security-surface` | `security` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | The audit check still finds a changed, emptied or removed entry in the protected part. The chain starts again only after the released version ran, and never without a record in the one-year audit and a notice to the owner. Frames that the owner deleted, or that passed the retention time, are never served, also not by the previous home. Updated dependencies pass the audit gate. Notices and logs carry no private identifiers. | `true` | R01 must not turn a missing check value into a way to hide a change. F03 and D01 close known gaps. | `—` |
| `error-handling-expectations` | `robustness` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | A failed restart of the chain rolls back completely and is tried again. It never blocks the storing of events. A household that is unknown now is not the same as one that may not receive pushes. A silent core still raises an alert. | `true` | R01, F01 and A01 change what happens after a failure. Each has a test for the failure and for the normal case. | `—` |
| `retry-idempotency-requirements` | `resilience` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | A second start does not restart the chain again. A saved push arrives once after its household returns. Overlapping reads never move a saved place back. A repeated deletion has no further effect. | `true` | R01, F01, F02 and F03 repeat work after a restart, a reconnect or an overlap. | `—` |
| `test-integrity-targets` | `verification` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | Each correction has a test that fails without it. R01 and F02 run on a real SQL Server and not only on SQLite. The tests for R01 include a changed, an emptied and a removed entry, which must still fail. | `true` | The review of 005 found evidence that claimed more than its tests checked. The Reviewer compares each claim with its test. | `—` |
| `operational-resilience-concerns` | `operability` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | The core works with the previous home before the home is upgraded. Going back and upgrading again works on one filled database. Migrations, speed on slow storage, steps, way back and stop conditions are in the report before the owner decides. Each health problem raises its own alert. | `true` | V01 prepares the first deployment since 2 December. V02 needs the owner's approval and may stay open. | `—` |

## Lens Activation (Planning Baseline)

| Lens Ref | Activation | Planned Evidence Path |
| --- | --- | --- |
| `security-baseline@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/006/quality/lenses/security-baseline.md` |
| `robustness-baseline@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/006/quality/lenses/robustness-baseline.md` |
| `test-integrity@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/006/quality/lenses/test-integrity.md` |

## Rules to review

- [Restart of the event chain](../../../data-model.md#audit-entry), for R01.
- [Deleted camera frames](../../../contracts/connector-link.md#media-chunks-003), for F03.
- The [technical design](../plan.md#technical-design) of the other tasks.

## Notes

The computed verdict `ready` means only that the plan covers the five concerns. The displayed date is the creation date of this file. The independent review and sign-off by the Reviewer are still required before implementation, and all runtime checks are open. No exception and no permission to implement is claimed.

### Questions for the hardening review

1. Can somebody with write access to the database hide a changed event behind a false restart? What would the owner see?
2. Can the restart of the chain run while an old core still writes, for example during a deployment?
3. Can the split of the health alert make a silent core invisible, or send the same message again and again?
4. Can a kept recovery push reach a household whose sharing ended in the meantime?
5. What is missing from the deployment report before the owner can decide?
