# Code Map: Iteration 004

**Schema**: v1
**Reviewed**: 2026-12-16
**Baseline Ref**: 77cf043430f17fac8583cd66f00683b0767cd8da
**Test-to-Code Ratio**: 43:89

The scaffold flagged a mismatch between task and file counts. Git confirms 181 changed files from `77cf043` to `ec2555e`. At that snapshot ten of 13 tasks were complete. The [final review](review.md) records RV completion and two field deferrals. Files include implementation, tests and governance records. Task associations derived from broad file globs are indicative only.

## Files Touched

| Path | Lines Added | Lines Removed | Owning Task ID(s) | Owning Role |
| ---- | ----------- | ------------- | ----------------- | ----------- |
| .specrew/handoff-evidence.json | 28 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| .specrew/reviewer-hosts.json | 1 | 1 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| .specrew/verification-plan.json | 207 | 1 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| .squad/decisions.md | 50 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| .squad/events/lifecycle-events.jsonl | 4 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| .squad/identity/now.md | 5 | 5 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/dev/admin-pages.ts | 35 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/dev/protected-input-check.ts | 54 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/package.json | 1 | 1 | V03, RV | Implementer |
| bridge/src/connector/access/outbox-store/outbox-migrations.ts | 19 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/access/outbox-store/outbox-store.ts | 151 | 2 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/access/ring-adapter/alarm-devices.ts | 4 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/access/ring-adapter/arm-panel.test.ts | 28 | 0 | RV, RW | Reviewer |
| bridge/src/connector/access/ring-adapter/arm-panel.ts | 36 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/access/ring-adapter/camera-light-write.test.ts | 59 | 0 | RV, RW | Reviewer |
| bridge/src/connector/access/ring-adapter/camera-light-write.ts | 61 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/access/ring-adapter/ring-api-adapter.test.ts | 88 | 1 | RV, RW | Reviewer |
| bridge/src/connector/access/ring-adapter/ring-api-adapter.ts | 125 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/access/ring-adapter/ring-client.live.ts | 6 | 2 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/access/ring-adapter/ring-client.ts | 21 | 1 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/access/ring-adapter/ring-login.live.test.ts | 57 | 1 | RV, RW | Reviewer |
| bridge/src/connector/access/ring-adapter/ring-login.live.ts | 32 | 7 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/access/ring-adapter/ring-mapping.test.ts | 3 | 1 | RV, RW | Reviewer |
| bridge/src/connector/access/ring-adapter/ring-mapping.ts | 5 | 1 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/clients/core-link/core-link.ts | 3 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/clients/core-link/home-session.ts | 45 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/clients/core-link/messages/arm-command.ts | 45 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/clients/core-link/messages/index.ts | 9 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/clients/home-scheduler/home-scheduler.ts | 4 | 1 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/managers/execute/execute-arm.test.ts | 51 | 0 | RV, RW | Reviewer |
| bridge/src/connector/managers/execute/execute-arm.ts | 78 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/managers/execute/execute-light.test.ts | 177 | 0 | RV, RW | Reviewer |
| bridge/src/connector/managers/execute/execute-light.ts | 192 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/connector/managers/execute/index.ts | 3 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/contract/control-tools.ts | 91 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/contract/event.ts | 10 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/contract/index.ts | 1 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/contract/inquiry-tools.ts | 3 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/contract/json-schema.ts | 3 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/access/audit/activity.ts | 106 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/access/audit/archive.ts | 187 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/access/audit/audit.ts | 29 | 48 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/access/audit/blob-archive.live.ts | 70 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/access/audit/index.ts | 9 | 2 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/access/audit/integrity.ts | 259 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/access/audit/owner-media-change.ts | 20 | 2 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/access/event-log/event-log.ts | 16 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/access/event-log/index.ts | 1 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/access/grants/grants-store.ts | 70 | 22 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/access/media/media-tickets.ts | 36 | 18 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/access/secrets/core-secrets.ts | 6 | 2 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/access/settings/household-rules.ts | 13 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/access/settings/media-permissions.ts | 5 | 2 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/access/settings/settings-store.ts | 124 | 15 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/connector-link/arm-calls.ts | 38 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/connector-link/core-session.ts | 67 | 1 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/connector-link/messages/home-messages.ts | 1 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/delivery/delivery.test.ts | 57 | 1 | RV, RW | Reviewer |
| bridge/src/core/clients/delivery/delivery.ts | 99 | 9 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/issuer/issuer.ts | 38 | 17 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/issuer/listed-agents.ts | 1 | 1 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/issuer/provider-configuration.ts | 1 | 1 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/mcp-endpoint/control-tools.ts | 209 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/mcp-endpoint/mcp-endpoint.ts | 40 | 6 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/mcp-endpoint/read-tools.ts | 1 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/web/admin-sign-ins.ts | 1 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/web/connection-pages.ts | 231 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/web/owner-sessions.ts | 9 | 1 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/web/page-script.ts | 14 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/web/pages.ts | 179 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/web/styles.ts | 16 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/clients/web/web.ts | 318 | 7 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/engines/summary/summary-engine.ts | 8 | 1 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/managers/admin/admin-manager.ts | 16 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/managers/control/control.ts | 948 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/managers/control/disarm-policy.ts | 418 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/managers/control/index.ts | 3 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/managers/event/event-intake.ts | 11 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/managers/event/event-manager.test.ts | 82 | 0 | RV, RW | Reviewer |
| bridge/src/core/managers/event/event-manager.ts | 165 | 1 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/managers/event/event-path.test.ts | 77 | 20 | RV, RW | Reviewer |
| bridge/src/core/managers/event/event-writer.ts | 7 | 1 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/managers/event/index.ts | 1 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/core/managers/inquiry/events-read.ts | 7 | 1 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/host/all-in-one.ts | 14 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/host/connector.ts | 4 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/host/core-assembly.ts | 6 | 2 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/host/core-service.ts | 105 | 1 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/host/core.ts | 2 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/host/home-assembly.ts | 46 | 1 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/host/leased-links.ts | 5 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/host/ring-home.live.ts | 14 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/types/oidc-provider.d.ts | 1 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/utilities/config/mode-settings.ts | 9 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/utilities/config/settings.test.ts | 25 | 0 | RV, RW | Reviewer |
| bridge/src/utilities/config/settings.ts | 3 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/utilities/logging/log-fields.ts | 2 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0019-owner-media-battery-cap.ts | 10 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0020-control-commands.ts | 17 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0021-arm-owner-decisions.ts | 19 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0022-control-receipts.ts | 23 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0023-arm-notices.ts | 25 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0024-owner-controls.ts | 11 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0025-audit-integrity.ts | 27 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/core-migrations.ts | 14 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| bridge/test/contract/control-contract.test.ts | 66 | 0 | RV, RW | Reviewer |
| bridge/test/contract/narrowing.test.ts | 27 | 0 | RV, RW | Reviewer |
| bridge/test/contract/narrowing.ts | 22 | 0 | RV, RW | Reviewer |
| bridge/test/contract/public-contract.test.ts | 29 | 0 | RV, RW | Reviewer |
| bridge/test/core-access/activity.test.ts | 62 | 0 | RV, RW | Reviewer |
| bridge/test/core-access/arm-owner-decision.test.ts | 404 | 0 | RV, RW | Reviewer |
| bridge/test/core-access/audit-append.test.ts | 42 | 0 | RV, RW | Reviewer |
| bridge/test/core-access/audit-integrity.test.ts | 165 | 0 | RV, RW | Reviewer |
| bridge/test/core-access/disarm.test.ts | 436 | 0 | RV, RW | Reviewer |
| bridge/test/core-access/grants-store.test.ts | 24 | 0 | RV, RW | Reviewer |
| bridge/test/core-access/media-handoff.test.ts | 42 | 0 | RV, RW | Reviewer |
| bridge/test/core-access/settings-store.test.ts | 42 | 0 | RV, RW | Reviewer |
| bridge/test/host/admin-page.test.ts | 177 | 1 | RV, RW | Reviewer |
| bridge/test/host/event-path.test.ts | 147 | 1 | RV, RW | Reviewer |
| bridge/test/host/interactive-arm.test.ts | 978 | 0 | RV, RW | Reviewer |
| bridge/test/host/link-agent.ts | 1 | 1 | RV, RW | Reviewer |
| bridge/test/host/link-test-home.ts | 12 | 0 | RV, RW | Reviewer |
| bridge/test/host/media-shutdown.test.ts | 21 | 6 | RV, RW | Reviewer |
| bridge/test/host/playback-allowance.test.ts | 92 | 0 | RV, RW | Reviewer |
| bridge/test/host/ring-home-controls.test.ts | 83 | 0 | RV, RW | Reviewer |
| bridge/test/infra/core-deployment.test.ts | 1 | 0 | RV, RW | Reviewer |
| bridge/test/link/direct-media-size.test.ts | 11 | 7 | RV, RW | Reviewer |
| bridge/test/link/link-contract.test.ts | 5 | 1 | RV, RW | Reviewer |
| bridge/test/mcp-endpoint/events.test.ts | 37 | 0 | RV, RW | Reviewer |
| bridge/test/pages/admin-page.spec.ts | 37 | 0 | RV, RW | Reviewer |
| bridge/test/query-layer/migrations-contract.ts | 47 | 0 | RV, RW | Reviewer |
| bridge/test/ring-boundary/push-decrypt.test.ts | 3 | 4 | RV, RW | Reviewer |
| bridge/test/ring-pilot.test.ts | 22 | 17 | RV, RW | Reviewer |
| bridge/test/scenarios/event-handoff-scenario.ts | 18 | 6 | RV, RW | Reviewer |
| bridge/test/support/owner-browser.ts | 3 | 1 | RV, RW | Reviewer |
| bridge/test/support/recording-intake.ts | 5 | 0 | RV, RW | Reviewer |
| infra/README.md | 50 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| infra/home/new-connector-vm.ps1 | 3 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| infra/modules/bridge-health.kql | 2 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| infra/modules/storage.bicep | 46 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| package-lock.json | 30 | 582 | V03, RV | Implementer |
| package.json | 2 | 10 | V03, RV | Implementer |
| schemas/event.schema.json | 38 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| schemas/tool-inputs.schema.json | 55 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| schemas/tool-replies.schema.json | 745 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| scripts/audit-exceptions.json | 0 | 8 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| scripts/license-exceptions.json | 2 | 10 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| scripts/license-gate.mjs | 0 | 62 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| scripts/npm-tree-exceptions.json | 0 | 11 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/contracts/connector-link.md | 5 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/contracts/events.schema.json | 10 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/contracts/iteration-004-controls.schema.json | 10 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/contracts/mcp-tools.md | 26 | 11 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/contracts/web-endpoints.md | 4 | 3 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/data-model.md | 11 | 2 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/design-decisions.json | 29 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/gates/design-analysis-004.md | 32 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/implementation-rules.yml | 11 | 11 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iteration-005-seed.md | 13 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/004/design-analysis.md | 245 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/004/drift-log.md | 175 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/004/lens-applicability.json | 50 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/004/plan.md | 99 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/004/quality/hardening-gate.md | 64 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/004/quality/mechanical-findings.json | 11 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/004/quality/quality-evidence.md | 364 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/004/state.md | 53 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/004/tasks-progress.yml | 83 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/004/workshop/component-design.md | 40 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/004/workshop/data-storage.md | 15 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/004/workshop/devops-operations.md | 16 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/004/workshop/integration-api.md | 13 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/004/workshop/observability-resilience.md | 11 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/004/workshop/security-compliance.md | 9 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/004/workshop/ui-ux.md | 30 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/plan.md | 1 | 1 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/quickstart.md | 4 | 4 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/spec.md | 59 | 18 | RV, RW | Reviewer |
| specs/001-ring-mcp-bridge/tasks-iteration-003.md | 93 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| specs/001-ring-mcp-bridge/tasks.md | 62 | 69 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |
| vitest.config.ts | 2 | 0 | D01, D02, C01, C02, C03, U01, A01, V02, V03, V04, V05, RW | Implementer |

## Public-API Delta

### Added

- containsSample (bridge/dev/protected-input-check.ts)
- armPanel (bridge/src/connector/access/ring-adapter/arm-panel.ts)
- cameraLightWriter (bridge/src/connector/access/ring-adapter/camera-light-write.ts)
- hasRefreshToken (bridge/src/connector/access/ring-adapter/ring-login.live.ts)
- RESULT_ACK_CAPABILITY (bridge/src/connector/clients/core-link/messages/arm-command.ts)
- armCommand (bridge/src/connector/clients/core-link/messages/arm-command.ts)
- lightCommand (bridge/src/connector/clients/core-link/messages/arm-command.ts)
- controlCommand (bridge/src/connector/clients/core-link/messages/arm-command.ts)
- armResult (bridge/src/connector/clients/core-link/messages/arm-command.ts)
- executeArm (bridge/src/connector/managers/execute/execute-arm.ts)
- CameraLights (bridge/src/connector/managers/execute/execute-light.ts)
- prepareActionTool (bridge/src/contract/control-tools.ts)
- confirmActionTool (bridge/src/contract/control-tools.ts)
- readActivity (bridge/src/core/access/audit/activity.ts)
- checkPosition (bridge/src/core/access/audit/archive.ts)
- AuditMonitor (bridge/src/core/access/audit/archive.ts)
- blobArchive (bridge/src/core/access/audit/blob-archive.live.ts)
- appendArchive (bridge/src/core/access/audit/blob-archive.live.ts)
- retentionDays (bridge/src/core/access/audit/integrity.ts)
- encodedEntry (bridge/src/core/access/audit/integrity.ts)
- checkEntry (bridge/src/core/access/audit/integrity.ts)
- digest (bridge/src/core/access/audit/integrity.ts)
- hash (bridge/src/core/access/audit/integrity.ts)
- identifier (bridge/src/core/access/audit/integrity.ts)
- IntegrityFailure (bridge/src/core/access/audit/integrity.ts)
- recordAudit (bridge/src/core/access/audit/integrity.ts)
- auditPage (bridge/src/core/access/audit/integrity.ts)
- verifyChain (bridge/src/core/access/audit/integrity.ts)
- armNoticeOf (bridge/src/core/access/event-log/event-log.ts)
- ArmCalls (bridge/src/core/clients/connector-link/arm-calls.ts)
- registerControl (bridge/src/core/clients/mcp-endpoint/control-tools.ts)
- clientFields (bridge/src/core/clients/web/connection-pages.ts)
- revoke (bridge/src/core/clients/web/connection-pages.ts)
- connectionCards (bridge/src/core/clients/web/connection-pages.ts)
- historyPage (bridge/src/core/clients/web/connection-pages.ts)
- disarmSettings (bridge/src/core/clients/web/pages.ts)
- armConfirmationPage (bridge/src/core/clients/web/pages.ts)
- signPlan (bridge/src/core/managers/control/control.ts)
- ControlRefusal (bridge/src/core/managers/control/control.ts)
- identity (bridge/src/core/managers/control/control.ts)
- Control (bridge/src/core/managers/control/control.ts)
- derive (bridge/src/core/managers/control/disarm-policy.ts)
- DisarmPolicy (bridge/src/core/managers/control/disarm-policy.ts)
- OWNER_MEDIA_BATTERY_CAP (bridge/src/utilities/query-layer/migrations/0019-owner-media-battery-cap.ts)
- table (bridge/src/utilities/query-layer/migrations/0020-control-commands.ts)
- CONTROL_COMMANDS (bridge/src/utilities/query-layer/migrations/0020-control-commands.ts)
- statements (bridge/src/utilities/query-layer/migrations/0021-arm-owner-decisions.ts)
- ARM_OWNER_DECISIONS (bridge/src/utilities/query-layer/migrations/0021-arm-owner-decisions.ts)
- columns (bridge/src/utilities/query-layer/migrations/0022-control-receipts.ts)
- CONTROL_RECEIPTS (bridge/src/utilities/query-layer/migrations/0022-control-receipts.ts)
- columns (bridge/src/utilities/query-layer/migrations/0023-arm-notices.ts)
- ARM_NOTICES (bridge/src/utilities/query-layer/migrations/0023-arm-notices.ts)
- OWNER_CONTROLS (bridge/src/utilities/query-layer/migrations/0024-owner-controls.ts)
- columns (bridge/src/utilities/query-layer/migrations/0025-audit-integrity.ts)
- AUDIT_INTEGRITY (bridge/src/utilities/query-layer/migrations/0025-audit-integrity.ts)

### Removed

- invalidEdgesOnly (scripts/license-gate.mjs)
- componentsFromLock (scripts/license-gate.mjs)

## Module Hotspots

- Threshold: 250 changed lines per file
- bridge/src/core/access/audit/integrity.ts (259 changed lines)
- bridge/src/core/clients/web/web.ts (325 changed lines)
- bridge/src/core/managers/control/control.ts (948 changed lines)
- bridge/src/core/managers/control/disarm-policy.ts (418 changed lines)
- bridge/test/core-access/arm-owner-decision.test.ts (404 changed lines)
- bridge/test/core-access/disarm.test.ts (436 changed lines)
- bridge/test/host/interactive-arm.test.ts (978 changed lines)
- package-lock.json (612 changed lines)
- schemas/tool-replies.schema.json (745 changed lines)
- specs/001-ring-mcp-bridge/iterations/004/quality/quality-evidence.md (364 changed lines)
