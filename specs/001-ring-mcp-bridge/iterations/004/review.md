# Review: Iteration 004

**Schema**: v1
**Reviewed**: 2026-12-16
**Overall Verdict**: needs-rework

This is a review proposal. Alon deferred V02 and V03 to the 005 backlog on 20 December 2026. Review approval, closeout and starting 005 remain unauthorized. The [decision packet](closeout-proposal.md) and [dashboard](dashboard.md) show 10 completed tasks, two deferrals and RV in progress. Test and field observations are in [quality evidence](quality/quality-evidence.md).

## Task Verdicts

| Task | Requirement | Verdict | Notes |
| ---- | ----------- | ------- | ----- |
| D01 | FR-027, FR-028 | pass | Feasibility recorded. Synthetic sign-in worked. Protected typed and spoken input in Dot remains inconclusive. Retain the private page. |
| D02 | FR-008, FR-014, FR-018, FR-026 | pass | Measured LOW dispatch work and receiver quotas. Documented uncertainty over media destinations and field costs. |
| C01 | FR-022, FR-023, FR-024, FR-025, FR-026, FR-036, FR-046, FR-047 | pass | Simulated control, replay prevention, late outcomes and timed light restart checks passed. Physical operation remains unverified. |
| C02 | FR-023, FR-024, FR-030, FR-035 | pass | Simulated notices, owner authorization and source-mode rechecks passed. No native client approval claim. |
| C03 | FR-027, FR-028, FR-041, FR-045 | pass | Private confirmation, PIN lockout and restart cancellation exercised with synthetic identities and SQLite. |
| U01 | FR-031, FR-036, FR-039, FR-040, FR-041 | pass | Owner restrictions, revocation, typed confirmation and paged activity exercised locally. |
| A01 | FR-035, FR-043 | pass | Local integrity and archive retry evidence recorded. Live email receipt remains in V02. |
| V02 | FR-009, FR-042, FR-043, SC-001, SC-003, SC-010, SC-011 | needs-work | Partial. Missing timing, actual email and final clock evidence. Deferred to the 005 backlog. |
| V03 | FR-011, FR-042, SC-002 | needs-work | Failed SC-002. Both clients resumed. The known HIGH doorbell is absent from recovered history. DRIFT-004-11 is deferred as first priority and remains unaccepted. |
| V04 | FR-010, FR-018, FR-020 | pass | Simulated capacity refusal, readmission and exact media size boundaries verified. |
| V05 | FR-010, FR-020, FR-035, FR-039 | pass | Reproduced three advisory failures. RW supplied the corrections. |
| RV | FR-024, FR-028, FR-035, FR-046 | blocked | The 18 December production audit passed after the driver update. Independent verification of the updated graph and evidence remains open. |
| RW | FR-024, FR-028, FR-035, FR-046 | pass | Verified delivery and audit repairs plus bounded lockout rework. The independent review predates the field failure. |

<!-- SPECREW-REVIEW-EVIDENCE: run-20261214-211829092-4420d1c4 -->

## Gap Ledger

- **fixed-now** — FR-010, FR-035 and FR-039. V05 reproduced label, cap audit and form-size failures. RW verified delivery after label failure, one audit entry and all 32 receiver selections. See the [regression record](quality/quality-evidence.md).
- **fixed-now** — FR-028 and FR-035. RW bounded undelivered lockout notices and added audit outcomes. Claude verified the repair at `fdee58c`.
- **deferred** — V02 (FR-009, FR-042, FR-043, SC-001, SC-003, SC-010, SC-011). Codex will reconcile timing, actual email receipt and clock evidence under the original criteria in the 005 backlog. [Maintainer decision](../../../../.squad/decisions.md#2026-12-20--iteration-004-field-deferrals).
- **deferred** — V03 (FR-008, FR-009, FR-011, FR-013, FR-042, SC-002). The controlled outage test failed. Recovered history lacked the known HIGH press at 2026-12-16 09:03:44 UTC. The 13:10:05 UTC callback remains uncorrelated. Root cause is unproven. Codex owns [DRIFT-004-11](drift-log.md) at `ec2555e` as first priority for 005 with the [required isolated fixture](../../iteration-005-seed.md#required-deterministic-regression). [Maintainer decision](../../../../.squad/decisions.md#2026-12-20--iteration-004-field-deferrals).

## Outstanding review

- **RV** — The [dependency report](dependency-report.md) records remediation of the production SQL advisory and a development Vite advisory. Review the [96 field dispositions](quality/field-triage.md) and [test evidence](coverage-evidence.md) against the final scope. The [drift log](drift-log.md) also tracks the unverified client mapping of retryable errors and inaccurate LOW descriptions. No exception is assumed.

## Notes

### Independent review and limits

Claude reviewed RW in run `run-20261214-211829092-4420d1c4` at commit `fdee58c7c2154fe2198a63a9f94c5f12371220df`, tree `87c2dbd08e22cce04e70f72954a7d7d71bd31515`. The stored result says complete, pass, zero findings and six examined paths. Its target digest is `b669adad6686d0dd3e3677eb0f9ba6cfdde3fa55`. The reviewed change was lockout notice retirement, retries and audit. Only specification records changed between that commit and `ec2555e`. This does not supply human acceptance, final review of later field evidence or a waiver for a new advisory.

### Delivery decision

Release remains on hold. Review, retro and closeout have separate gates. No 005 iteration or deployment is authorized. The [reviewer index](reviewer-index.md) links the supporting material.
