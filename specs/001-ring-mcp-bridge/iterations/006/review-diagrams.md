# Review Diagrams: Iteration 006

**Schema**: v1
**Diagram Format**: mermaid

The scaffold warned that 10 completed tasks stand against 68 changed files. Git confirms the 68 files since `408cbf1`, and all are committed. They include tests and documents. The task column comes from broad folder patterns and is only a hint.

---

## Structure Diagram

```mermaid
flowchart LR
  bridge_src_core_access_audit_archive["bridge/src/core/access/audit/archive"]
  bridge_src_core_access_audit_index["bridge/src/core/access/audit/index"]
  bridge_src_core_access_audit_integrity["bridge/src/core/access/audit/integrity"]
  bridge_src_core_access_audit_restart["bridge/src/core/access/audit/restart"]
  bridge_src_core_access_event_log_event_log["bridge/src/core/access/event-log/event-log"]
  bridge_src_core_access_subscriptions_cursor_store["bridge/src/core/access/subscriptions/cursor-store"]
  bridge_src_core_clients_delivery_delivery["bridge/src/core/clients/delivery/delivery"]
  bridge_src_core_clients_delivery_index["bridge/src/core/clients/delivery/index"]
  bridge_src_core_managers_event_event_intake["bridge/src/core/managers/event/event-intake"]
  bridge_src_core_managers_event_event_manager["bridge/src/core/managers/event/event-manager"]
  bridge_src_host_all_in_one["bridge/src/host/all-in-one"]
  bridge_src_host_core_assembly["bridge/src/host/core-assembly"]
  bridge_src_host_core_service["bridge/src/host/core-service"]
  bridge_src_host_leased_links["bridge/src/host/leased-links"]
  bridge_src_host_push_permission["bridge/src/host/push-permission"]
  bridge_src_utilities_logging_log_fields["bridge/src/utilities/logging/log-fields"]
  bridge_src_utilities_query_layer_migrations_0031_audit_restart["bridge/src/utilities/query-layer/migrations/0031-audit-restart"]
  bridge_src_utilities_query_layer_migrations_core_migrations["bridge/src/utilities/query-layer/migrations/core-migrations"]
  bridge_src_utilities_query_layer_statements["bridge/src/utilities/query-layer/statements"]
  bridge_src_core_managers_event_event_manager --> bridge_src_core_access_audit_index
  bridge_src_host_all_in_one --> bridge_src_core_access_audit_index
  bridge_src_host_all_in_one --> bridge_src_host_core_assembly
  bridge_src_host_all_in_one --> bridge_src_host_leased_links
  bridge_src_host_core_assembly --> bridge_src_host_leased_links
  bridge_src_host_core_service --> bridge_src_core_clients_delivery_index
  bridge_src_host_core_service --> bridge_src_host_core_assembly
  bridge_src_host_core_service --> bridge_src_host_push_permission
  bridge_src_host_core_service --> bridge_src_core_access_audit_index
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0031_audit_restart
```

## Flow Diagram

```mermaid
flowchart TD
  bridge_src_core_access_audit_index["bridge/src/core/access/audit/index"]
  bridge_src_core_access_audit_restart["bridge/src/core/access/audit/restart"]
  bridge_src_core_clients_delivery_index["bridge/src/core/clients/delivery/index"]
  bridge_src_utilities_query_layer_migrations_0031_audit_restart["bridge/src/utilities/query-layer/migrations/0031-audit-restart"]
```

## Omissions

- none

## Local View Hints

- specs\001-ring-mcp-bridge\iterations\006\review-diagrams.md
