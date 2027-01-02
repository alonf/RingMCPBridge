# Code Map: Iteration 006

**Schema**: v1
**Reviewed**: 2027-01-02
**Baseline Ref**: 408cbf1758016a15c371ccec6147bc47cb5eaac3
**Test-to-Code Ratio**: 16:19

The scaffold warned that 10 completed tasks stand against 68 changed files. Git confirms the 68 files since `408cbf1`, and all are committed. They include tests and documents. The task column comes from broad folder patterns and is only a hint.

---

## Files Touched

| Path | Lines Added | Lines Removed | Owning Task ID(s) | Owning Role |
| ---- | ----------- | ------------- | ----------------- | ----------- |
| .github/workflows/ci.yml | 2 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| .specrew/handoff-evidence.json | 21 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| .specrew/iteration-config.yml | 2 | 1 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| .specrew/verification-plan.json | 3 | 1 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| .squad/active-features.yml | 1 | 1 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| .squad/decisions.md | 56 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| .squad/events/lifecycle-events.jsonl | 5 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| .squad/identity/now.md | 5 | 5 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/package.json | 1 | 1 | D01 | Implementer |
| bridge/src/core/access/audit/archive.ts | 27 | 2 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/core/access/audit/index.ts | 1 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/core/access/audit/integrity.ts | 33 | 8 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/core/access/audit/restart.ts | 345 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/core/access/event-log/event-log.ts | 6 | 3 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/core/access/subscriptions/cursor-store.ts | 17 | 28 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/core/clients/delivery/delivery.test.ts | 309 | 7 | P01, RV | Spec Steward |
| bridge/src/core/clients/delivery/delivery.ts | 165 | 93 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/core/clients/delivery/index.ts | 2 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/core/managers/event/event-intake.ts | 2 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/core/managers/event/event-manager.ts | 13 | 5 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/core/managers/event/recovery-batches.test.ts | 51 | 0 | P01, RV | Spec Steward |
| bridge/src/host/all-in-one.ts | 6 | 1 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/host/core-assembly.ts | 9 | 1 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/host/core-service.ts | 17 | 11 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/host/leased-links.ts | 50 | 3 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/host/push-permission.ts | 88 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/utilities/logging/log-fields.ts | 2 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0031-audit-restart.ts | 39 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/core-migrations.ts | 2 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/src/utilities/query-layer/statements.test.ts | 22 | 1 | P01, RV | Spec Steward |
| bridge/src/utilities/query-layer/statements.ts | 31 | 6 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| bridge/test/core-access/audit-restart.test.ts | 414 | 0 | P01, RV | Spec Steward |
| bridge/test/core-access/cursor-store.test.ts | 65 | 2 | P01, RV | Spec Steward |
| bridge/test/host/event-path.test.ts | 8 | 3 | P01, RV | Spec Steward |
| bridge/test/host/leased-links.test.ts | 149 | 2 | P01, RV | Spec Steward |
| bridge/test/host/push-permission.test.ts | 285 | 0 | P01, RV | Spec Steward |
| bridge/test/infra/alert-query.test.ts | 169 | 44 | P01, RV | Spec Steward |
| bridge/test/infra/core-deployment.test.ts | 4 | 8 | P01, RV | Spec Steward |
| bridge/test/infra/effort-gate.test.ts | 75 | 0 | P01, RV | Spec Steward |
| bridge/test/mcp-endpoint/events.test.ts | 2 | 1 | P01, RV | Spec Steward |
| bridge/test/query-layer/migrations-contract.ts | 13 | 0 | P01, RV | Spec Steward |
| bridge/test/support/index.ts | 1 | 0 | P01, RV | Spec Steward |
| bridge/test/support/released-core.ts | 79 | 0 | P01, RV | Spec Steward |
| infra/README.md | 13 | 2 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| infra/main.bicep | 2 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| infra/modules/bridge-health.kql | 15 | 12 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| infra/modules/monitoring.bicep | 4 | 2 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| package-lock.json | 7 | 7 | D01 | Implementer |
| package.json | 1 | 1 | D01 | Implementer |
| scripts/effort-gate.mjs | 75 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/data-model.md | 31 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/gates/design-analysis-006.md | 32 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iteration-006-seed.md | 5 | 5 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iteration-007-seed.md | 69 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/006/design-analysis.md | 18 | 10 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/006/drift-log.md | 92 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/006/plan.md | 152 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/006/quality/deployment-report.md | 181 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/006/quality/hardening-gate.md | 101 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/006/quality/mechanical-findings.json | 11 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/006/quality/quality-evidence.md | 253 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/006/state.md | 33 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/006/tasks-progress.yml | 65 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/plan.md | 7 | 4 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/quickstart.md | 2 | 2 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/spec.md | 7 | 3 | P01, RV | Spec Steward |
| specs/001-ring-mcp-bridge/tasks-iteration-005.md | 83 | 0 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/tasks.md | 46 | 52 | D01, R01, A01, F01, F02, V01, V02, RW | Implementer |

## Public-API Delta

### Added

- isIntact (bridge/src/core/access/audit/integrity.ts)
- ROOT_HASH (bridge/src/core/access/audit/integrity.ts)
- restartEventChain (bridge/src/core/access/audit/restart.ts)
- edgeEntry (bridge/src/core/access/audit/restart.ts)
- range (bridge/src/core/access/audit/restart.ts)
- sectionsReport (bridge/src/core/access/audit/restart.ts)
- checkSections (bridge/src/core/access/audit/restart.ts)
- sectionOf (bridge/src/core/access/audit/restart.ts)
- SectionCheck (bridge/src/core/access/audit/restart.ts)
- hasOlderForm (bridge/src/core/access/audit/restart.ts)
- PushPermissions (bridge/src/host/push-permission.ts)
- statements (bridge/src/utilities/query-layer/migrations/0031-audit-restart.ts)
- AUDIT_RESTART (bridge/src/utilities/query-layer/migrations/0031-audit-restart.ts)
- versionColumns (bridge/src/utilities/query-layer/statements.ts)
- newerCondition (bridge/src/utilities/query-layer/statements.ts)
- stoppedBeforeCommit (bridge/test/core-access/audit-restart.test.ts)
- bridge (bridge/test/core-access/audit-restart.test.ts)
- gate (bridge/test/host/leased-links.test.ts)
- answer (bridge/test/host/push-permission.test.ts)
- connectedHome (bridge/test/host/push-permission.test.ts)
- reasonsFor (bridge/test/infra/alert-query.test.ts)
- plan (bridge/test/infra/effort-gate.test.ts)
- run (bridge/test/infra/effort-gate.test.ts)
- releasedRecord (bridge/test/support/released-core.ts)
- releasedPurge (bridge/test/support/released-core.ts)
- tasksWithoutEffort (scripts/effort-gate.mjs)
- main (scripts/effort-gate.mjs)

### Removed

- reasonFor (bridge/test/infra/alert-query.test.ts)

## Module Hotspots

- Threshold: 250 changed lines per file
- bridge/src/core/access/audit/restart.ts (345 changed lines)
- bridge/src/core/clients/delivery/delivery.test.ts (316 changed lines)
- bridge/src/core/clients/delivery/delivery.ts (258 changed lines)
- bridge/test/core-access/audit-restart.test.ts (414 changed lines)
- bridge/test/host/push-permission.test.ts (285 changed lines)
- specs/001-ring-mcp-bridge/iterations/006/quality/quality-evidence.md (253 changed lines)
