# Code Map: Iteration 005

**Schema**: v1
**Reviewed**: 2026-12-31
**Baseline Ref**: 4e7a93a3ee466a0550290e57bf7eec3e11611140
**Test-to-Code Ratio**: 52:81

The scaffold warned that 10 completed tasks stand against 168 changed files. Git confirms the 168 files from `4e7a93a` to `aaff365`, and all are committed. They include tests, documents and Specrew's own project files. The task column comes from broad folder patterns and is only a hint.

---

## Files Touched

| Path | Lines Added | Lines Removed | Owning Task ID(s) | Owning Role |
| ---- | ----------- | ------------- | ----------------- | ----------- |
| .specify/extensions/specrew-speckit/.specrew-extension-runtime.json | 9 | 9 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .specify/extensions/specrew-speckit/refocus/iteration-closeout.md | 1 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .specify/extensions/specrew-speckit/scripts/scaffold-iteration-artifacts.ps1 | 1 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .specify/extensions/specrew-speckit/scripts/scaffold-retro-artifact.ps1 | 1 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .specify/extensions/specrew-speckit/scripts/scaffold-reviewer-artifacts.ps1 | 9 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .specify/extensions/specrew-speckit/scripts/shared-governance.ps1 | 115 | 14 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .specify/extensions/specrew-speckit/scripts/specrew-conformance-provider.ps1 | 51 | 13 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .specify/extensions/specrew-speckit/scripts/specrew-hook-dispatcher.ps1 | 9 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .specify/extensions/specrew-speckit/scripts/validate-governance.ps1 | 194 | 14 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .specrew/handoff-evidence.json | 21 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .specrew/iteration-config.yml | 2 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .specrew/reviewer-hosts.json | 1 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .specrew/role-assignments.yml | 3 | 3 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .specrew/verification-plan.json | 51 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .squad/active-features.yml | 1 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .squad/decisions.md | 268 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .squad/events/lifecycle-events.jsonl | 4 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| .squad/identity/now.md | 5 | 5 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/outbox-store/event-rows.ts | 130 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/outbox-store/index.ts | 20 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/outbox-store/outbox-events.test.ts | 85 | 8 | RV, RW | Reviewer |
| bridge/src/connector/access/outbox-store/outbox-migrations.ts | 80 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/outbox-store/outbox-store.test.ts | 23 | 0 | RV, RW | Reviewer |
| bridge/src/connector/access/outbox-store/outbox-store.ts | 370 | 68 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/outbox-store/pairings-in-force.ts | 98 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/outbox-store/recording-journal-orders-more.test.ts | 89 | 0 | RV, RW | Reviewer |
| bridge/src/connector/access/outbox-store/recording-journal-orders.test.ts | 37 | 0 | RV, RW | Reviewer |
| bridge/src/connector/access/outbox-store/recording-journal.test.ts | 983 | 0 | RV, RW | Reviewer |
| bridge/src/connector/access/outbox-store/recording-journal.ts | 849 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/ring-adapter/call-limits.test.ts | 101 | 1 | RV, RW | Reviewer |
| bridge/src/connector/access/ring-adapter/call-limits.ts | 184 | 89 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/ring-adapter/history-progress.ts | 73 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/ring-adapter/index.ts | 6 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/ring-adapter/ring-api-adapter.test.ts | 285 | 2 | RV, RW | Reviewer |
| bridge/src/connector/access/ring-adapter/ring-api-adapter.ts | 84 | 39 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/ring-adapter/ring-client.ts | 2 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/ring-adapter/ring-mapping.ts | 2 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/ring-adapter/ring-port.ts | 33 | 2 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/ring-partner/app.ts | 122 | 28 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/ring-partner/callback-discards.test.ts | 181 | 0 | RV, RW | Reviewer |
| bridge/src/connector/access/ring-partner/client.ts | 63 | 14 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/ring-partner/event-media.ts | 40 | 27 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/ring-partner/index.ts | 6 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/ring-partner/links.test.ts | 166 | 0 | RV, RW | Reviewer |
| bridge/src/connector/access/ring-partner/links.ts | 155 | 16 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/ring-partner/paired-history.test.ts | 55 | 0 | RV, RW | Reviewer |
| bridge/src/connector/access/ring-partner/paired-history.ts | 139 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/ring-partner/recording-history.test.ts | 259 | 0 | RV, RW | Reviewer |
| bridge/src/connector/access/ring-partner/recording-history.ts | 240 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/ring-partner/snapshot.ts | 37 | 16 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/access/ring-partner/still-size.test.ts | 65 | 0 | RV, RW | Reviewer |
| bridge/src/connector/access/ring-partner/still-size.ts | 56 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/clients/core-link/core-link.test.ts | 35 | 3 | RV, RW | Reviewer |
| bridge/src/connector/clients/core-link/home-session.ts | 9 | 6 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/clients/core-link/messages/index.ts | 1 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/clients/core-link/messages/media-request.ts | 5 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/engines/normalize/index.ts | 5 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/engines/normalize/normalize.ts | 13 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/engines/recording-match/index.ts | 16 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/engines/recording-match/recording-match.test.ts | 145 | 0 | RV, RW | Reviewer |
| bridge/src/connector/engines/recording-match/recording-match.ts | 194 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/managers/ingest/community-reread.ts | 67 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/managers/ingest/event-body.ts | 29 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/managers/ingest/home-view.ts | 9 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/managers/ingest/ingest.test.ts | 575 | 19 | RV, RW | Reviewer |
| bridge/src/connector/managers/ingest/ingest.ts | 418 | 131 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/managers/ingest/paired-event.test.ts | 22 | 0 | RV, RW | Reviewer |
| bridge/src/connector/managers/ingest/paired-event.ts | 84 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/managers/ingest/recovery.test.ts | 988 | 0 | RV, RW | Reviewer |
| bridge/src/connector/managers/ingest/recovery.ts | 676 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/connector/managers/ingest/rule-history.test.ts | 43 | 0 | RV, RW | Reviewer |
| bridge/src/connector/managers/ingest/rule-history.ts | 36 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/contract/event.ts | 37 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/contract/inquiry-tools.ts | 13 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/access/event-log/event-log.ts | 287 | 38 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/access/event-log/index.ts | 2 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/access/media/event-media.ts | 2 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/access/media/index.ts | 1 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/access/media/jpeg-size.test.ts | 55 | 0 | RV, RW | Reviewer |
| bridge/src/core/access/media/jpeg-size.ts | 45 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/access/settings/settings-store.ts | 40 | 14 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/clients/connector-link/core-session.ts | 5 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/clients/connector-link/media-transfer.test.ts | 40 | 0 | RV, RW | Reviewer |
| bridge/src/core/clients/connector-link/media-transfer.ts | 27 | 2 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/clients/delivery/delivery.test.ts | 169 | 1 | RV, RW | Reviewer |
| bridge/src/core/clients/delivery/delivery.ts | 116 | 30 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/clients/web/connection-pages.ts | 39 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/clients/web/media-settings.ts | 1 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/clients/web/web.ts | 11 | 6 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/engines/classify/classify-engine.ts | 3 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/engines/classify/priority-policy.json | 4 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/managers/event/event-intake.ts | 4 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/managers/event/event-manager.ts | 103 | 34 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/managers/event/event-path.test.ts | 142 | 0 | RV, RW | Reviewer |
| bridge/src/core/managers/event/event-writer.ts | 53 | 3 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/managers/event/recovery-batches.test.ts | 391 | 0 | RV, RW | Reviewer |
| bridge/src/core/managers/event/recovery-facts.ts | 26 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/managers/inquiry/events-read.test.ts | 80 | 0 | RV, RW | Reviewer |
| bridge/src/core/managers/inquiry/events-read.ts | 15 | 13 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/managers/inquiry/inquiry-manager.ts | 13 | 2 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/core/managers/media/media-handoff.ts | 83 | 12 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/host/connector.ts | 6 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/host/core-service.ts | 12 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/host/home-assembly.ts | 10 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/host/partner-webhook.ts | 56 | 7 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/host/ring-home.live.ts | 8 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/utilities/config/event-rules.ts | 21 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/utilities/config/index.ts | 1 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0028-recovery-batches.ts | 27 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0029-external-services.ts | 12 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0030-push-ownership.ts | 15 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/core-migrations.ts | 6 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| bridge/test/contract/event-shape.test.ts | 32 | 0 | RV, RW | Reviewer |
| bridge/test/core-access/event-log-and-audit.test.ts | 135 | 3 | RV, RW | Reviewer |
| bridge/test/core-access/settings-store.test.ts | 31 | 0 | RV, RW | Reviewer |
| bridge/test/host/admin-page.test.ts | 32 | 0 | RV, RW | Reviewer |
| bridge/test/host/event-path.test.ts | 22 | 2 | RV, RW | Reviewer |
| bridge/test/host/interactive-arm.test.ts | 43 | 0 | RV, RW | Reviewer |
| bridge/test/host/paired-camera.test.ts | 2 | 6 | RV, RW | Reviewer |
| bridge/test/host/partner-gate.test.ts | 82 | 0 | RV, RW | Reviewer |
| bridge/test/infra/alert-query.test.ts | 186 | 0 | RV, RW | Reviewer |
| bridge/test/link/link-contract.test.ts | 5 | 3 | RV, RW | Reviewer |
| bridge/test/query-layer/migrations-contract.ts | 191 | 7 | RV, RW | Reviewer |
| bridge/test/ring-boundary/history-recovery.test.ts | 355 | 0 | RV, RW | Reviewer |
| bridge/test/ring-pilot.test.ts | 43 | 1 | RV, RW | Reviewer |
| bridge/test/scenarios/all-in-one-recovery.test.ts | 114 | 0 | RV, RW | Reviewer |
| bridge/test/scenarios/event-handoff-scenario.ts | 2 | 2 | RV, RW | Reviewer |
| bridge/test/scenarios/index.ts | 3 | 0 | RV, RW | Reviewer |
| bridge/test/scenarios/official-motion.ts | 34 | 0 | RV, RW | Reviewer |
| bridge/test/scenarios/paired-bridge.ts | 512 | 0 | RV, RW | Reviewer |
| bridge/test/scenarios/paired-callbacks.test.ts | 151 | 0 | RV, RW | Reviewer |
| bridge/test/scenarios/paired-doorbell-recovery.test.ts | 244 | 0 | RV, RW | Reviewer |
| bridge/test/scenarios/recovery-completeness.test.ts | 448 | 0 | RV, RW | Reviewer |
| bridge/test/scenarios/simulated-ring-cloud.ts | 305 | 0 | RV, RW | Reviewer |
| bridge/test/scenarios/still-images.test.ts | 576 | 0 | RV, RW | Reviewer |
| bridge/test/support/drive-clock.ts | 8 | 2 | RV, RW | Reviewer |
| bridge/test/support/index.ts | 1 | 0 | RV, RW | Reviewer |
| bridge/test/support/recording-orders.ts | 379 | 0 | RV, RW | Reviewer |
| bridge/test/support/synthetic-photo.ts | 13 | 0 | RV, RW | Reviewer |
| infra/README.md | 9 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| schemas/event.schema.json | 28 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| schemas/tool-replies.schema.json | 57 | 2 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| scripts/internal/continuous-co-review/.specrew-runtime.json | 7 | 7 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| scripts/internal/continuous-co-review/continuous-co-review-navigator.ps1 | 4 | 2 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| scripts/internal/continuous-co-review/review-authority-core.ps1 | 3 | 2 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| scripts/internal/continuous-co-review/review-campaign-orchestrator.ps1 | 275 | 8 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| scripts/internal/continuous-co-review/review-signoff-evidence-gate.ps1 | 84 | 8 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| scripts/internal/continuous-co-review/signoff-gate-wiring.ps1 | 90 | 3 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/contracts/connector-link.md | 149 | 42 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/contracts/events.schema.json | 33 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/contracts/mcp-tools.md | 17 | 5 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/data-model.md | 9 | 4 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/gates/design-analysis-005.md | 32 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/implementation-rules.yml | 3 | 3 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iteration-005-seed.md | 3 | 3 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/005/design-analysis.md | 2 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/005/drift-log.md | 172 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/005/plan.md | 169 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/005/quality/hardening-gate.md | 203 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/005/quality/mechanical-findings.json | 1836 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/005/quality/quality-evidence.md | 808 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/005/state.md | 37 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/plan.md | 2 | 2 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/product-review-2026-12-27.md | 1 | 1 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/research.md | 19 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/spec.md | 4 | 3 | RV, RW | Reviewer |
| specs/001-ring-mcp-bridge/tasks-iteration-004.md | 86 | 0 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |
| specs/001-ring-mcp-bridge/tasks.md | 53 | 56 | D01, R01, R02, V03, I01, H01, V02, RW | Implementer |

## Public-API Delta

### Added

- Get-SpecrewItemDeferralLineForm (.specify/extensions/specrew-speckit/scripts/shared-governance.ps1)
- Get-SpecrewStaleStepRecordIteration (.specify/extensions/specrew-speckit/scripts/shared-governance.ps1)
- Get-SpecrewWorkshopFeatureCandidates (.specify/extensions/specrew-speckit/scripts/specrew-conformance-provider.ps1)
- Get-ClosedIterationUnbackedClaimFacts (.specify/extensions/specrew-speckit/scripts/validate-governance.ps1)
- statement (bridge/src/connector/access/outbox-store/event-rows.ts)
- isWaiting (bridge/src/connector/access/outbox-store/event-rows.ts)
- currentBatch (bridge/src/connector/access/outbox-store/event-rows.ts)
- openBatch (bridge/src/connector/access/outbox-store/event-rows.ts)
- insertEvent (bridge/src/connector/access/outbox-store/event-rows.ts)
- insertReport (bridge/src/connector/access/outbox-store/event-rows.ts)
- withRecovery (bridge/src/connector/access/outbox-store/event-rows.ts)
- RECOVERY_WINDOW (bridge/src/connector/access/outbox-store/outbox-store.ts)
- noteSeen (bridge/src/connector/access/outbox-store/outbox-store.ts)
- seenKey (bridge/src/connector/access/outbox-store/outbox-store.ts)
- rereadIn (bridge/src/connector/access/outbox-store/outbox-store.ts)
- notePairings (bridge/src/connector/access/outbox-store/pairings-in-force.ts)
- sinceAfter (bridge/src/connector/access/outbox-store/pairings-in-force.ts)
- notedIn (bridge/src/connector/access/outbox-store/pairings-in-force.ts)
- keyOf (bridge/src/connector/access/outbox-store/pairings-in-force.ts)
- statement (bridge/src/connector/access/outbox-store/pairings-in-force.ts)
- draft (bridge/src/connector/access/outbox-store/recording-journal.test.ts)
- callback (bridge/src/connector/access/outbox-store/recording-journal.test.ts)
- scan (bridge/src/connector/access/outbox-store/recording-journal.test.ts)
- breakTable (bridge/src/connector/access/outbox-store/recording-journal.test.ts)
- RecordingJournal (bridge/src/connector/access/outbox-store/recording-journal.ts)
- callbackOutcome (bridge/src/connector/access/outbox-store/recording-journal.ts)
- routeParts (bridge/src/connector/access/outbox-store/recording-journal.ts)
- keyOf (bridge/src/connector/access/outbox-store/recording-journal.ts)
- historyKey (bridge/src/connector/access/outbox-store/recording-journal.ts)
- isOpen (bridge/src/connector/access/outbox-store/recording-journal.ts)
- widest (bridge/src/connector/access/outbox-store/recording-journal.ts)
- widerOf (bridge/src/connector/access/outbox-store/recording-journal.ts)
- isCallback (bridge/src/connector/access/outbox-store/recording-journal.ts)
- callbackIn (bridge/src/connector/access/outbox-store/recording-journal.ts)
- recordingIn (bridge/src/connector/access/outbox-store/recording-journal.ts)
- stateOf (bridge/src/connector/access/outbox-store/recording-journal.ts)
- observed (bridge/src/connector/access/outbox-store/recording-journal.ts)
- observationIn (bridge/src/connector/access/outbox-store/recording-journal.ts)
- isOutcome (bridge/src/connector/access/outbox-store/recording-journal.ts)
- numberIn (bridge/src/connector/access/outbox-store/recording-journal.ts)
- textIn (bridge/src/connector/access/outbox-store/recording-journal.ts)
- present (bridge/src/connector/access/outbox-store/recording-journal.ts)
- unreadable (bridge/src/connector/access/outbox-store/recording-journal.ts)
- statement (bridge/src/connector/access/outbox-store/recording-journal.ts)
- twoGates (bridge/src/connector/access/ring-adapter/call-limits.test.ts)
- OFFICIAL_CALL_LIMITS (bridge/src/connector/access/ring-adapter/call-limits.ts)
- RingCallTurns (bridge/src/connector/access/ring-adapter/call-limits.ts)
- HistoryProgress (bridge/src/connector/access/ring-adapter/history-progress.ts)
- secondCamera (bridge/src/connector/access/ring-adapter/ring-api-adapter.test.ts)
- linkedTicket (bridge/src/connector/access/ring-partner/app.ts)
- link (bridge/src/connector/access/ring-partner/callback-discards.test.ts)
- open (bridge/src/connector/access/ring-partner/callback-discards.test.ts)
- save (bridge/src/connector/access/ring-partner/links.test.ts)
- historyEventId (bridge/src/connector/access/ring-partner/links.ts)
- saved (bridge/src/connector/access/ring-partner/paired-history.test.ts)
- pairedHistory (bridge/src/connector/access/ring-partner/paired-history.ts)
- recordingOf (bridge/src/connector/access/ring-partner/paired-history.ts)
- row (bridge/src/connector/access/ring-partner/recording-history.test.ts)
- read (bridge/src/connector/access/ring-partner/recording-history.test.ts)
- longHistory (bridge/src/connector/access/ring-partner/recording-history.test.ts)
- RecordingHistoryError (bridge/src/connector/access/ring-partner/recording-history.ts)
- historyRow (bridge/src/connector/access/ring-partner/recording-history.ts)
- onlyLens (bridge/src/connector/access/ring-partner/recording-history.ts)
- readRecordings (bridge/src/connector/access/ring-partner/recording-history.ts)
- nextPage (bridge/src/connector/access/ring-partner/recording-history.ts)
- isNewestFirst (bridge/src/connector/access/ring-partner/recording-history.ts)
- isPast (bridge/src/connector/access/ring-partner/recording-history.ts)
- isReversed (bridge/src/connector/access/ring-partner/recording-history.ts)
- recordingIn (bridge/src/connector/access/ring-partner/recording-history.ts)
- HTTP_BAD_REQUEST (bridge/src/connector/access/ring-partner/snapshot.ts)
- describedVideo (bridge/src/connector/access/ring-partner/snapshot.ts)
- within (bridge/src/connector/access/ring-partner/still-size.ts)
- stillSizes (bridge/src/connector/access/ring-partner/still-size.ts)
- SERVICE_STILL_CAPABLE (bridge/src/connector/clients/core-link/messages/media-request.ts)
- ringEventKey (bridge/src/connector/engines/normalize/normalize.ts)
- recording (bridge/src/connector/engines/recording-match/recording-match.test.ts)
- covers (bridge/src/connector/engines/recording-match/recording-match.ts)
- paired (bridge/src/connector/engines/recording-match/recording-match.ts)
- recordingsFor (bridge/src/connector/engines/recording-match/recording-match.ts)
- judgeRecording (bridge/src/connector/engines/recording-match/recording-match.ts)
- isPressMissing (bridge/src/connector/engines/recording-match/recording-match.ts)
- connectedTo (bridge/src/connector/engines/recording-match/recording-match.ts)
- withoutCallback (bridge/src/connector/engines/recording-match/recording-match.ts)
- canBeExplained (bridge/src/connector/engines/recording-match/recording-match.ts)
- COMMUNITY_OVERLAP_MS (bridge/src/connector/managers/ingest/community-reread.ts)
- planReread (bridge/src/connector/managers/ingest/community-reread.ts)
- cameraSettings (bridge/src/connector/managers/ingest/community-reread.ts)
- eventBody (bridge/src/connector/managers/ingest/event-body.ts)
- pairedSince (bridge/src/connector/managers/ingest/ingest.test.ts)
- pairedCamera (bridge/src/connector/managers/ingest/paired-event.ts)
- pairedEvent (bridge/src/connector/managers/ingest/paired-event.ts)
- summaryOf (bridge/src/connector/managers/ingest/paired-event.ts)
- open (bridge/src/connector/managers/ingest/recovery.test.ts)
- recording (bridge/src/connector/managers/ingest/recovery.test.ts)
- listed (bridge/src/connector/managers/ingest/recovery.test.ts)
- missing (bridge/src/connector/managers/ingest/recovery.test.ts)
- HISTORY_WINDOW_MS (bridge/src/connector/managers/ingest/recovery.ts)
- HISTORY_OVERLAP_MS (bridge/src/connector/managers/ingest/recovery.ts)
- CALLBACK_LIVE_FOR_MS (bridge/src/connector/managers/ingest/recovery.ts)
- PUSH_EXPECTED_FOR_MS (bridge/src/connector/managers/ingest/recovery.ts)
- LinkChangedError (bridge/src/connector/managers/ingest/recovery.ts)
- CameraUnknownError (bridge/src/connector/managers/ingest/recovery.ts)
- incompleteHistoryReport (bridge/src/connector/managers/ingest/recovery.ts)
- Recovery (bridge/src/connector/managers/ingest/recovery.ts)
- RuleHistory (bridge/src/connector/managers/ingest/rule-history.ts)
- recordingInterval (bridge/src/contract/event.ts)
- recordingExactlyWhenEstimated (bridge/src/contract/event.ts)
- estimatedRecordingOf (bridge/src/core/access/event-log/event-log.ts)
- shortenedSummary (bridge/src/core/access/event-log/event-log.ts)
- estimateIn (bridge/src/core/access/event-log/event-log.ts)
- startsFrame (bridge/src/core/access/media/jpeg-size.ts)
- jpegSize (bridge/src/core/access/media/jpeg-size.ts)
- accessAction (bridge/src/core/access/settings/settings-store.ts)
- mediaFields (bridge/src/core/clients/connector-link/media-transfer.ts)
- photoSize (bridge/src/core/clients/web/connection-pages.ts)
- recoveryFactsOf (bridge/src/core/managers/event/recovery-facts.ts)
- camerasWithOtherRules (bridge/src/utilities/config/event-rules.ts)
- statements (bridge/src/utilities/query-layer/migrations/0028-recovery-batches.ts)
- RECOVERY_BATCHES (bridge/src/utilities/query-layer/migrations/0028-recovery-batches.ts)
- EXTERNAL_SERVICES (bridge/src/utilities/query-layer/migrations/0029-external-services.ts)
- PUSH_OWNERSHIP (bridge/src/utilities/query-layer/migrations/0030-push-ownership.ts)
- setup (bridge/test/host/partner-gate.test.ts)
- operand (bridge/test/infra/alert-query.test.ts)
- holds (bridge/test/infra/alert-query.test.ts)
- reasonFor (bridge/test/infra/alert-query.test.ts)
- quiet (bridge/test/ring-boundary/history-recovery.test.ts)
- row (bridge/test/ring-boundary/history-recovery.test.ts)
- openHome (bridge/test/ring-boundary/history-recovery.test.ts)
- replaceSecondPage (bridge/test/ring-boundary/history-recovery.test.ts)
- officialMotion (bridge/test/scenarios/official-motion.ts)
- HOME_ID (bridge/test/scenarios/paired-bridge.ts)
- CONTACT_ID (bridge/test/scenarios/paired-bridge.ts)
- PAIRED (bridge/test/scenarios/paired-bridge.ts)
- UNPAIRED (bridge/test/scenarios/paired-bridge.ts)
- smallHome (bridge/test/scenarios/paired-bridge.ts)
- openLinks (bridge/test/scenarios/paired-bridge.ts)
- unlinkAccount (bridge/test/scenarios/paired-bridge.ts)
- linkAccount (bridge/test/scenarios/paired-bridge.ts)
- pairing (bridge/test/scenarios/paired-bridge.ts)
- startPairedBridge (bridge/test/scenarios/paired-bridge.ts)
- theCore (bridge/test/scenarios/paired-bridge.ts)
- expectRecoveredOnce (bridge/test/scenarios/paired-doorbell-recovery.test.ts)
- expectOnce (bridge/test/scenarios/paired-doorbell-recovery.test.ts)
- expectExactSummaries (bridge/test/scenarios/recovery-completeness.test.ts)
- SimulatedRingCloud (bridge/test/scenarios/simulated-ring-cloud.ts)
- scene (bridge/test/scenarios/still-images.test.ts)
- draw (bridge/test/scenarios/still-images.test.ts)
- measure (bridge/test/scenarios/still-images.test.ts)
- answerRing (bridge/test/scenarios/still-images.test.ts)
- Ledger (bridge/test/support/recording-orders.ts)
- fits (bridge/test/support/recording-orders.ts)
- assignments (bridge/test/support/recording-orders.ts)
- without (bridge/test/support/recording-orders.ts)
- most (bridge/test/support/recording-orders.ts)
- orders (bridge/test/support/recording-orders.ts)
- subsets (bridge/test/support/recording-orders.ts)
- stepsOf (bridge/test/support/recording-orders.ts)
- press (bridge/test/support/recording-orders.ts)
- everyOrder (bridge/test/support/recording-orders.ts)
- seeded (bridge/test/support/recording-orders.ts)
- randomCase (bridge/test/support/recording-orders.ts)
- useOutboxFolder (bridge/test/support/recording-orders.ts)
- reopened (bridge/test/support/recording-orders.ts)
- take (bridge/test/support/recording-orders.ts)
- problemsOf (bridge/test/support/recording-orders.ts)
- photoOfSize (bridge/test/support/synthetic-photo.ts)
- Get-ReviewCampaignStepRecordOtherIteration (scripts/internal/continuous-co-review/review-campaign-orchestrator.ps1)
- Test-ReviewCampaignAbsentConversationBudgetSource (scripts/internal/continuous-co-review/review-campaign-orchestrator.ps1)
- Get-ReviewCampaignStoredTypedLines (scripts/internal/continuous-co-review/review-campaign-orchestrator.ps1)
- Test-ReviewCampaignFindingDispositionIsTyped (scripts/internal/continuous-co-review/review-campaign-orchestrator.ps1)
- Get-ReviewCampaignTypedClosureLine (scripts/internal/continuous-co-review/review-campaign-orchestrator.ps1)
- Get-ReviewCampaignStopAnswerWaitingLines (scripts/internal/continuous-co-review/review-campaign-orchestrator.ps1)
- Test-ReviewCampaignAskStopAnsweredByLines (scripts/internal/continuous-co-review/review-campaign-orchestrator.ps1)
- Test-ReviewCampaignResultHasGatingFindingOpen (scripts/internal/continuous-co-review/review-signoff-evidence-gate.ps1)
- Invoke-ContinuousCoReviewSignoffTypedLines (scripts/internal/continuous-co-review/signoff-gate-wiring.ps1)

### Removed

- turnOrAbort (bridge/src/connector/access/ring-adapter/call-limits.ts)
- eventBody (bridge/src/connector/managers/ingest/ingest.ts)
- fittedSummary (bridge/src/core/access/event-log/event-log.ts)

## Module Hotspots

- Threshold: 250 changed lines per file
- .squad/decisions.md (268 changed lines)
- bridge/src/connector/access/outbox-store/outbox-store.ts (438 changed lines)
- bridge/src/connector/access/outbox-store/recording-journal.test.ts (983 changed lines)
- bridge/src/connector/access/outbox-store/recording-journal.ts (849 changed lines)
- bridge/src/connector/access/ring-adapter/call-limits.ts (273 changed lines)
- bridge/src/connector/access/ring-adapter/ring-api-adapter.test.ts (287 changed lines)
- bridge/src/connector/access/ring-partner/recording-history.test.ts (259 changed lines)
- bridge/src/connector/managers/ingest/ingest.test.ts (594 changed lines)
- bridge/src/connector/managers/ingest/ingest.ts (549 changed lines)
- bridge/src/connector/managers/ingest/recovery.test.ts (988 changed lines)
- bridge/src/connector/managers/ingest/recovery.ts (676 changed lines)
- bridge/src/core/access/event-log/event-log.ts (325 changed lines)
- bridge/src/core/managers/event/recovery-batches.test.ts (391 changed lines)
- bridge/test/ring-boundary/history-recovery.test.ts (355 changed lines)
- bridge/test/scenarios/paired-bridge.ts (512 changed lines)
- bridge/test/scenarios/recovery-completeness.test.ts (448 changed lines)
- bridge/test/scenarios/simulated-ring-cloud.ts (305 changed lines)
- bridge/test/scenarios/still-images.test.ts (576 changed lines)
- bridge/test/support/recording-orders.ts (379 changed lines)
- scripts/internal/continuous-co-review/review-campaign-orchestrator.ps1 (283 changed lines)
- specs/001-ring-mcp-bridge/iterations/005/quality/mechanical-findings.json (1836 changed lines)
- specs/001-ring-mcp-bridge/iterations/005/quality/quality-evidence.md (808 changed lines)
