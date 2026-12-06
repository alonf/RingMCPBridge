# Hardening Gate: Iteration 004

**Schema**: v1
**Gate ID**: `pre-implementation-hardening`
**Feature Ref**: `specs/001-ring-mcp-bridge/spec.md`
**Iteration Ref**: `specs/001-ring-mcp-bridge/iterations/004`
**Requested Review Class**: `strongest-available`
**Effective Review Class**: `(pending hardening review)`
**Overall Verdict**: `ready`
ready = every concern row is addressed in this plan; the review has not run yet and is recorded at sign-off.
**Approval Ref**: `—`
**Reviewed By**: Reviewer (pending)
**Reviewed At**: 2026-12-02T22:32:21Z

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
| `security-surface` | `security` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | Recheck client identity, household ownership, action, switch, grant, session capability and lease at execution. Before dispatching Arm Home, verify current mode. Away to Home requires the owner's explicit approval of that transition for that household. Withhold automatic Arm Home when mode is unknown or stale. Bind every Disarm to a two-minute single-use request, the same freshly signed-in owner and a protected bridge PIN. Refuse shared targets, local Disarm and revoked access. | `true` | An authenticated read or media connection can explicitly request Arm. It must never gain light or Disarm access through that exception. Keep PIN input out of chat, MCP arguments, traces and audit. C01–C03, D01 and U01 cover these boundaries. | — |
| `error-handling-expectations` | `robustness` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | Distinguish rejection before dispatch, acceptance, and unknown after a lost reply or 60-second deadline. Append a late correlated reply separately. Record both Arm notice attempts even when delivery fails. Return the command result independently. | `true` | A later mode observation cannot prove which command caused it. A failed advance notice must not suppress an authorized Arm or cause another send. C01, C02 and A01 test each outcome. | — |
| `retry-idempotency-requirements` | `resilience` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | Atomically consume a bound approval and create its command ID in the core. At home, durably claim that ID before calling Ring. Refuse automatic replay across timeout, disconnect or restart. Persist lock expiry, failed attempts and camera-light timers. Cancel pending Disarm after restart. | `true` | Race two confirmations, restart between claim and reply, and retry the old request. Assert at most one adapter call. Verify five failures lock for 15 minutes across restart, then the first failure leaves four tries. C01 and C03 use a fake clock. | — |
| `test-integrity-targets` | `verification` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | Use an isolated simulated home, fake time, synthetic PINs, independent client identities and the published MCP and web entry points. Count actual adapter calls and inspect sanitized outputs for input leaks. Record the named scenarios below and the reviewed commit in quality-evidence.md. | `true` | SC-004 needs both valid paths and zero calls on refused requests. SC-009 needs attribution for every sampled action and confirmation. An MCP success or provider receipt alone cannot prove the final device state or owner receipt. | — |
| `operational-resilience-concerns` | `operability` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | Check lease loss, mixed-version capability negotiation, timer recovery, audit-chain integrity and write-once copy lag. Refuse new controls on legacy connectors while supported events, media and reads continue. Gate the connector upgrade on verified delivery with the previous version. | `true` | A01 and V02 cover lost session, mismatch and copy-lag alerts. V03 checks each real client's recovered IDs independently. Any live alarm or light trial needs Alon present with separate authorization for that one trial. | — |

## Lens Activation (Planning Baseline)

| Lens Ref | Activation | Planned Evidence Path |
| --- | --- | --- |
| `security-baseline@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/004/quality/lenses/security-baseline.md` |
| `robustness-baseline@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/004/quality/lenses/robustness-baseline.md` |
| `test-integrity@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/004/quality/lenses/test-integrity.md` |

## Notes

The concern rows describe the [approved plan](../plan.md) and [task checklist](../../../tasks.md). Independent planning review is pending. Record Claude's run, effective review class, actual time, scope and disposition after review. Runtime evidence belongs in [quality evidence](quality-evidence.md) as each task is executed.

| Planned verification | Required observations |
| --- | --- |
| C01/C02: interactive versus automatic | Preview, explicit auto-arm and individual confirmation; read/media identities, stale capabilities and ownership changes; zero sends on refusal, a single send on success; both notice failures recorded separately. For read and media callers, test a change to Away after prepare and count zero sends until the owner confirms the exact transition. Cover expired confirmation, stale mode and permitted automatic Arm from Disarmed. |
| C03/D01: protected Disarm | Wrong owner, stale sign-in, missing or wrong PIN, expiry, revoke race and restart send zero commands. Test page and Dot feasibility separately. Confirm success once with synthetic credentials. |
| U01/A01: admin and audit | Test owner-only reads, typed confirmation for risky changes, revoke-one/all, server-side filtering, retention, chain checks and duplicate-free write-once shipping after interruption. |
| V02/V03: field acceptance | Preserve the original timing, actual email/SMS, soak, clock and bill pass conditions. During the owner-scheduled restart count gaps and duplicates separately for ChatGPT and Claude. |
| V04/V05/RV: carried regressions | Assert the 64-stream bound and recovery, the inclusive 32 MiB media limit, and the three advisory reproductions. Review applicable production dependency advisories and cite the evidence. |
