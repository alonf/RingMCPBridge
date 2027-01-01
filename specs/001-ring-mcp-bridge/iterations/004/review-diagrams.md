# Review Diagrams: Iteration 004

**Schema**: v1
**Diagram Format**: mermaid

The scaffold flagged a mismatch between task and file counts. Git confirms 181 changed files from `77cf043` to `ec2555e`. At that snapshot ten of 13 tasks were complete. The [final review](review.md) records RV completion and two field deferrals. Files include implementation, tests and governance records. Task associations derived from broad file globs are indicative only.

## Structure Diagram

```mermaid
flowchart LR
  bridge_dev_admin_pages["bridge/dev/admin-pages"]
  bridge_dev_protected_input_check["bridge/dev/protected-input-check"]
  bridge_src_connector_access_outbox_store_outbox_migrations["bridge/src/connector/access/outbox-store/outbox-migrations"]
  bridge_src_connector_access_outbox_store_outbox_store["bridge/src/connector/access/outbox-store/outbox-store"]
  bridge_src_connector_access_ring_adapter_alarm_devices["bridge/src/connector/access/ring-adapter/alarm-devices"]
  bridge_src_connector_access_ring_adapter_arm_panel["bridge/src/connector/access/ring-adapter/arm-panel"]
  bridge_src_connector_access_ring_adapter_camera_light_write["bridge/src/connector/access/ring-adapter/camera-light-write"]
  bridge_src_connector_access_ring_adapter_ring_api_adapter["bridge/src/connector/access/ring-adapter/ring-api-adapter"]
  bridge_src_connector_access_ring_adapter_ring_client_live["bridge/src/connector/access/ring-adapter/ring-client.live"]
  bridge_src_connector_access_ring_adapter_ring_client["bridge/src/connector/access/ring-adapter/ring-client"]
  bridge_src_connector_access_ring_adapter_ring_login_live["bridge/src/connector/access/ring-adapter/ring-login.live"]
  bridge_src_connector_access_ring_adapter_ring_mapping["bridge/src/connector/access/ring-adapter/ring-mapping"]
  bridge_src_connector_clients_core_link_core_link["bridge/src/connector/clients/core-link/core-link"]
  bridge_src_connector_clients_core_link_home_session["bridge/src/connector/clients/core-link/home-session"]
  bridge_src_connector_clients_core_link_messages_arm_command["bridge/src/connector/clients/core-link/messages/arm-command"]
  bridge_src_connector_clients_core_link_messages_index["bridge/src/connector/clients/core-link/messages/index"]
  bridge_src_connector_clients_home_scheduler_home_scheduler["bridge/src/connector/clients/home-scheduler/home-scheduler"]
  bridge_src_connector_managers_execute_execute_arm["bridge/src/connector/managers/execute/execute-arm"]
  bridge_src_connector_managers_execute_execute_light["bridge/src/connector/managers/execute/execute-light"]
  bridge_src_connector_managers_execute_index["bridge/src/connector/managers/execute/index"]
  bridge_src_contract_control_tools["bridge/src/contract/control-tools"]
  bridge_src_contract_event["bridge/src/contract/event"]
  bridge_src_contract_index["bridge/src/contract/index"]
  bridge_src_contract_inquiry_tools["bridge/src/contract/inquiry-tools"]
  bridge_src_contract_json_schema["bridge/src/contract/json-schema"]
  bridge_src_core_access_audit_activity["bridge/src/core/access/audit/activity"]
  bridge_src_core_access_audit_archive["bridge/src/core/access/audit/archive"]
  bridge_src_core_access_audit_audit["bridge/src/core/access/audit/audit"]
  bridge_src_core_access_audit_blob_archive_live["bridge/src/core/access/audit/blob-archive.live"]
  bridge_src_core_access_audit_index["bridge/src/core/access/audit/index"]
  bridge_src_core_access_audit_integrity["bridge/src/core/access/audit/integrity"]
  bridge_src_core_access_audit_owner_media_change["bridge/src/core/access/audit/owner-media-change"]
  bridge_src_core_access_event_log_event_log["bridge/src/core/access/event-log/event-log"]
  bridge_src_core_access_event_log_index["bridge/src/core/access/event-log/index"]
  bridge_src_core_access_grants_grants_store["bridge/src/core/access/grants/grants-store"]
  bridge_src_core_access_media_media_tickets["bridge/src/core/access/media/media-tickets"]
  bridge_src_core_access_secrets_core_secrets["bridge/src/core/access/secrets/core-secrets"]
  bridge_src_core_access_settings_household_rules["bridge/src/core/access/settings/household-rules"]
  bridge_src_core_access_settings_media_permissions["bridge/src/core/access/settings/media-permissions"]
  bridge_src_core_access_settings_settings_store["bridge/src/core/access/settings/settings-store"]
  bridge_src_core_clients_connector_link_arm_calls["bridge/src/core/clients/connector-link/arm-calls"]
  bridge_src_core_clients_connector_link_core_session["bridge/src/core/clients/connector-link/core-session"]
  bridge_src_core_clients_connector_link_messages_home_messages["bridge/src/core/clients/connector-link/messages/home-messages"]
  bridge_src_core_clients_delivery_delivery["bridge/src/core/clients/delivery/delivery"]
  bridge_src_core_clients_issuer_issuer["bridge/src/core/clients/issuer/issuer"]
  bridge_src_core_clients_issuer_listed_agents["bridge/src/core/clients/issuer/listed-agents"]
  bridge_src_core_clients_issuer_provider_configuration["bridge/src/core/clients/issuer/provider-configuration"]
  bridge_src_core_clients_mcp_endpoint_control_tools["bridge/src/core/clients/mcp-endpoint/control-tools"]
  bridge_src_core_clients_mcp_endpoint_mcp_endpoint["bridge/src/core/clients/mcp-endpoint/mcp-endpoint"]
  bridge_src_core_clients_mcp_endpoint_read_tools["bridge/src/core/clients/mcp-endpoint/read-tools"]
  bridge_src_core_clients_web_admin_sign_ins["bridge/src/core/clients/web/admin-sign-ins"]
  bridge_src_core_clients_web_connection_pages["bridge/src/core/clients/web/connection-pages"]
  bridge_src_core_clients_web_owner_sessions["bridge/src/core/clients/web/owner-sessions"]
  bridge_src_core_clients_web_page_script["bridge/src/core/clients/web/page-script"]
  bridge_src_core_clients_web_pages["bridge/src/core/clients/web/pages"]
  bridge_src_core_clients_web_styles["bridge/src/core/clients/web/styles"]
  bridge_src_core_clients_web_web["bridge/src/core/clients/web/web"]
  bridge_src_core_engines_summary_summary_engine["bridge/src/core/engines/summary/summary-engine"]
  bridge_src_core_managers_admin_admin_manager["bridge/src/core/managers/admin/admin-manager"]
  bridge_src_core_managers_control_control["bridge/src/core/managers/control/control"]
  bridge_src_core_managers_control_disarm_policy["bridge/src/core/managers/control/disarm-policy"]
  bridge_src_core_managers_control_index["bridge/src/core/managers/control/index"]
  bridge_src_core_managers_event_event_intake["bridge/src/core/managers/event/event-intake"]
  bridge_src_core_managers_event_event_manager["bridge/src/core/managers/event/event-manager"]
  bridge_src_core_managers_event_event_writer["bridge/src/core/managers/event/event-writer"]
  bridge_src_core_managers_event_index["bridge/src/core/managers/event/index"]
  bridge_src_core_managers_inquiry_events_read["bridge/src/core/managers/inquiry/events-read"]
  bridge_src_host_all_in_one["bridge/src/host/all-in-one"]
  bridge_src_host_connector["bridge/src/host/connector"]
  bridge_src_host_core_assembly["bridge/src/host/core-assembly"]
  bridge_src_host_core_service["bridge/src/host/core-service"]
  bridge_src_host_core["bridge/src/host/core"]
  bridge_src_host_home_assembly["bridge/src/host/home-assembly"]
  bridge_src_host_leased_links["bridge/src/host/leased-links"]
  bridge_src_host_ring_home_live["bridge/src/host/ring-home.live"]
  bridge_src_types_oidc_provider_d["bridge/src/types/oidc-provider.d"]
  bridge_src_utilities_config_mode_settings["bridge/src/utilities/config/mode-settings"]
  bridge_src_utilities_config_settings["bridge/src/utilities/config/settings"]
  bridge_src_utilities_logging_log_fields["bridge/src/utilities/logging/log-fields"]
  bridge_src_utilities_query_layer_migrations_0019_owner_media_battery_cap["bridge/src/utilities/query-layer/migrations/0019-owner-media-battery-cap"]
  bridge_src_utilities_query_layer_migrations_0020_control_commands["bridge/src/utilities/query-layer/migrations/0020-control-commands"]
  bridge_src_utilities_query_layer_migrations_0021_arm_owner_decisions["bridge/src/utilities/query-layer/migrations/0021-arm-owner-decisions"]
  bridge_src_utilities_query_layer_migrations_0022_control_receipts["bridge/src/utilities/query-layer/migrations/0022-control-receipts"]
  bridge_src_utilities_query_layer_migrations_0023_arm_notices["bridge/src/utilities/query-layer/migrations/0023-arm-notices"]
  bridge_src_utilities_query_layer_migrations_0024_owner_controls["bridge/src/utilities/query-layer/migrations/0024-owner-controls"]
  bridge_src_utilities_query_layer_migrations_0025_audit_integrity["bridge/src/utilities/query-layer/migrations/0025-audit-integrity"]
  bridge_src_utilities_query_layer_migrations_core_migrations["bridge/src/utilities/query-layer/migrations/core-migrations"]
  infra_home_new_connector_vm["infra/home/new-connector-vm"]
  vitest_config["vitest.config"]
  bridge_dev_protected_input_check --> bridge_src_contract_index
  bridge_src_connector_access_outbox_store_outbox_store --> bridge_src_connector_access_outbox_store_outbox_migrations
  bridge_src_connector_access_ring_adapter_arm_panel --> bridge_src_connector_access_ring_adapter_ring_client
  bridge_src_connector_access_ring_adapter_ring_api_adapter --> bridge_src_connector_access_ring_adapter_alarm_devices
  bridge_src_connector_access_ring_adapter_ring_api_adapter --> bridge_src_connector_access_ring_adapter_arm_panel
  bridge_src_connector_access_ring_adapter_ring_client_live --> bridge_src_connector_access_ring_adapter_camera_light_write
  bridge_src_connector_access_ring_adapter_ring_client_live --> bridge_src_connector_access_ring_adapter_ring_client
  bridge_src_connector_clients_core_link_core_link --> bridge_src_connector_clients_core_link_messages_arm_command
  bridge_src_connector_clients_core_link_core_link --> bridge_src_connector_clients_core_link_home_session
  bridge_src_connector_clients_core_link_home_session --> bridge_src_connector_clients_core_link_messages_index
  bridge_src_contract_json_schema --> bridge_src_contract_control_tools
  bridge_src_contract_json_schema --> bridge_src_contract_event
  bridge_src_contract_json_schema --> bridge_src_contract_inquiry_tools
  bridge_src_core_access_audit_activity --> bridge_src_core_access_audit_integrity
  bridge_src_core_access_audit_audit --> bridge_src_core_access_audit_integrity
  bridge_src_core_access_audit_blob_archive_live --> bridge_src_core_access_audit_archive
  bridge_src_core_access_audit_blob_archive_live --> bridge_src_core_access_audit_integrity
  bridge_src_core_access_audit_owner_media_change --> bridge_src_core_access_audit_integrity
  bridge_src_core_access_grants_grants_store --> bridge_src_core_access_audit_index
  bridge_src_core_access_media_media_tickets --> bridge_src_core_access_audit_index
  bridge_src_core_access_settings_household_rules --> bridge_src_core_access_audit_index
  bridge_src_core_access_settings_media_permissions --> bridge_src_core_access_audit_index
  bridge_src_core_access_settings_settings_store --> bridge_src_core_access_audit_index
  bridge_src_core_access_settings_settings_store --> bridge_src_core_access_settings_media_permissions
  bridge_src_core_access_settings_settings_store --> bridge_src_core_access_settings_household_rules
  bridge_src_core_clients_connector_link_core_session --> bridge_src_connector_clients_core_link_messages_index
  bridge_src_core_clients_connector_link_core_session --> bridge_src_core_clients_connector_link_arm_calls
  bridge_src_core_clients_delivery_delivery --> bridge_src_contract_index
  bridge_src_core_clients_delivery_delivery --> bridge_src_core_access_event_log_index
  bridge_src_core_clients_issuer_issuer --> bridge_src_core_clients_issuer_listed_agents
  bridge_src_core_clients_issuer_issuer --> bridge_src_core_clients_issuer_provider_configuration
  bridge_src_core_clients_issuer_provider_configuration --> bridge_src_core_clients_issuer_listed_agents
  bridge_src_core_clients_mcp_endpoint_control_tools --> bridge_src_core_clients_mcp_endpoint_read_tools
  bridge_src_core_clients_mcp_endpoint_mcp_endpoint --> bridge_src_core_clients_mcp_endpoint_read_tools
  bridge_src_core_clients_mcp_endpoint_mcp_endpoint --> bridge_src_core_clients_mcp_endpoint_control_tools
  bridge_src_core_clients_mcp_endpoint_mcp_endpoint --> bridge_src_core_managers_control_index
  bridge_src_core_clients_mcp_endpoint_read_tools --> bridge_src_contract_index
  bridge_src_core_clients_web_pages --> bridge_src_core_clients_web_owner_sessions
  bridge_src_core_clients_web_pages --> bridge_src_core_clients_web_styles
  bridge_src_core_clients_web_web --> bridge_src_core_managers_control_index
  bridge_src_core_clients_web_web --> bridge_src_core_clients_web_admin_sign_ins
  bridge_src_core_clients_web_web --> bridge_src_core_clients_web_connection_pages
  bridge_src_core_clients_web_web --> bridge_src_core_clients_web_owner_sessions
  bridge_src_core_clients_web_web --> bridge_src_core_clients_web_page_script
  bridge_src_core_clients_web_web --> bridge_src_core_clients_web_styles
  bridge_src_core_managers_admin_admin_manager --> bridge_src_core_access_audit_index
  bridge_src_core_managers_control_control --> bridge_src_core_access_audit_index
  bridge_src_core_managers_control_control --> bridge_src_core_managers_control_disarm_policy
  bridge_src_core_managers_control_disarm_policy --> bridge_src_core_access_audit_index
  bridge_src_core_managers_event_event_intake --> bridge_src_core_access_event_log_index
  bridge_src_core_managers_event_event_manager --> bridge_src_core_access_audit_index
  bridge_src_core_managers_event_event_manager --> bridge_src_core_access_event_log_index
  bridge_src_core_managers_event_event_manager --> bridge_src_core_managers_event_event_writer
  bridge_src_core_managers_event_event_writer --> bridge_src_core_access_audit_index
  bridge_src_core_managers_event_event_writer --> bridge_src_core_managers_event_event_intake
  bridge_src_core_managers_inquiry_events_read --> bridge_src_core_access_event_log_index
  bridge_src_host_all_in_one --> bridge_src_core_access_audit_index
  bridge_src_host_all_in_one --> bridge_src_host_core_assembly
  bridge_src_host_all_in_one --> bridge_src_host_home_assembly
  bridge_src_host_all_in_one --> bridge_src_host_leased_links
  bridge_src_host_connector --> bridge_src_host_home_assembly
  bridge_src_host_connector --> bridge_src_host_ring_home_live
  bridge_src_host_core_assembly --> bridge_src_core_access_audit_index
  bridge_src_host_core_assembly --> bridge_src_core_access_event_log_index
  bridge_src_host_core_assembly --> bridge_src_core_managers_event_index
  bridge_src_host_core_assembly --> bridge_src_host_leased_links
  bridge_src_host_core_service --> bridge_src_core_managers_control_index
  bridge_src_host_core_service --> bridge_src_host_core_assembly
  bridge_src_host_core_service --> bridge_src_core_access_event_log_index
  bridge_src_host_core_service --> bridge_src_core_access_audit_index
  bridge_src_host_core --> bridge_src_core_access_audit_blob_archive_live
  bridge_src_host_core --> bridge_src_host_core_service
  bridge_src_host_leased_links --> bridge_src_core_managers_event_index
  bridge_src_host_ring_home_live --> bridge_src_connector_access_ring_adapter_ring_api_adapter
  bridge_src_host_ring_home_live --> bridge_src_connector_access_ring_adapter_ring_client_live
  bridge_src_host_ring_home_live --> bridge_src_host_home_assembly
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0019_owner_media_battery_cap
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0025_audit_integrity
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0024_owner_controls
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0023_arm_notices
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0022_control_receipts
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0021_arm_owner_decisions
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0020_control_commands
```

## Flow Diagram

```mermaid
flowchart TD
  bridge_src_connector_access_ring_adapter_ring_api_adapter["bridge/src/connector/access/ring-adapter/ring-api-adapter"]
  bridge_src_connector_access_ring_adapter_ring_api_adapter --> bridge_src_connector_access_ring_adapter_alarm_devices
  bridge_src_connector_access_ring_adapter_ring_api_adapter --> bridge_src_connector_access_ring_adapter_arm_panel
  bridge_src_connector_access_ring_adapter_ring_client_live["bridge/src/connector/access/ring-adapter/ring-client.live"]
  bridge_src_connector_access_ring_adapter_ring_client_live --> bridge_src_connector_access_ring_adapter_camera_light_write
  bridge_src_connector_access_ring_adapter_ring_client_live --> bridge_src_connector_access_ring_adapter_ring_client
  bridge_src_connector_access_ring_adapter_ring_client["bridge/src/connector/access/ring-adapter/ring-client"]
  bridge_src_connector_access_ring_adapter_ring_mapping["bridge/src/connector/access/ring-adapter/ring-mapping"]
  bridge_src_connector_clients_core_link_messages_arm_command["bridge/src/connector/clients/core-link/messages/arm-command"]
  bridge_src_connector_clients_core_link_messages_index["bridge/src/connector/clients/core-link/messages/index"]
  bridge_src_connector_managers_execute_index["bridge/src/connector/managers/execute/index"]
  bridge_src_contract_index["bridge/src/contract/index"]
  bridge_src_core_access_audit_index["bridge/src/core/access/audit/index"]
  bridge_src_core_access_event_log_index["bridge/src/core/access/event-log/index"]
  bridge_src_core_managers_control_index["bridge/src/core/managers/control/index"]
  bridge_src_core_managers_event_index["bridge/src/core/managers/event/index"]
  bridge_src_utilities_query_layer_migrations_0020_control_commands["bridge/src/utilities/query-layer/migrations/0020-control-commands"]
```

## Omissions

- none

## Local View Hints

- specs\001-ring-mcp-bridge\iterations\004\review-diagrams.md
