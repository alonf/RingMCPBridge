# Coverage Evidence: Iteration 004

**Schema**: v1
**Reviewed**: 2026-12-16
**Overall Verdict**: needs-rework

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

## Coverage Estimate

- Kind: qualitative
- Label: partial
- Tool: Vitest and observed client behavior

The independent run covered the final RW change. Historical coverage percentages and counts belong to the runs identified in the quality evidence. The SQL Server matrix remains open. The synthetic path does not prove successful field recovery.

## Coverage-to-Requirements

| Requirement | Test Files / Commands |
| --- | --- |
| FR-008, FR-009, FR-010, FR-011, FR-013, FR-042 and SC-002 | History normalization, event path, cursor and subscription suites above. Real restart failed for a known HIGH press. |
| FR-014, FR-018, FR-020, FR-026 | D02 and V04 quota, stream and exact-size transfer exercises. See the endpoint and link regressions in the [quality record](quality/quality-evidence.md). |
| FR-022–FR-025, FR-030, FR-036, FR-046, FR-047 | Execute, owner-decision, contract and simulated control tests. No physical control claim. |
| FR-027, FR-028, FR-041, FR-045 | Synthetic sign-in and Disarm policy, lockout and private-page tests. Dot protected-input feasibility remains inconclusive. |
| FR-031, FR-035, FR-039, FR-040, FR-043 | Owner pages, audit and archive interruption tests. Email receipt lacks field evidence. |
| SC-001, SC-003, SC-010, SC-011 | V02. Soak confirmed, SMS in time and partial November charges below the ceiling. Remaining measurements are open. |
