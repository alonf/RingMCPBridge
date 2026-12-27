# Hardening Gate: Iteration 005

**Schema**: v1
**Gate ID**: `pre-implementation-hardening`
**Feature Ref**: `specs/001-ring-mcp-bridge/spec.md`
**Iteration Ref**: `specs/001-ring-mcp-bridge/iterations/005`
**Requested Review Class**: `strongest-available`
**Effective Review Class**: `(pending hardening review)`
**Overall Verdict**: `ready`
**Approval Ref**: `—`
**Reviewed By**: Reviewer (pending)
**Reviewed At**: 2026-12-27T13:18:49Z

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
| `security-surface` | `security` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | Recheck account, household, grant, camera, kind and lens before publication. Reject revoked grants and redact identifiers. Send stills above 1280 pixels only to a service approved for that camera, and keep them out of the agent cache. | `true` | R01 and V03 exercise cross-scope, revoked and shared routes. I01 exercises unapproved services, revoked grants and cache separation. | `—` |
| `error-handling-expectations` | `robustness` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | Roll back partial scans. Surface gaps, ambiguous evidence and exhausted retries. Distinguish estimate from exact time. Keep proportions when Ring rejects a still size, with one bounded retry. | `true` | R02 and V03 must retain progress and distinguish unsupported history from an empty response. | `—` |
| `retry-idempotency-requirements` | `resilience` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | Commit identity, outbound work and scan progress atomically. Deduplicate events, members and markers. Bound retries. | `true` | V03 repeats callbacks, scans and acknowledgements on both sides of a crash. | `—` |
| `test-integrity-targets` | `verification` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | D01 must fail on the absent press of a paired doorbell and on the duplicate press. V03 requires exact identity and summary membership for two readers. | `true` | Independently reproduce SC-002 controls and keep V02 unknowns separate in quality evidence. | `—` |
| `operational-resilience-concerns` | `operability` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | Exercise lease loss, timer restart, audit integrity, copy lag and old connector behavior. Preserve supported delivery and reject unsupported controls. | `true` | H01 covers local faults. V02 and V03 still need field evidence. The prior deferral does not establish acceptance. | `—` |

## Lens Activation (Planning Baseline)

| Lens Ref | Activation | Planned Evidence Path |
| --- | --- | --- |
| `security-baseline@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/005/quality/lenses/security-baseline.md` |
| `robustness-baseline@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/005/quality/lenses/robustness-baseline.md` |
| `test-integrity@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/005/quality/lenses/test-integrity.md` |

## Notes

The computed verdict reflects coverage of the five concerns at planning time only. The displayed date records scaffold creation. Independent review and sign-off are still required before implementation. All five runtime checks remain outstanding. No exception or implementation authorization is claimed.
