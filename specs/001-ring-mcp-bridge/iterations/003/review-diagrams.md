# Review Diagrams: Iteration 003

**Schema**: v1
**Diagram Format**: mermaid

> **⚠️ Review Evidence Warning** _(Form-vs-Meaning Gap Detected)_
>
> This iteration's task tracking declares **12 completed task(s)**, but the git diff against baseline `4ba7755b0ce0005ea6b115bc0e73d1af864760e9` contains **573 file(s)**.
>
> **Severity**: WARNING
> **Implication**: Review evidence may be incomplete or misleading.
>
> **Possible causes**:
>
> - Implementation work was not committed before scaffolding review artifacts
> - Task status markers in plan.md or review.md do not match actual progress
> - Baseline reference in state.md is stale or incorrect
>
> **Remediation**:
>
> 1. Verify implementation is committed: `git diff 4ba7755b0ce0005ea6b115bc0e73d1af864760e9...HEAD --stat`
> 2. If uncommitted work exists: `git add . && git commit -m "Implementation complete"`
> 3. Re-run scaffolder with `-Force` flag to regenerate review artifacts after commit
> 4. Re-run `validate-governance.ps1` to clear pre-review commit gate error
>
> _See Proposal 073 (Review Evidence Integrity) for background on this validation._

---

## Structure Diagram

```mermaid
flowchart LR
  bridge_dev_admin_pages["bridge/dev/admin-pages"]
  bridge_dev_media_settings_scenario["bridge/dev/media-settings-scenario"]
  bridge_dev_ring_pilot_client["bridge/dev/ring-pilot/client"]
  bridge_dev_ring_pilot_links["bridge/dev/ring-pilot/links"]
  bridge_dev_ring_pilot_main["bridge/dev/ring-pilot/main"]
  bridge_dev_ring_pilot_probe_command["bridge/dev/ring-pilot/probe-command"]
  bridge_src_connector_access_outbox_store_outbox_migrations["bridge/src/connector/access/outbox-store/outbox-migrations"]
  bridge_src_connector_access_outbox_store_outbox_store["bridge/src/connector/access/outbox-store/outbox-store"]
  bridge_src_connector_access_ring_adapter_direct_capture["bridge/src/connector/access/ring-adapter/direct-capture"]
  bridge_src_connector_access_ring_adapter_direct_history["bridge/src/connector/access/ring-adapter/direct-history"]
  bridge_src_connector_access_ring_adapter_ring_adapter_error["bridge/src/connector/access/ring-adapter/ring-adapter-error"]
  bridge_src_connector_access_ring_adapter_ring_api_adapter["bridge/src/connector/access/ring-adapter/ring-api-adapter"]
  bridge_src_connector_access_ring_adapter_ring_client["bridge/src/connector/access/ring-adapter/ring-client"]
  bridge_src_connector_access_ring_adapter_ring_failure["bridge/src/connector/access/ring-adapter/ring-failure"]
  bridge_src_connector_access_ring_adapter_ring_port["bridge/src/connector/access/ring-adapter/ring-port"]
  bridge__dev_ring_pilot____src_connector_access_ring_partner__app["bridge/{dev/ring-pilot => src/connector/access/ring-partner}/app"]
  bridge_src_connector_access_ring_partner_camera_callback["bridge/src/connector/access/ring-partner/camera-callback"]
  bridge_src_connector_access_ring_partner_client["bridge/src/connector/access/ring-partner/client"]
  bridge_src_connector_access_ring_partner_clip_timing["bridge/src/connector/access/ring-partner/clip-timing"]
  bridge_src_connector_access_ring_partner_event_media["bridge/src/connector/access/ring-partner/event-media"]
  bridge_src_connector_access_ring_partner_index["bridge/src/connector/access/ring-partner/index"]
  bridge_src_connector_access_ring_partner_links["bridge/src/connector/access/ring-partner/links"]
  bridge_src_connector_access_ring_partner_media_location["bridge/src/connector/access/ring-partner/media-location"]
  bridge_src_connector_access_ring_partner_pairings["bridge/src/connector/access/ring-partner/pairings"]
  bridge__dev_ring_pilot____src_connector_access_ring_partner__snapshot["bridge/{dev/ring-pilot => src/connector/access/ring-partner}/snapshot"]
  bridge_src_connector_clients_core_link_core_link["bridge/src/connector/clients/core-link/core-link"]
  bridge_src_connector_clients_core_link_home_media["bridge/src/connector/clients/core-link/home-media"]
  bridge_src_connector_clients_core_link_home_partner["bridge/src/connector/clients/core-link/home-partner"]
  bridge_src_connector_clients_core_link_home_session["bridge/src/connector/clients/core-link/home-session"]
  bridge_src_connector_clients_core_link_index["bridge/src/connector/clients/core-link/index"]
  bridge_src_connector_clients_core_link_messages_index["bridge/src/connector/clients/core-link/messages/index"]
  bridge_src_connector_clients_core_link_messages_media_request["bridge/src/connector/clients/core-link/messages/media-request"]
  bridge_src_connector_clients_core_link_messages_partner_request["bridge/src/connector/clients/core-link/messages/partner-request"]
  bridge_src_connector_engines_normalize_index["bridge/src/connector/engines/normalize/index"]
  bridge_src_connector_engines_normalize_recording_id["bridge/src/connector/engines/normalize/recording-id"]
  bridge_src_connector_managers_ingest_ingest["bridge/src/connector/managers/ingest/ingest"]
  bridge_src_contract_capture_tools["bridge/src/contract/capture-tools"]
  bridge_src_contract_envelopes["bridge/src/contract/envelopes"]
  bridge_src_contract_index["bridge/src/contract/index"]
  bridge_src_contract_inquiry_tools["bridge/src/contract/inquiry-tools"]
  bridge_src_contract_json_schema["bridge/src/contract/json-schema"]
  bridge_src_contract_share_event_media["bridge/src/contract/share-event-media"]
  bridge_src_core_access_audit_audit["bridge/src/core/access/audit/audit"]
  bridge_src_core_access_audit_index["bridge/src/core/access/audit/index"]
  bridge_src_core_access_audit_owner_media_change["bridge/src/core/access/audit/owner-media-change"]
  bridge_src_core_access_event_log_event_log["bridge/src/core/access/event-log/event-log"]
  bridge_src_core_access_media_blob_media_objects_live["bridge/src/core/access/media/blob-media-objects.live"]
  bridge_src_core_access_media_event_media["bridge/src/core/access/media/event-media"]
  bridge_src_core_access_media_file_media_objects["bridge/src/core/access/media/file-media-objects"]
  bridge_src_core_access_media_index["bridge/src/core/access/media/index"]
  bridge_src_core_access_media_media_objects["bridge/src/core/access/media/media-objects"]
  bridge_src_core_access_media_media_tickets["bridge/src/core/access/media/media-tickets"]
  bridge_src_core_access_settings_household_rules["bridge/src/core/access/settings/household-rules"]
  bridge_src_core_access_settings_index["bridge/src/core/access/settings/index"]
  bridge_src_core_access_settings_media_permissions["bridge/src/core/access/settings/media-permissions"]
  bridge_src_core_access_settings_push_preferences["bridge/src/core/access/settings/push-preferences"]
  bridge_src_core_access_settings_settings_store["bridge/src/core/access/settings/settings-store"]
  bridge_src_core_clients_connector_link_connector_link["bridge/src/core/clients/connector-link/connector-link"]
  bridge_src_core_clients_connector_link_core_session["bridge/src/core/clients/connector-link/core-session"]
  bridge_src_core_clients_connector_link_media_transfer["bridge/src/core/clients/connector-link/media-transfer"]
  bridge_src_core_clients_connector_link_messages_index["bridge/src/core/clients/connector-link/messages/index"]
  bridge_src_core_clients_connector_link_messages_media_reply["bridge/src/core/clients/connector-link/messages/media-reply"]
  bridge_src_core_clients_connector_link_messages_partner_reply["bridge/src/core/clients/connector-link/messages/partner-reply"]
  bridge_src_core_clients_connector_link_partner_calls["bridge/src/core/clients/connector-link/partner-calls"]
  bridge_src_core_clients_delivery_delivery["bridge/src/core/clients/delivery/delivery"]
  bridge_src_core_clients_issuer_issuer["bridge/src/core/clients/issuer/issuer"]
  bridge_src_core_clients_issuer_listed_agents["bridge/src/core/clients/issuer/listed-agents"]
  bridge_src_core_clients_issuer_provider_configuration["bridge/src/core/clients/issuer/provider-configuration"]
  bridge_src_core_clients_mcp_endpoint_events_handler["bridge/src/core/clients/mcp-endpoint/events-handler"]
  bridge_src_core_clients_mcp_endpoint_listen_stream["bridge/src/core/clients/mcp-endpoint/listen-stream"]
  bridge_src_core_clients_mcp_endpoint_mcp_endpoint["bridge/src/core/clients/mcp-endpoint/mcp-endpoint"]
  bridge_src_core_clients_mcp_endpoint_read_limit["bridge/src/core/clients/mcp-endpoint/read-limit"]
  bridge_src_core_clients_mcp_endpoint_read_tools["bridge/src/core/clients/mcp-endpoint/read-tools"]
  bridge_src_core_clients_mcp_endpoint_share_event_media["bridge/src/core/clients/mcp-endpoint/share-event-media"]
  bridge_src_core_clients_web_admin_sign_ins["bridge/src/core/clients/web/admin-sign-ins"]
  bridge_src_core_clients_web_browser_playback["bridge/src/core/clients/web/browser-playback"]
  bridge_src_core_clients_web_download_lifetime["bridge/src/core/clients/web/download-lifetime"]
  bridge_src_core_clients_web_index["bridge/src/core/clients/web/index"]
  bridge_src_core_clients_web_media_download["bridge/src/core/clients/web/media-download"]
  bridge_src_core_clients_web_media_settings["bridge/src/core/clients/web/media-settings"]
  bridge_src_core_clients_web_owner_sessions["bridge/src/core/clients/web/owner-sessions"]
  bridge_src_core_clients_web_pages["bridge/src/core/clients/web/pages"]
  bridge_src_core_clients_web_styles["bridge/src/core/clients/web/styles"]
  bridge_src_core_clients_web_web["bridge/src/core/clients/web/web"]
  bridge_src_core_engines_summary_summary_engine["bridge/src/core/engines/summary/summary-engine"]
  bridge_src_core_managers_admin_admin_error["bridge/src/core/managers/admin/admin-error"]
  bridge_src_core_managers_admin_admin_manager["bridge/src/core/managers/admin/admin-manager"]
  bridge_src_core_managers_event_battery_monitor["bridge/src/core/managers/event/battery-monitor"]
  bridge_src_core_managers_event_event_manager["bridge/src/core/managers/event/event-manager"]
  bridge_src_core_managers_event_event_writer["bridge/src/core/managers/event/event-writer"]
  bridge_src_core_managers_inquiry_history["bridge/src/core/managers/inquiry/history"]
  bridge_src_core_managers_inquiry_inquiry_error["bridge/src/core/managers/inquiry/inquiry-error"]
  bridge_src_core_managers_inquiry_inquiry_manager["bridge/src/core/managers/inquiry/inquiry-manager"]
  bridge_src_core_managers_media_index["bridge/src/core/managers/media/index"]
  bridge_src_core_managers_media_media_handoff["bridge/src/core/managers/media/media-handoff"]
  bridge_src_host_all_in_one["bridge/src/host/all-in-one"]
  bridge_src_host_connector["bridge/src/host/connector"]
  bridge_src_host_core_assembly["bridge/src/host/core-assembly"]
  bridge_src_host_core_service["bridge/src/host/core-service"]
  bridge_src_host_core["bridge/src/host/core"]
  bridge_src_host_home_assembly["bridge/src/host/home-assembly"]
  bridge_src_host_leased_links["bridge/src/host/leased-links"]
  bridge_src_host_partner_operations["bridge/src/host/partner-operations"]
  bridge_src_host_partner_webhook["bridge/src/host/partner-webhook"]
  bridge_src_host_ring_home_live["bridge/src/host/ring-home.live"]
  bridge_src_host_ring_ingress["bridge/src/host/ring-ingress"]
  bridge_src_utilities_config_event_rules["bridge/src/utilities/config/event-rules"]
  bridge_src_utilities_config_index["bridge/src/utilities/config/index"]
  bridge_src_utilities_config_mode_settings["bridge/src/utilities/config/mode-settings"]
  bridge_src_utilities_config_settings["bridge/src/utilities/config/settings"]
  bridge_src_utilities_query_layer_index["bridge/src/utilities/query-layer/index"]
  bridge_src_utilities_query_layer_migrations_0011_event_media["bridge/src/utilities/query-layer/migrations/0011-event-media"]
  bridge_src_utilities_query_layer_migrations_0012_media_handoff["bridge/src/utilities/query-layer/migrations/0012-media-handoff"]
  bridge_src_utilities_query_layer_migrations_0013_media_audit_context["bridge/src/utilities/query-layer/migrations/0013-media-audit-context"]
  bridge_src_utilities_query_layer_migrations_0014_camera_person_events["bridge/src/utilities/query-layer/migrations/0014-camera-person-events"]
  bridge_src_utilities_query_layer_migrations_0015_owner_media_changes["bridge/src/utilities/query-layer/migrations/0015-owner-media-changes"]
  bridge_src_utilities_query_layer_migrations_0016_camera_approval_identity["bridge/src/utilities/query-layer/migrations/0016-camera-approval-identity"]
  bridge_src_utilities_query_layer_migrations_0017_camera_approval_revision["bridge/src/utilities/query-layer/migrations/0017-camera-approval-revision"]
  bridge_src_utilities_query_layer_migrations_0018_media_denial_reason["bridge/src/utilities/query-layer/migrations/0018-media-denial-reason"]
  bridge_src_utilities_query_layer_migrations_core_migrations["bridge/src/utilities/query-layer/migrations/core-migrations"]
  infra_home_new_connector_vm["infra/home/new-connector-vm"]
  infra_home_new_ring_partner_config["infra/home/new-ring-partner-config"]
  infra_home_start_ring_pilot["infra/home/start-ring-pilot"]
  infra_home_update_home_connector["infra/home/update-home-connector"]
  bridge_dev_admin_pages --> bridge_src_core_clients_web_index
  bridge_dev_admin_pages --> bridge_dev_media_settings_scenario
  bridge_dev_media_settings_scenario --> bridge_src_core_access_settings_index
  bridge_dev_media_settings_scenario --> bridge_src_core_clients_web_index
  bridge_dev_ring_pilot_main --> bridge_src_connector_access_ring_partner_client
  bridge_dev_ring_pilot_main --> bridge_src_connector_access_ring_partner_links
  bridge_dev_ring_pilot_main --> bridge_src_connector_access_ring_partner_event_media
  bridge_dev_ring_pilot_main --> bridge_src_connector_access_ring_partner_camera_callback
  bridge_dev_ring_pilot_main --> bridge_dev_ring_pilot_probe_command
  bridge_dev_ring_pilot_probe_command --> bridge_src_connector_access_ring_partner_client
  bridge_src_connector_access_outbox_store_outbox_migrations --> bridge_src_utilities_query_layer_index
  bridge_src_connector_access_outbox_store_outbox_store --> bridge_src_connector_access_outbox_store_outbox_migrations
  bridge_src_connector_access_ring_adapter_direct_capture --> bridge_src_connector_access_ring_adapter_ring_adapter_error
  bridge_src_connector_access_ring_adapter_direct_capture --> bridge_src_connector_access_ring_adapter_ring_api_adapter
  bridge_src_connector_access_ring_adapter_direct_capture --> bridge_src_connector_access_ring_adapter_ring_client
  bridge_src_connector_access_ring_adapter_direct_capture --> bridge_src_connector_clients_core_link_messages_index
  bridge_src_connector_access_ring_adapter_direct_capture --> bridge_src_core_clients_connector_link_messages_index
  bridge_src_connector_access_ring_adapter_direct_history --> bridge_src_connector_clients_core_link_messages_index
  bridge_src_connector_access_ring_adapter_direct_history --> bridge_src_core_clients_connector_link_messages_index
  bridge_src_connector_access_ring_adapter_direct_history --> bridge_src_connector_access_ring_adapter_ring_api_adapter
  bridge_src_connector_access_ring_adapter_ring_api_adapter --> bridge_src_connector_access_ring_adapter_ring_adapter_error
  bridge_src_connector_access_ring_adapter_ring_api_adapter --> bridge_src_connector_access_ring_adapter_ring_failure
  bridge_src_connector_access_ring_adapter_ring_failure --> bridge_src_connector_access_ring_adapter_ring_adapter_error
  bridge_src_connector_access_ring_adapter_ring_port --> bridge_src_utilities_config_index
  bridge_src_connector_access_ring_partner_client --> bridge_src_connector_access_ring_partner_camera_callback
  bridge_src_connector_access_ring_partner_event_media --> bridge_src_connector_access_ring_partner_media_location
  bridge_src_connector_access_ring_partner_event_media --> bridge_src_connector_access_ring_partner_clip_timing
  bridge_src_connector_access_ring_partner_event_media --> bridge_src_connector_engines_normalize_index
  bridge_src_connector_access_ring_partner_links --> bridge_src_connector_engines_normalize_index
  bridge_src_connector_clients_core_link_core_link --> bridge_src_connector_clients_core_link_home_media
  bridge_src_connector_clients_core_link_core_link --> bridge_src_connector_clients_core_link_home_session
  bridge_src_connector_clients_core_link_core_link --> bridge_src_connector_clients_core_link_home_partner
  bridge_src_connector_clients_core_link_home_media --> bridge_src_core_clients_connector_link_messages_index
  bridge_src_connector_clients_core_link_home_partner --> bridge_src_connector_clients_core_link_messages_index
  bridge_src_connector_clients_core_link_home_partner --> bridge_src_core_clients_connector_link_messages_index
  bridge_src_connector_clients_core_link_home_session --> bridge_src_connector_clients_core_link_home_media
  bridge_src_connector_clients_core_link_home_session --> bridge_src_utilities_config_index
  bridge_src_connector_clients_core_link_home_session --> bridge_src_connector_clients_core_link_home_partner
  bridge_src_connector_clients_core_link_home_session --> bridge_src_core_clients_connector_link_messages_index
  bridge_src_connector_clients_core_link_home_session --> bridge_src_connector_clients_core_link_messages_index
  bridge_src_connector_managers_ingest_ingest --> bridge_src_utilities_config_index
  bridge_src_connector_managers_ingest_ingest --> bridge_src_core_clients_connector_link_messages_index
  bridge_src_connector_managers_ingest_ingest --> bridge_src_connector_engines_normalize_index
  bridge_src_contract_capture_tools --> bridge_src_contract_envelopes
  bridge_src_contract_inquiry_tools --> bridge_src_contract_envelopes
  bridge_src_contract_json_schema --> bridge_src_contract_capture_tools
  bridge_src_contract_json_schema --> bridge_src_contract_envelopes
  bridge_src_contract_json_schema --> bridge_src_contract_inquiry_tools
  bridge_src_contract_share_event_media --> bridge_src_contract_envelopes
  bridge_src_core_access_audit_owner_media_change --> bridge_src_utilities_query_layer_index
  bridge_src_core_access_audit_owner_media_change --> bridge_src_utilities_config_index
  bridge_src_core_access_media_blob_media_objects_live --> bridge_src_core_access_media_media_objects
  bridge_src_core_access_media_event_media --> bridge_src_core_access_audit_index
  bridge_src_core_access_media_event_media --> bridge_src_core_access_media_media_objects
  bridge_src_core_access_media_file_media_objects --> bridge_src_core_access_media_media_objects
  bridge_src_core_access_media_media_tickets --> bridge_src_utilities_query_layer_index
  bridge_src_core_access_settings_media_permissions --> bridge_src_core_access_audit_index
  bridge_src_core_access_settings_media_permissions --> bridge_src_utilities_query_layer_index
  bridge_src_core_access_settings_media_permissions --> bridge_src_utilities_config_index
  bridge_src_core_access_settings_settings_store --> bridge_src_core_access_settings_media_permissions
  bridge_src_core_access_settings_settings_store --> bridge_src_core_access_settings_household_rules
  bridge_src_core_access_settings_settings_store --> bridge_src_utilities_config_index
  bridge_src_core_clients_connector_link_connector_link --> bridge_src_core_clients_connector_link_core_session
  bridge_src_core_clients_connector_link_core_session --> bridge_src_core_clients_connector_link_messages_index
  bridge_src_core_clients_connector_link_core_session --> bridge_src_connector_clients_core_link_messages_index
  bridge_src_core_clients_connector_link_core_session --> bridge_src_core_clients_connector_link_media_transfer
  bridge_src_core_clients_connector_link_core_session --> bridge_src_core_clients_connector_link_partner_calls
  bridge_src_core_clients_connector_link_core_session --> bridge_src_core_managers_media_index
  bridge_src_core_clients_connector_link_media_transfer --> bridge_src_connector_clients_core_link_messages_index
  bridge_src_core_clients_connector_link_media_transfer --> bridge_src_core_managers_media_index
  bridge_src_core_clients_connector_link_partner_calls --> bridge_src_connector_clients_core_link_messages_index
  bridge_src_core_clients_connector_link_partner_calls --> bridge_src_core_clients_connector_link_messages_index
  bridge_src_core_clients_delivery_delivery --> bridge_src_utilities_config_index
  bridge_src_core_clients_delivery_delivery --> bridge_src_contract_index
  bridge_src_core_clients_issuer_issuer --> bridge_src_core_access_settings_index
  bridge_src_core_clients_issuer_issuer --> bridge_src_core_clients_issuer_listed_agents
  bridge_src_core_clients_issuer_issuer --> bridge_src_core_clients_issuer_provider_configuration
  bridge_src_core_clients_issuer_provider_configuration --> bridge_src_core_clients_issuer_listed_agents
  bridge_src_core_clients_mcp_endpoint_events_handler --> bridge_src_contract_index
  bridge_src_core_clients_mcp_endpoint_listen_stream --> bridge_src_contract_index
  bridge_src_core_clients_mcp_endpoint_mcp_endpoint --> bridge_src_core_clients_mcp_endpoint_events_handler
  bridge_src_core_clients_mcp_endpoint_mcp_endpoint --> bridge_src_core_clients_mcp_endpoint_listen_stream
  bridge_src_core_clients_mcp_endpoint_mcp_endpoint --> bridge_src_core_clients_mcp_endpoint_read_limit
  bridge_src_core_clients_mcp_endpoint_mcp_endpoint --> bridge_src_core_clients_mcp_endpoint_read_tools
  bridge_src_core_clients_mcp_endpoint_mcp_endpoint --> bridge_src_core_clients_mcp_endpoint_share_event_media
  bridge_src_core_clients_mcp_endpoint_mcp_endpoint --> bridge_src_core_managers_media_index
  bridge_src_core_clients_mcp_endpoint_read_tools --> bridge_src_contract_index
  bridge_src_core_clients_mcp_endpoint_read_tools --> bridge_src_core_clients_mcp_endpoint_read_limit
  bridge_src_core_clients_mcp_endpoint_share_event_media --> bridge_src_core_managers_media_index
  bridge_src_core_clients_mcp_endpoint_share_event_media --> bridge_src_core_clients_mcp_endpoint_read_limit
  bridge_src_core_clients_mcp_endpoint_share_event_media --> bridge_src_core_clients_mcp_endpoint_read_tools
  bridge_src_core_clients_web_download_lifetime --> bridge_src_utilities_query_layer_index
  bridge_src_core_clients_web_media_download --> bridge_src_core_clients_web_download_lifetime
  bridge_src_core_clients_web_media_download --> bridge_src_core_managers_media_index
  bridge_src_core_clients_web_pages --> bridge_src_core_clients_web_owner_sessions
  bridge_src_core_clients_web_pages --> bridge_src_core_clients_web_styles
  bridge_src_core_clients_web_web --> bridge_src_utilities_config_index
  bridge_src_core_clients_web_web --> bridge_src_utilities_query_layer_index
  bridge_src_core_clients_web_web --> bridge_src_core_clients_web_admin_sign_ins
  bridge_src_core_clients_web_web --> bridge_src_core_clients_web_owner_sessions
  bridge_src_core_clients_web_web --> bridge_src_core_clients_web_styles
  bridge_src_core_managers_admin_admin_manager --> bridge_src_core_access_settings_index
  bridge_src_core_managers_admin_admin_manager --> bridge_src_core_managers_admin_admin_error
  bridge_src_core_managers_event_battery_monitor --> bridge_src_utilities_query_layer_index
  bridge_src_core_managers_event_event_manager --> bridge_src_utilities_query_layer_index
  bridge_src_core_managers_event_event_manager --> bridge_src_utilities_config_index
  bridge_src_core_managers_event_event_manager --> bridge_src_core_access_audit_index
  bridge_src_core_managers_event_event_manager --> bridge_src_core_managers_event_battery_monitor
  bridge_src_core_managers_event_event_manager --> bridge_src_core_access_settings_index
  bridge_src_core_managers_event_event_manager --> bridge_src_core_managers_event_event_writer
  bridge_src_core_managers_event_event_writer --> bridge_src_core_access_audit_index
  bridge_src_core_managers_event_event_writer --> bridge_src_utilities_query_layer_index
  bridge_src_core_managers_inquiry_history --> bridge_src_utilities_query_layer_index
  bridge_src_core_managers_inquiry_history --> bridge_src_connector_clients_core_link_messages_index
  bridge_src_core_managers_inquiry_history --> bridge_src_core_clients_connector_link_messages_index
  bridge_src_core_managers_inquiry_history --> bridge_src_core_managers_inquiry_inquiry_error
  bridge_src_core_managers_inquiry_inquiry_manager --> bridge_src_utilities_query_layer_index
  bridge_src_core_managers_inquiry_inquiry_manager --> bridge_src_core_access_settings_index
  bridge_src_core_managers_inquiry_inquiry_manager --> bridge_src_core_managers_inquiry_inquiry_error
  bridge_src_core_managers_media_media_handoff --> bridge_src_core_access_settings_index
  bridge_src_core_managers_media_media_handoff --> bridge_src_utilities_config_index
  bridge_src_core_managers_media_media_handoff --> bridge_src_connector_clients_core_link_messages_index
  bridge_src_core_managers_media_media_handoff --> bridge_src_core_access_media_index
  bridge_src_core_managers_media_media_handoff --> bridge_src_utilities_query_layer_index
  bridge_src_host_all_in_one --> bridge_src_core_access_settings_index
  bridge_src_host_all_in_one --> bridge_src_utilities_config_index
  bridge_src_host_all_in_one --> bridge_src_host_core_assembly
  bridge_src_host_all_in_one --> bridge_src_core_access_media_index
  bridge_src_host_all_in_one --> bridge_src_host_home_assembly
  bridge_src_host_all_in_one --> bridge_src_host_leased_links
  bridge_src_host_connector --> bridge_src_utilities_config_index
  bridge_src_host_connector --> bridge_src_host_home_assembly
  bridge_src_host_connector --> bridge_src_host_ring_home_live
  bridge_src_host_connector --> bridge_src_host_partner_webhook
  bridge_src_host_core_assembly --> bridge_src_core_access_audit_index
  bridge_src_host_core_assembly --> bridge_src_core_access_media_index
  bridge_src_host_core_assembly --> bridge_src_core_access_settings_index
  bridge_src_host_core_assembly --> bridge_src_utilities_config_index
  bridge_src_host_core_assembly --> bridge_src_utilities_query_layer_index
  bridge_src_host_core_assembly --> bridge_src_host_leased_links
  bridge_src_host_core_service --> bridge_src_core_access_settings_index
  bridge_src_host_core_service --> bridge_src_host_ring_ingress
  bridge_src_host_core_service --> bridge_src_utilities_config_index
  bridge_src_host_core_service --> bridge_src_utilities_query_layer_index
  bridge_src_host_core_service --> bridge_src_host_core_assembly
  bridge_src_host_core_service --> bridge_src_core_managers_media_index
  bridge_src_host_core_service --> bridge_src_core_access_media_index
  bridge_src_host_core --> bridge_src_core_access_media_blob_media_objects_live
  bridge_src_host_core --> bridge_src_utilities_config_index
  bridge_src_host_core --> bridge_src_host_core_service
  bridge_src_host_home_assembly --> bridge_src_connector_clients_core_link_index
  bridge_src_host_home_assembly --> bridge_src_connector_access_ring_partner_index
  bridge_src_host_home_assembly --> bridge_src_utilities_config_index
  bridge_src_host_partner_operations --> bridge_src_connector_clients_core_link_index
  bridge_src_host_partner_operations --> bridge_src_core_clients_connector_link_messages_index
  bridge_src_host_partner_webhook --> bridge_src_host_partner_operations
  bridge_src_host_partner_webhook --> bridge_src_connector_access_ring_partner_client
  bridge_src_host_partner_webhook --> bridge_src_connector_access_ring_partner_event_media
  bridge_src_host_partner_webhook --> bridge_src_connector_clients_core_link_index
  bridge_src_host_partner_webhook --> bridge_src_connector_access_ring_partner_links
  bridge_src_host_partner_webhook --> bridge_src_connector_access_ring_partner_index
  bridge_src_host_ring_home_live --> bridge_src_connector_access_ring_adapter_direct_capture
  bridge_src_host_ring_home_live --> bridge_src_connector_access_ring_adapter_ring_adapter_error
  bridge_src_host_ring_home_live --> bridge_src_connector_access_ring_adapter_direct_history
  bridge_src_host_ring_home_live --> bridge_src_connector_access_ring_adapter_ring_api_adapter
  bridge_src_host_ring_home_live --> bridge_src_utilities_config_index
  bridge_src_host_ring_home_live --> bridge_src_host_home_assembly
  bridge_src_host_ring_ingress --> bridge_src_core_clients_connector_link_messages_index
  bridge_src_utilities_config_settings --> bridge_src_utilities_config_event_rules
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0011_event_media
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0012_media_handoff
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0013_media_audit_context
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0014_camera_person_events
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0015_owner_media_changes
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0016_camera_approval_identity
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0017_camera_approval_revision
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0018_media_denial_reason
```

## Flow Diagram

```mermaid
flowchart TD
  bridge_dev_ring_pilot_client["bridge/dev/ring-pilot/client"]
  bridge_dev_ring_pilot_main["bridge/dev/ring-pilot/main"]
  bridge_dev_ring_pilot_main --> bridge_src_connector_access_ring_partner_client
  bridge_dev_ring_pilot_main --> bridge_src_connector_access_ring_partner_links
  bridge_dev_ring_pilot_main --> bridge_src_connector_access_ring_partner_event_media
  bridge_dev_ring_pilot_main --> bridge_src_connector_access_ring_partner_camera_callback
  bridge_dev_ring_pilot_main --> bridge_dev_ring_pilot_probe_command
  bridge_dev_ring_pilot_probe_command["bridge/dev/ring-pilot/probe-command"]
  bridge_dev_ring_pilot_probe_command --> bridge_src_connector_access_ring_partner_client
  bridge_src_connector_access_ring_adapter_ring_api_adapter["bridge/src/connector/access/ring-adapter/ring-api-adapter"]
  bridge_src_connector_access_ring_adapter_ring_api_adapter --> bridge_src_connector_access_ring_adapter_ring_adapter_error
  bridge_src_connector_access_ring_adapter_ring_api_adapter --> bridge_src_connector_access_ring_adapter_ring_failure
  bridge_src_connector_access_ring_adapter_ring_client["bridge/src/connector/access/ring-adapter/ring-client"]
  bridge__dev_ring_pilot____src_connector_access_ring_partner__app["bridge/{dev/ring-pilot => src/connector/access/ring-partner}/app"]
  bridge_src_connector_access_ring_partner_client["bridge/src/connector/access/ring-partner/client"]
  bridge_src_connector_access_ring_partner_client --> bridge_src_connector_access_ring_partner_camera_callback
  bridge_src_connector_access_ring_partner_clip_timing["bridge/src/connector/access/ring-partner/clip-timing"]
  bridge_src_connector_access_ring_partner_index["bridge/src/connector/access/ring-partner/index"]
  bridge_src_connector_clients_core_link_index["bridge/src/connector/clients/core-link/index"]
  bridge_src_connector_clients_core_link_messages_index["bridge/src/connector/clients/core-link/messages/index"]
  bridge_src_connector_engines_normalize_index["bridge/src/connector/engines/normalize/index"]
  bridge_src_contract_index["bridge/src/contract/index"]
  bridge_src_core_access_audit_index["bridge/src/core/access/audit/index"]
  bridge_src_core_access_media_index["bridge/src/core/access/media/index"]
  bridge_src_core_access_settings_index["bridge/src/core/access/settings/index"]
  bridge_src_core_clients_connector_link_messages_index["bridge/src/core/clients/connector-link/messages/index"]
  bridge_src_core_clients_mcp_endpoint_events_handler["bridge/src/core/clients/mcp-endpoint/events-handler"]
  bridge_src_core_clients_mcp_endpoint_events_handler --> bridge_src_contract_index
  bridge_src_core_clients_web_index["bridge/src/core/clients/web/index"]
  bridge_src_core_managers_media_index["bridge/src/core/managers/media/index"]
  bridge_src_utilities_config_index["bridge/src/utilities/config/index"]
  bridge_src_utilities_query_layer_index["bridge/src/utilities/query-layer/index"]
  bridge_src_utilities_query_layer_migrations_0016_camera_approval_identity["bridge/src/utilities/query-layer/migrations/0016-camera-approval-identity"]
  bridge_src_utilities_query_layer_migrations_0017_camera_approval_revision["bridge/src/utilities/query-layer/migrations/0017-camera-approval-revision"]
  infra_home_start_ring_pilot["infra/home/start-ring-pilot"]
```

## Omissions

- none

## Local View Hints

- specs\001-ring-mcp-bridge\iterations\003\review-diagrams.md
