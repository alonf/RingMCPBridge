# Coverage Evidence: Iteration 004

**Schema**: v1
**Reviewed**: 2026-12-22
**Overall Verdict**: accepted

## Final verification on 22 December

The [latest matrix](quality/quality-evidence.md#rw--partial-day-archive-recovery) passed 2,065 tests across 139 files with 17 skips. Coverage reached 95.15% of lines and 87.88% of branches. The six Specrew commands passed in run-20261222-005148166-dcee79cf. These results support the retained scope. V02 is incomplete and V03 failed. The earlier measurements below are historical.

## Test Strategy

Use the [field observations and regression record](quality/quality-evidence.md) for behavior and the [review](review.md) for task decisions. The reviewer scaffold had no configured test commands. The separate focused rerun below used the local product tree from `ec2555e`. No production actions ran.

## Tests Run

| Command | Result | Pass Count | Fail Count | Duration | Exit Code | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Reviewer scaffold | not_executed | — | — | — | — | No configured commands |
| Local Vitest selection below | command succeeded | — | — | 10.69 s | 0 | Output included skips. No formal recorded count claimed. |

```powershell
& .\node_modules\.bin\vitest.cmd run bridge/src/connector/managers/execute/execute-arm.test.ts bridge/src/connector/managers/execute/execute-light.test.ts bridge/src/core/clients/connector-link/messages/home-messages.test.ts bridge/src/utilities/link-transport/socket-link.test.ts bridge/test/core-access/cursor-store.test.ts bridge/test/core-access/subscriptions-store.test.ts bridge/src/connector/engines/normalize/history-events.test.ts bridge/test/host/event-path.test.ts --maxWorkers=3 --reporter=dot
```

## Local SQL and coverage verification · 18 December 2026

The tested manifests match `3c24c68`. A disposable SQL Server 2022 Developer CU14
instance and Azurite 3.37.0 listened on loopback only. SQLite ran alongside SQL Server.
The first attempt failed three OpenSSL availability guards. OpenSSL 3.5.9 was then
added to the test process path. Both runs shut down their temporary services.

| Local command | Observed outcome |
| --- | --- |
| `vitest run --coverage --maxWorkers=4` with CI settings | Exit 0 in 299.06 s. All 138 files passed. Vitest reported 2,037 passed, zero failed and 22 skipped. |
| `npm run schemas:check` with the published schemas from `77cf043` | Exit 0. All 87 tests passed, including the five baseline checks. This overlaps the main suite. |
| `depcruise bridge shim --config .dependency-cruiser.cjs` | Exit 0. No violations across 528 modules and 2,583 dependencies. |

The local JSON report contains 194 passing test names that include SQL Server.
These are included in the total. No actual SQL Server test was skipped. Twelve
negative guards run only when SQL settings are absent. Three more run only when
OpenSSL is absent. Five base-schema checks ran separately. The other two skips
were the private recorded-media fixture and a file-permissions check excluded
on Windows. No private fixture was supplied.

The coverage gate passed. Lines reached 95.09% (9,102/9,571) against 90% required.
Branches reached 87.77% (6,067/6,912) against 85% required. These are local Vitest
observations, independent of any Specrew review run. The coverage configuration
excludes live adapters and host wiring. This run cannot establish recovery of the
missing HIGH doorbell or the outstanding V02 field measurements.

## Coverage Estimate

- Kind: local measured coverage and qualitative field observations
- Label: partial
- Tool: Vitest and observed client behavior

The independent run covered the final RW change. Historical coverage percentages and counts belong to the runs identified in the quality evidence. The local SQL Server matrix passed on 18 December. The synthetic path does not prove successful field recovery.

## Coverage-to-Requirements

| Requirement | Test Files / Commands |
| --- | --- |
| FR-008, FR-009, FR-010, FR-011, FR-013, FR-042 and SC-002 | History normalization, event path, cursor and subscription suites above. Real restart failed for a known HIGH press. |
| FR-014, FR-018, FR-020, FR-026 | D02 and V04 quota, stream and exact-size transfer exercises. See the endpoint and link regressions in the [quality record](quality/quality-evidence.md). |
| FR-022–FR-025, FR-030, FR-036, FR-046, FR-047 | Execute, owner-decision, contract and simulated control tests. No physical control claim. |
| FR-027, FR-028, FR-041, FR-045 | Synthetic sign-in and Disarm policy, lockout and private-page tests. Dot protected-input feasibility remains inconclusive. |
| FR-031, FR-035, FR-039, FR-040, FR-043 | Owner pages, audit and archive interruption tests. Email receipt lacks field evidence. |
| SC-001, SC-003, SC-010, SC-011 | V02. Soak confirmed, SMS in time and partial November charges below the ceiling. Remaining measurements are open. |
