# Hardening Gate: Iteration 004

**Schema**: v1
**Gate ID**: `pre-implementation-hardening`
**Feature Ref**: `specs/001-ring-mcp-bridge/spec.md`
**Iteration Ref**: `specs/001-ring-mcp-bridge/iterations/004`
**Requested Review Class**: `strongest-available`
**Effective Review Class**: `not attested in the saved run`
**Overall Verdict**: `deferred-with-approval`
`ready` describes planning coverage of the concern rows. Claude completed the independent design review on the corrected records. Specrew recorded sign-off after checking the reviewed revision and saving the two follow-ups. On 26 Dec, the verdict became `deferred-with-approval` because the decision below deferred the operational-resilience concern to iteration 005.
**Approval Ref**: `defer-hardening-operational-resilience-concerns-6002fd90`
**Reviewed By**: Claude, round 6, completed pre-implementation review of `6ebd6c7`
**Reviewed At**: 2026-12-07T12:37:52Z
**Post-Implementation Verification**: `verified`
**Verified At**: 2026-12-26T19:48:40Z

The verification timestamp records the evidence check for the four addressed concerns only. The [simulated control and integration results](quality-evidence.md) cover authorization, command outcomes, replay prevention and test integrity. The [independent review](../review.md) passed at `fabd8b4`. Operational resilience remains deferred to iteration 005 under the approval above. V02 lacks field evidence and V03 failed SC-002 and remains unaccepted.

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
| `security-surface` | `security` | `addressed` | `runtime-evidence` | `recorded` | Recheck client identity, household ownership, action, switch, grant, session capability and lease at execution. Before dispatching Arm Home, verify current mode. Bind the household, source mode and requested mode in the signed plan. At confirm, require matching mode and an independently verifiable owner decision for Away to Home. Use the private owner page when the client cannot prove who answered. Verify fresh mode again at home immediately before dispatch. Withhold automatic Arm Home when mode is unknown or stale. Bind every Disarm to a two-minute single-use request, the same freshly signed-in owner and a protected bridge PIN. Store only a per-PIN salted, slow one-way verifier. Record the chosen algorithm and work factor during C03, and use its library verification routine with timing-safe comparison. Require session-bound anti-CSRF protection on confirmation and PIN-management submissions. Refuse shared targets, local Disarm and revoked access. | `true` | An authenticated read or media connection can explicitly request Arm. It must never gain light or Disarm access through that exception. Keep PIN input out of chat, MCP arguments, traces and audit. C01–C03, D01 and U01 cover these boundaries. | — |
| `error-handling-expectations` | `robustness` | `addressed` | `runtime-evidence` | `recorded` | Distinguish rejection before dispatch, acceptance, and unknown after a lost reply or 60-second deadline. Append a late correlated reply separately. Record both Arm notice attempts even when delivery fails. Return the command result independently. | `true` | A later mode observation cannot prove which command caused it. A failed advance notice must not suppress an authorized Arm or cause another send. C01, C02 and A01 test each outcome. | — |
| `retry-idempotency-requirements` | `resilience` | `addressed` | `runtime-evidence` | `recorded` | Atomically consume a bound approval and create its command ID in the core. At home, durably claim that ID before calling Ring. Refuse automatic replay across timeout, disconnect or restart. Persist lock expiry, failed attempts and camera-light timers. Cancel pending Disarm after restart. | `true` | Race two confirmations, restart between claim and reply, and retry the old request. Assert at most one adapter call. Verify five failures lock for 15 minutes across restart, then the first failure leaves four tries. C01 and C03 use a fake clock. | — |
| `test-integrity-targets` | `verification` | `addressed` | `runtime-evidence` | `recorded` | Use an isolated simulated home, fake time, synthetic PINs, independent client identities and the published MCP and web entry points. Count actual adapter calls and inspect sanitized outputs for input leaks. Record the named scenarios below and the reviewed commit in quality-evidence.md. | `true` | SC-004 needs both valid paths and zero calls on refused requests. SC-009 needs attribution for every sampled action and confirmation. An MCP success or provider receipt alone cannot prove the final device state or owner receipt. | — |
| `operational-resilience-concerns` | `operability` | `deferred-with-approval` | `planning-time-analysis` | `pending-post-implementation` | Check lease loss, mixed-version capability negotiation, timer recovery, audit-chain integrity and write-once copy lag. Refuse new controls on legacy connectors while supported events, media and reads continue. Gate the connector upgrade on verified delivery with the previous version. | `true` | A01 and V02 cover lost session, mismatch and copy-lag alerts. V03 checks each real client's recovered IDs independently. Any live alarm or light trial needs Alon present with separate authorization for that one trial. | defer-hardening-operational-resilience-concerns-6002fd90 |

## Lens Activation (Planning Baseline)

| Lens Ref | Activation | Planned Evidence Path |
| --- | --- | --- |
| `security-baseline@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/004/quality/lenses/security-baseline.md` |
| `robustness-baseline@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/004/quality/lenses/robustness-baseline.md` |
| `test-integrity@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/004/quality/lenses/test-integrity.md` |

## Notes

Round 5 (`run-20261206-231716375-3c6df337`) reviewed the plan and contracts at `b8a3a23`. Specrew recorded `partial` / `incomplete` because the examination list contained only records. The two authorization findings prompted the revised controls above. Round 6 reviewed those corrections. Runtime verification belongs to the implementation tasks.

Round 6 (`run-20261207-122957337-691a68d4`) examined seven planning and contract documents and the production MCP endpoint. Alon chose “stop the review here”. At 12:55:40 UTC on 7 December 2026, Specrew recorded `allow` for the exact current result and the human disposition of its findings (`disposition-7e9fb9e54abea567aa64`).

- **C02/U01** · `finding-bc78cc0278b5066e`. Reconcile the confirmation-page descriptions. Cover Away to Home and Disarm, side-effect-free GET, approval, expiry, changed mode and reuse.
- **C01/C02** · `finding-770cd5e00e9abb3e`. Verify control-only and media-only clients at the MCP transport and tool dispatch. Preserve the local default with controls off.

For implementation and the later code review, compare the design with the existing [MCP scope and tool dispatch](../../../../../bridge/src/core/clients/mcp-endpoint/mcp-endpoint.ts), [owner web handlers](../../../../../bridge/src/core/clients/web/web.ts) and [home link receiver](../../../../../bridge/src/connector/clients/core-link/core-link.ts). Record which production paths were actually examined and how they constrain C01–C03. Planned tests below use fakes. Record executed results separately in [quality evidence](quality-evidence.md).

| Planned verification | Required observations |
| --- | --- |
| C01/C02: interactive versus automatic | Preview, explicit auto-arm and individual confirmation; read/media identities, stale capabilities and ownership changes; zero sends on refusal, a single send on success; both notice failures recorded separately. For read, media and control callers, exercise automatic and interactive Arm Home. Agent-only confirmation, opening the page, wrong owner, and Disarmed-to-Home approval presented after a change to Away must result in zero adapter calls. Change mode separately before confirm and between confirm and connector dispatch. A fresh owner decision for the exact transition permits one send. Cover expired confirmation, stale mode and permitted automatic Arm from Disarmed. |
| C03/D01: protected Disarm | Wrong owner, stale sign-in, missing or wrong PIN, expiry, revoke race and restart send zero commands. Test page and Dot feasibility separately. Confirm success once with synthetic credentials. Inspect persisted synthetic verifiers for salt and work factor and verify rejection of forged confirmation and PIN-change POSTs without state changes. |
| U01/A01: admin and audit | Test owner-only reads, typed confirmation for risky changes, revoke-one/all, server-side filtering, retention, chain checks and duplicate-free write-once shipping after interruption. |
| V02/V03: field acceptance | Preserve the original timing, actual email/SMS, soak, clock and bill pass conditions. During the owner-scheduled restart count gaps and duplicates separately for ChatGPT and Claude. |
| V04/V05/RV: carried regressions | Assert the 64-stream bound and recovery, the inclusive 32 MiB media limit, and the three advisory reproductions. Review applicable production dependency advisories and cite the evidence. |
