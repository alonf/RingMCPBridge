# Coverage Evidence: Iteration 005

**Schema**: v1
**Reviewed**: 2026-12-31
**Overall Verdict**: needs-rework

The scaffold warned that 10 completed tasks stand against 168 changed files. Git confirms the 168 files from `4e7a93a` to `aaff365`, and all are committed. They include tests, documents and Specrew's own project files. The task column comes from broad folder patterns and is only a hint.

---

## Test Strategy

Local tests with simulated Ring interfaces. The scaffold has no test commands of its own, so it ran none. The runs below are recorded in the [quality evidence](quality/quality-evidence.md). No test called Ring or changed anything in Azure.

## Tests Run

| Run | Code | Result | Who |
| --- | --- | --- | --- |
| Seven verification commands | `aaff365` | All exit 0, in the review and again at the owner's stop. The records hold no test counts | Specrew's controller |
| Full matrix, with SQLite, SQL Server 2022 and Azurite | `1b22f00` | 161 files. 2491 passed, 17 skipped, 2 known defects failed as expected | Implementer |
| Browser checks of the owner pages | `1b22f00` | 156 passed | Implementer |
| Released home with the new core | `1b22f00` | 21 passed, 3 skipped | Implementer |
| New home with the released core | `1b22f00` | 47 passed, and the 2 intended differences | Implementer |
| Outbox over the released version and back | `1b22f00` | Passed | Implementer |
| Random comparison with `77cf043` | `1b22f00` | 820 homes in two sets: no press lost, no silenced press came back, 1 told twice (accepted) | Implementer |
| Recovery and photo scenarios, repeated | `aaff365` | 93 passed, 1 skipped | Implementer |
| D01 controls on the unfixed code | `34510cd` | 7 failed, as they must | Implementer |

Between `1b22f00` and `aaff365` only documents changed. The two comparisons and the mixed-version runs are not in the repository, because they need two versions.

## Coverage Estimate

- Kind: local measured coverage
- Label: 95.73% of lines and 88.94% of branches at `1b22f00`. The gate is 90% and 85%
- Tool: Vitest
- Limits: the figures leave out live adapters and host wiring. SQL Server kept its data in memory. No field result is included

## Coverage-to-Requirements

| Requirement | Main tests |
| --- | --- |
| FR-008, FR-011, FR-013, FR-036, FR-042, SC-002 | `bridge/test/scenarios/paired-doorbell-recovery.test.ts`, `recovery-completeness.test.ts`, `paired-callbacks.test.ts`, `all-in-one-recovery.test.ts`. `bridge/test/ring-boundary/history-recovery.test.ts`. The real outage test is open |
| FR-009, FR-046, FR-047 | `bridge/test/contract`, `bridge/test/link/link-contract.test.ts` |
| FR-010, FR-012, FR-014 | `bridge/src/core/managers/event/recovery-batches.test.ts` and the delivery and event path suites |
| FR-026 | `bridge/src/connector/access/ring-adapter/call-limits.test.ts` |
| FR-034, FR-045 | `bridge/src/connector/access/outbox-store/recording-journal.test.ts`, `outbox-store.test.ts`, `outbox-events.test.ts` |
| FR-016, FR-018, FR-020, FR-021 | `bridge/test/scenarios/still-images.test.ts`, and the photo size suites. No real photo was used |
| FR-035, FR-043, FR-044 | `bridge/test/infra/alert-query.test.ts`, `bridge/test/host/interactive-arm.test.ts`. Arrival of an alert email is open |
| SC-001, SC-003, SC-010 | [Field records](quality/quality-evidence.md#v02--field-evidence-reconciled-from-retained-records). SC-001 is open from the real trigger |
