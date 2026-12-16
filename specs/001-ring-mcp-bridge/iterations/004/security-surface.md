# Security Surface: Iteration 004

**Schema**: v1
**Reviewed**: 2026-12-16

## Trust Boundaries Touched

- bridge/dev/admin-pages.ts
- bridge/dev/protected-input-check.ts
- bridge/src/connector/access/outbox-store/outbox-migrations.ts
- bridge/src/connector/access/outbox-store/outbox-store.ts
- bridge/src/connector/access/ring-adapter/alarm-devices.ts
- bridge/src/connector/access/ring-adapter/arm-panel.ts
- bridge/src/connector/access/ring-adapter/camera-light-write.ts
- bridge/src/connector/access/ring-adapter/ring-api-adapter.ts
- bridge/src/connector/access/ring-adapter/ring-client.live.ts
- bridge/src/connector/access/ring-adapter/ring-client.ts
- bridge/src/connector/access/ring-adapter/ring-login.live.ts
- bridge/src/connector/access/ring-adapter/ring-mapping.ts
- bridge/src/connector/clients/core-link/core-link.ts
- bridge/src/connector/clients/core-link/home-session.ts
- bridge/src/connector/clients/core-link/messages/arm-command.ts
- bridge/src/connector/clients/core-link/messages/index.ts
- bridge/src/connector/clients/home-scheduler/home-scheduler.ts
- bridge/src/connector/managers/execute/execute-arm.ts
- bridge/src/connector/managers/execute/execute-light.ts
- bridge/src/connector/managers/execute/index.ts
- bridge/src/contract/control-tools.ts
- bridge/src/contract/event.ts
- bridge/src/contract/index.ts
- bridge/src/contract/inquiry-tools.ts
- bridge/src/contract/json-schema.ts
- bridge/src/core/access/audit/activity.ts
- bridge/src/core/access/audit/archive.ts
- bridge/src/core/access/audit/audit.ts
- bridge/src/core/access/audit/blob-archive.live.ts
- bridge/src/core/access/audit/index.ts
- bridge/src/core/access/audit/integrity.ts
- bridge/src/core/access/audit/owner-media-change.ts
- bridge/src/core/access/event-log/event-log.ts
- bridge/src/core/access/event-log/index.ts
- bridge/src/core/access/grants/grants-store.ts
- bridge/src/core/access/media/media-tickets.ts
- bridge/src/core/access/secrets/core-secrets.ts
- bridge/src/core/access/settings/household-rules.ts
- bridge/src/core/access/settings/media-permissions.ts
- bridge/src/core/access/settings/settings-store.ts
- bridge/src/core/clients/connector-link/arm-calls.ts
- bridge/src/core/clients/connector-link/core-session.ts
- bridge/src/core/clients/connector-link/messages/home-messages.ts
- bridge/src/core/clients/delivery/delivery.ts
- bridge/src/core/clients/issuer/issuer.ts
- bridge/src/core/clients/issuer/listed-agents.ts
- bridge/src/core/clients/issuer/provider-configuration.ts
- bridge/src/core/clients/mcp-endpoint/control-tools.ts
- bridge/src/core/clients/mcp-endpoint/mcp-endpoint.ts
- bridge/src/core/clients/mcp-endpoint/read-tools.ts
- bridge/src/core/clients/web/admin-sign-ins.ts
- bridge/src/core/clients/web/connection-pages.ts
- bridge/src/core/clients/web/owner-sessions.ts
- bridge/src/core/clients/web/page-script.ts
- bridge/src/core/clients/web/pages.ts
- bridge/src/core/clients/web/styles.ts
- bridge/src/core/clients/web/web.ts
- bridge/src/core/engines/summary/summary-engine.ts
- bridge/src/core/managers/admin/admin-manager.ts
- bridge/src/core/managers/control/control.ts
- bridge/src/core/managers/control/disarm-policy.ts
- bridge/src/core/managers/control/index.ts
- bridge/src/core/managers/event/event-intake.ts
- bridge/src/core/managers/event/event-manager.ts
- bridge/src/core/managers/event/event-writer.ts
- bridge/src/core/managers/event/index.ts
- bridge/src/core/managers/inquiry/events-read.ts
- bridge/src/host/all-in-one.ts
- bridge/src/host/connector.ts
- bridge/src/host/core-assembly.ts
- bridge/src/host/core-service.ts
- bridge/src/host/core.ts
- bridge/src/host/home-assembly.ts
- bridge/src/host/leased-links.ts
- bridge/src/host/ring-home.live.ts
- bridge/src/types/oidc-provider.d.ts
- bridge/src/utilities/config/mode-settings.ts
- bridge/src/utilities/config/settings.ts
- bridge/src/utilities/logging/log-fields.ts
- bridge/src/utilities/query-layer/migrations/0019-owner-media-battery-cap.ts
- bridge/src/utilities/query-layer/migrations/0020-control-commands.ts
- bridge/src/utilities/query-layer/migrations/0021-arm-owner-decisions.ts
- bridge/src/utilities/query-layer/migrations/0022-control-receipts.ts
- bridge/src/utilities/query-layer/migrations/0023-arm-notices.ts
- bridge/src/utilities/query-layer/migrations/0024-owner-controls.ts
- bridge/src/utilities/query-layer/migrations/0025-audit-integrity.ts
- bridge/src/utilities/query-layer/migrations/core-migrations.ts
- infra/home/new-connector-vm.ps1
- vitest.config.ts

## Sensitive Data Touchpoints

Review the private owner session, PIN verifier, one-use confirmations, OAuth access, camera permissions, audit redaction and the SQL transport. The filename pattern scan matched no sensitive-data paths. The [quality evidence](quality/quality-evidence.md) describes the relevant checks.

## Security Specialist Findings

No specialist verdict was recorded. The independent reviewer verified the lockout rework within its stated scope.

## Vulnerability Highlights

The [production dependency check](dependency-report.md) found one high advisory in tedious 20.3.8 and no critical findings. RV remains open.
