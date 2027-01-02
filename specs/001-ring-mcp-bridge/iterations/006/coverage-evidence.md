# Coverage Evidence: Iteration 006

**Schema**: v1
**Reviewed**: 2027-01-02
**Overall Verdict**: accepted

The scaffold warned that 10 completed tasks stand against 68 changed files. Git confirms the 68 files since `408cbf1`, and all are committed. They include tests and documents. The task column comes from broad folder patterns and is only a hint.

---

## Test Strategy

Local tests with simulated Ring interfaces, then the CI on the release, then the field. The scaffold has no test commands of its own, so it ran none. The runs below are recorded in the [quality evidence](quality/quality-evidence.md).

## Tests Run

| Run | Code | Result | Who |
| --- | --- | --- | --- |
| Seven verification commands | `a7e9360` | All exit 0 in the review | Specrew's controller |
| Full matrix, with SQLite, SQL Server 2022 and Azurite | `b0ecbbf` | 164 files. 2623 passed, 25 skipped, 1 known defect failed as expected | Implementer |
| Browser checks of the owner pages | `b0ecbbf` | 156 passed | Implementer |
| Mixed versions of core and home | `b0ecbbf` | Passed, with the 2 intended differences | Implementer |
| Rehearsal of going back and upgrading again | `b0ecbbf` | No press arrived twice | Implementer |
| CI, Specrew CI and the preview of the deployment | `80fdfc2` | Passed | GitHub |
| Field, first day and outage test | `80fdfc2` | See the [field evidence](quality/quality-evidence.md#v02-field-evidence-1-and-2-january-2027) | Implementer and owner |

Between `b0ecbbf` and `80fdfc2` the code of the bridge did not change.

## Coverage Estimate

- Kind: local measured coverage
- Label: 95.8% of lines and 89.08% of branches at `b0ecbbf`. The gate is 90% and 85%
- Tool: Vitest
- Limits: the figures leave out live adapters and host wiring. SQL Server kept its data in memory

## Coverage-to-Requirements

| Requirement | Main tests |
| --- | --- |
| FR-035, FR-046 | `bridge/test/core-access/audit-restart.test.ts`, `bridge/test/host/leased-links.test.ts` |
| FR-043, SC-010 | `bridge/test/infra/alert-query.test.ts`, and the outage test in the field |
| FR-013 | `bridge/src/core/clients/delivery/delivery.test.ts`, `bridge/test/host/push-permission.test.ts`, `bridge/src/core/managers/event/recovery-batches.test.ts` |
| FR-011 | `bridge/test/core-access/cursor-store.test.ts` |
| FR-038 | The audit and licence gates of the CI |
| FR-042, FR-045, SC-011 | The rehearsal and the [deployment report](quality/deployment-report.md) |
| SC-001, SC-002 | The field evidence |
