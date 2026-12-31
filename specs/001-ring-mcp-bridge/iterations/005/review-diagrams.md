# Review Diagrams: Iteration 005

**Schema**: v1
**Diagram Format**: mermaid

The scaffold warned that 10 completed tasks stand against 168 changed files. Git confirms the 168 files from `4e7a93a` to `aaff365`, and all are committed. They include tests, documents and Specrew's own project files. The task column comes from broad folder patterns and is only a hint.

---

## Structure Diagram

```mermaid
flowchart LR
  _specify_extensions_specrew_speckit_scripts_scaffold_iteration_artifacts[".specify/extensions/specrew-speckit/scripts/scaffold-iteration-artifacts"]
  _specify_extensions_specrew_speckit_scripts_scaffold_retro_artifact[".specify/extensions/specrew-speckit/scripts/scaffold-retro-artifact"]
  _specify_extensions_specrew_speckit_scripts_scaffold_reviewer_artifacts[".specify/extensions/specrew-speckit/scripts/scaffold-reviewer-artifacts"]
  _specify_extensions_specrew_speckit_scripts_shared_governance[".specify/extensions/specrew-speckit/scripts/shared-governance"]
  _specify_extensions_specrew_speckit_scripts_specrew_conformance_provider[".specify/extensions/specrew-speckit/scripts/specrew-conformance-provider"]
  _specify_extensions_specrew_speckit_scripts_specrew_hook_dispatcher[".specify/extensions/specrew-speckit/scripts/specrew-hook-dispatcher"]
  _specify_extensions_specrew_speckit_scripts_validate_governance[".specify/extensions/specrew-speckit/scripts/validate-governance"]
  bridge_src_connector_access_outbox_store_event_rows["bridge/src/connector/access/outbox-store/event-rows"]
  bridge_src_connector_access_outbox_store_index["bridge/src/connector/access/outbox-store/index"]
  bridge_src_connector_access_outbox_store_outbox_migrations["bridge/src/connector/access/outbox-store/outbox-migrations"]
  bridge_src_connector_access_outbox_store_outbox_store["bridge/src/connector/access/outbox-store/outbox-store"]
  bridge_src_connector_access_outbox_store_pairings_in_force["bridge/src/connector/access/outbox-store/pairings-in-force"]
  bridge_src_connector_access_outbox_store_recording_journal["bridge/src/connector/access/outbox-store/recording-journal"]
  bridge_src_connector_access_ring_adapter_call_limits["bridge/src/connector/access/ring-adapter/call-limits"]
  bridge_src_connector_access_ring_adapter_history_progress["bridge/src/connector/access/ring-adapter/history-progress"]
  bridge_src_connector_access_ring_adapter_index["bridge/src/connector/access/ring-adapter/index"]
  bridge_src_connector_access_ring_adapter_ring_api_adapter["bridge/src/connector/access/ring-adapter/ring-api-adapter"]
  bridge_src_connector_access_ring_adapter_ring_client["bridge/src/connector/access/ring-adapter/ring-client"]
  bridge_src_connector_access_ring_adapter_ring_mapping["bridge/src/connector/access/ring-adapter/ring-mapping"]
  bridge_src_connector_access_ring_adapter_ring_port["bridge/src/connector/access/ring-adapter/ring-port"]
  bridge_src_connector_access_ring_partner_app["bridge/src/connector/access/ring-partner/app"]
  bridge_src_connector_access_ring_partner_client["bridge/src/connector/access/ring-partner/client"]
  bridge_src_connector_access_ring_partner_event_media["bridge/src/connector/access/ring-partner/event-media"]
  bridge_src_connector_access_ring_partner_index["bridge/src/connector/access/ring-partner/index"]
  bridge_src_connector_access_ring_partner_links["bridge/src/connector/access/ring-partner/links"]
  bridge_src_connector_access_ring_partner_paired_history["bridge/src/connector/access/ring-partner/paired-history"]
  bridge_src_connector_access_ring_partner_recording_history["bridge/src/connector/access/ring-partner/recording-history"]
  bridge_src_connector_access_ring_partner_snapshot["bridge/src/connector/access/ring-partner/snapshot"]
  bridge_src_connector_access_ring_partner_still_size["bridge/src/connector/access/ring-partner/still-size"]
  bridge_src_connector_clients_core_link_home_session["bridge/src/connector/clients/core-link/home-session"]
  bridge_src_connector_clients_core_link_messages_index["bridge/src/connector/clients/core-link/messages/index"]
  bridge_src_connector_clients_core_link_messages_media_request["bridge/src/connector/clients/core-link/messages/media-request"]
  bridge_src_connector_engines_normalize_index["bridge/src/connector/engines/normalize/index"]
  bridge_src_connector_engines_normalize_normalize["bridge/src/connector/engines/normalize/normalize"]
  bridge_src_connector_engines_recording_match_index["bridge/src/connector/engines/recording-match/index"]
  bridge_src_connector_engines_recording_match_recording_match["bridge/src/connector/engines/recording-match/recording-match"]
  bridge_src_connector_managers_ingest_community_reread["bridge/src/connector/managers/ingest/community-reread"]
  bridge_src_connector_managers_ingest_event_body["bridge/src/connector/managers/ingest/event-body"]
  bridge_src_connector_managers_ingest_home_view["bridge/src/connector/managers/ingest/home-view"]
  bridge_src_connector_managers_ingest_ingest["bridge/src/connector/managers/ingest/ingest"]
  bridge_src_connector_managers_ingest_paired_event["bridge/src/connector/managers/ingest/paired-event"]
  bridge_src_connector_managers_ingest_recovery["bridge/src/connector/managers/ingest/recovery"]
  bridge_src_connector_managers_ingest_rule_history["bridge/src/connector/managers/ingest/rule-history"]
  bridge_src_contract_event["bridge/src/contract/event"]
  bridge_src_contract_inquiry_tools["bridge/src/contract/inquiry-tools"]
  bridge_src_core_access_event_log_event_log["bridge/src/core/access/event-log/event-log"]
  bridge_src_core_access_event_log_index["bridge/src/core/access/event-log/index"]
  bridge_src_core_access_media_event_media["bridge/src/core/access/media/event-media"]
  bridge_src_core_access_media_index["bridge/src/core/access/media/index"]
  bridge_src_core_access_media_jpeg_size["bridge/src/core/access/media/jpeg-size"]
  bridge_src_core_access_settings_settings_store["bridge/src/core/access/settings/settings-store"]
  bridge_src_core_clients_connector_link_core_session["bridge/src/core/clients/connector-link/core-session"]
  bridge_src_core_clients_connector_link_media_transfer["bridge/src/core/clients/connector-link/media-transfer"]
  bridge_src_core_clients_delivery_delivery["bridge/src/core/clients/delivery/delivery"]
  bridge_src_core_clients_web_connection_pages["bridge/src/core/clients/web/connection-pages"]
  bridge_src_core_clients_web_media_settings["bridge/src/core/clients/web/media-settings"]
  bridge_src_core_clients_web_web["bridge/src/core/clients/web/web"]
  bridge_src_core_engines_classify_classify_engine["bridge/src/core/engines/classify/classify-engine"]
  bridge_src_core_managers_event_event_intake["bridge/src/core/managers/event/event-intake"]
  bridge_src_core_managers_event_event_manager["bridge/src/core/managers/event/event-manager"]
  bridge_src_core_managers_event_event_writer["bridge/src/core/managers/event/event-writer"]
  bridge_src_core_managers_event_recovery_facts["bridge/src/core/managers/event/recovery-facts"]
  bridge_src_core_managers_inquiry_events_read["bridge/src/core/managers/inquiry/events-read"]
  bridge_src_core_managers_inquiry_inquiry_manager["bridge/src/core/managers/inquiry/inquiry-manager"]
  bridge_src_core_managers_media_media_handoff["bridge/src/core/managers/media/media-handoff"]
  bridge_src_host_connector["bridge/src/host/connector"]
  bridge_src_host_core_service["bridge/src/host/core-service"]
  bridge_src_host_home_assembly["bridge/src/host/home-assembly"]
  bridge_src_host_partner_webhook["bridge/src/host/partner-webhook"]
  bridge_src_host_ring_home_live["bridge/src/host/ring-home.live"]
  bridge_src_utilities_config_event_rules["bridge/src/utilities/config/event-rules"]
  bridge_src_utilities_config_index["bridge/src/utilities/config/index"]
  bridge_src_utilities_query_layer_migrations_0028_recovery_batches["bridge/src/utilities/query-layer/migrations/0028-recovery-batches"]
  bridge_src_utilities_query_layer_migrations_0029_external_services["bridge/src/utilities/query-layer/migrations/0029-external-services"]
  bridge_src_utilities_query_layer_migrations_0030_push_ownership["bridge/src/utilities/query-layer/migrations/0030-push-ownership"]
  bridge_src_utilities_query_layer_migrations_core_migrations["bridge/src/utilities/query-layer/migrations/core-migrations"]
  scripts_internal_continuous_co_review_continuous_co_review_navigator["scripts/internal/continuous-co-review/continuous-co-review-navigator"]
  scripts_internal_continuous_co_review_review_authority_core["scripts/internal/continuous-co-review/review-authority-core"]
  scripts_internal_continuous_co_review_review_campaign_orchestrator["scripts/internal/continuous-co-review/review-campaign-orchestrator"]
  scripts_internal_continuous_co_review_review_signoff_evidence_gate["scripts/internal/continuous-co-review/review-signoff-evidence-gate"]
  scripts_internal_continuous_co_review_signoff_gate_wiring["scripts/internal/continuous-co-review/signoff-gate-wiring"]
  bridge_src_connector_access_outbox_store_outbox_store --> bridge_src_connector_access_outbox_store_outbox_migrations
  bridge_src_connector_access_outbox_store_outbox_store --> bridge_src_connector_access_outbox_store_pairings_in_force
  bridge_src_connector_access_outbox_store_outbox_store --> bridge_src_connector_access_outbox_store_recording_journal
  bridge_src_connector_access_ring_adapter_history_progress --> bridge_src_connector_access_ring_adapter_ring_port
  bridge_src_connector_access_ring_adapter_ring_api_adapter --> bridge_src_connector_access_ring_adapter_call_limits
  bridge_src_connector_access_ring_adapter_ring_api_adapter --> bridge_src_connector_access_ring_adapter_history_progress
  bridge_src_connector_access_ring_adapter_ring_port --> bridge_src_utilities_config_index
  bridge_src_connector_access_ring_partner_app --> bridge_src_connector_access_ring_partner_client
  bridge_src_connector_access_ring_partner_app --> bridge_src_connector_access_ring_partner_links
  bridge_src_connector_access_ring_partner_app --> bridge_src_connector_access_ring_partner_snapshot
  bridge_src_connector_access_ring_partner_client --> bridge_src_connector_access_ring_partner_snapshot
  bridge_src_connector_access_ring_partner_client --> bridge_src_connector_access_ring_adapter_index
  bridge_src_connector_access_ring_partner_client --> bridge_src_connector_access_ring_partner_recording_history
  bridge_src_connector_access_ring_partner_event_media --> bridge_src_connector_access_ring_partner_still_size
  bridge_src_connector_access_ring_partner_event_media --> bridge_src_connector_access_ring_partner_recording_history
  bridge_src_connector_access_ring_partner_event_media --> bridge_src_connector_engines_normalize_index
  bridge_src_connector_access_ring_partner_links --> bridge_src_connector_engines_normalize_index
  bridge_src_connector_access_ring_partner_paired_history --> bridge_src_connector_access_ring_partner_links
  bridge_src_connector_access_ring_partner_paired_history --> bridge_src_connector_access_ring_partner_recording_history
  bridge_src_connector_access_ring_partner_snapshot --> bridge_src_connector_access_ring_partner_still_size
  bridge_src_connector_clients_core_link_home_session --> bridge_src_connector_clients_core_link_messages_media_request
  bridge_src_connector_clients_core_link_home_session --> bridge_src_utilities_config_index
  bridge_src_connector_clients_core_link_home_session --> bridge_src_connector_clients_core_link_messages_index
  bridge_src_connector_managers_ingest_community_reread --> bridge_src_connector_access_outbox_store_index
  bridge_src_connector_managers_ingest_community_reread --> bridge_src_connector_access_ring_adapter_index
  bridge_src_connector_managers_ingest_community_reread --> bridge_src_connector_access_ring_partner_index
  bridge_src_connector_managers_ingest_community_reread --> bridge_src_utilities_config_index
  bridge_src_connector_managers_ingest_event_body --> bridge_src_connector_engines_normalize_index
  bridge_src_connector_managers_ingest_ingest --> bridge_src_connector_access_outbox_store_index
  bridge_src_connector_managers_ingest_ingest --> bridge_src_connector_access_ring_adapter_index
  bridge_src_connector_managers_ingest_ingest --> bridge_src_connector_access_ring_partner_index
  bridge_src_connector_managers_ingest_ingest --> bridge_src_connector_managers_ingest_community_reread
  bridge_src_connector_managers_ingest_ingest --> bridge_src_connector_managers_ingest_event_body
  bridge_src_connector_managers_ingest_ingest --> bridge_src_connector_managers_ingest_paired_event
  bridge_src_connector_managers_ingest_ingest --> bridge_src_connector_managers_ingest_recovery
  bridge_src_connector_managers_ingest_ingest --> bridge_src_connector_engines_normalize_index
  bridge_src_connector_managers_ingest_ingest --> bridge_src_connector_managers_ingest_home_view
  bridge_src_connector_managers_ingest_ingest --> bridge_src_connector_managers_ingest_rule_history
  bridge_src_connector_managers_ingest_paired_event --> bridge_src_connector_engines_normalize_index
  bridge_src_connector_managers_ingest_paired_event --> bridge_src_connector_access_ring_partner_index
  bridge_src_connector_managers_ingest_paired_event --> bridge_src_connector_access_ring_adapter_index
  bridge_src_connector_managers_ingest_paired_event --> bridge_src_connector_managers_ingest_home_view
  bridge_src_connector_managers_ingest_recovery --> bridge_src_connector_access_outbox_store_index
  bridge_src_connector_managers_ingest_recovery --> bridge_src_connector_access_ring_partner_index
  bridge_src_connector_managers_ingest_recovery --> bridge_src_connector_managers_ingest_event_body
  bridge_src_connector_managers_ingest_recovery --> bridge_src_connector_engines_normalize_index
  bridge_src_connector_managers_ingest_recovery --> bridge_src_connector_managers_ingest_home_view
  bridge_src_connector_managers_ingest_recovery --> bridge_src_connector_managers_ingest_paired_event
  bridge_src_connector_managers_ingest_recovery --> bridge_src_connector_managers_ingest_rule_history
  bridge_src_connector_managers_ingest_recovery --> bridge_src_utilities_config_index
  bridge_src_connector_managers_ingest_rule_history --> bridge_src_connector_access_outbox_store_index
  bridge_src_connector_managers_ingest_rule_history --> bridge_src_utilities_config_index
  bridge_src_contract_inquiry_tools --> bridge_src_contract_event
  bridge_src_core_access_settings_settings_store --> bridge_src_utilities_config_index
  bridge_src_core_clients_connector_link_core_session --> bridge_src_connector_clients_core_link_messages_index
  bridge_src_core_clients_connector_link_core_session --> bridge_src_core_clients_connector_link_media_transfer
  bridge_src_core_clients_delivery_delivery --> bridge_src_utilities_config_index
  bridge_src_core_clients_delivery_delivery --> bridge_src_core_access_event_log_index
  bridge_src_core_clients_web_web --> bridge_src_utilities_config_index
  bridge_src_core_clients_web_web --> bridge_src_core_clients_web_connection_pages
  bridge_src_core_managers_event_event_intake --> bridge_src_utilities_config_index
  bridge_src_core_managers_event_event_intake --> bridge_src_core_access_event_log_index
  bridge_src_core_managers_event_event_manager --> bridge_src_core_access_event_log_index
  bridge_src_core_managers_event_event_manager --> bridge_src_utilities_config_index
  bridge_src_core_managers_event_event_manager --> bridge_src_core_managers_event_event_writer
  bridge_src_core_managers_event_event_writer --> bridge_src_core_access_event_log_index
  bridge_src_core_managers_event_event_writer --> bridge_src_core_managers_event_event_intake
  bridge_src_core_managers_event_event_writer --> bridge_src_core_managers_event_recovery_facts
  bridge_src_core_managers_inquiry_events_read --> bridge_src_core_access_event_log_index
  bridge_src_core_managers_inquiry_inquiry_manager --> bridge_src_core_access_event_log_index
  bridge_src_core_managers_inquiry_inquiry_manager --> bridge_src_core_managers_inquiry_events_read
  bridge_src_core_managers_media_media_handoff --> bridge_src_utilities_config_index
  bridge_src_core_managers_media_media_handoff --> bridge_src_connector_clients_core_link_messages_index
  bridge_src_host_connector --> bridge_src_utilities_config_index
  bridge_src_host_connector --> bridge_src_host_home_assembly
  bridge_src_host_connector --> bridge_src_host_ring_home_live
  bridge_src_host_connector --> bridge_src_host_partner_webhook
  bridge_src_host_core_service --> bridge_src_utilities_config_index
  bridge_src_host_core_service --> bridge_src_core_access_event_log_index
  bridge_src_host_core_service --> bridge_src_core_access_media_index
  bridge_src_host_home_assembly --> bridge_src_connector_access_outbox_store_index
  bridge_src_host_home_assembly --> bridge_src_utilities_config_index
  bridge_src_host_partner_webhook --> bridge_src_connector_access_ring_partner_app
  bridge_src_host_partner_webhook --> bridge_src_connector_access_ring_partner_paired_history
  bridge_src_host_partner_webhook --> bridge_src_connector_access_ring_partner_client
  bridge_src_host_partner_webhook --> bridge_src_connector_access_ring_partner_event_media
  bridge_src_host_partner_webhook --> bridge_src_connector_access_ring_partner_links
  bridge_src_host_partner_webhook --> bridge_src_connector_access_ring_partner_index
  bridge_src_host_ring_home_live --> bridge_src_connector_access_ring_adapter_call_limits
  bridge_src_host_ring_home_live --> bridge_src_connector_access_ring_adapter_ring_api_adapter
  bridge_src_host_ring_home_live --> bridge_src_utilities_config_index
  bridge_src_host_ring_home_live --> bridge_src_host_home_assembly
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0030_push_ownership
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0029_external_services
  bridge_src_utilities_query_layer_migrations_core_migrations --> bridge_src_utilities_query_layer_migrations_0028_recovery_batches
```

## Flow Diagram

```mermaid
flowchart TD
  bridge_src_connector_access_outbox_store_index["bridge/src/connector/access/outbox-store/index"]
  bridge_src_connector_access_ring_adapter_index["bridge/src/connector/access/ring-adapter/index"]
  bridge_src_connector_access_ring_adapter_ring_api_adapter["bridge/src/connector/access/ring-adapter/ring-api-adapter"]
  bridge_src_connector_access_ring_adapter_ring_api_adapter --> bridge_src_connector_access_ring_adapter_call_limits
  bridge_src_connector_access_ring_adapter_ring_api_adapter --> bridge_src_connector_access_ring_adapter_history_progress
  bridge_src_connector_access_ring_adapter_ring_client["bridge/src/connector/access/ring-adapter/ring-client"]
  bridge_src_connector_access_ring_adapter_ring_mapping["bridge/src/connector/access/ring-adapter/ring-mapping"]
  bridge_src_connector_access_ring_partner_app["bridge/src/connector/access/ring-partner/app"]
  bridge_src_connector_access_ring_partner_app --> bridge_src_connector_access_ring_partner_client
  bridge_src_connector_access_ring_partner_app --> bridge_src_connector_access_ring_partner_links
  bridge_src_connector_access_ring_partner_app --> bridge_src_connector_access_ring_partner_snapshot
  bridge_src_connector_access_ring_partner_client["bridge/src/connector/access/ring-partner/client"]
  bridge_src_connector_access_ring_partner_client --> bridge_src_connector_access_ring_partner_snapshot
  bridge_src_connector_access_ring_partner_client --> bridge_src_connector_access_ring_adapter_index
  bridge_src_connector_access_ring_partner_client --> bridge_src_connector_access_ring_partner_recording_history
  bridge_src_connector_access_ring_partner_index["bridge/src/connector/access/ring-partner/index"]
  bridge_src_connector_clients_core_link_messages_index["bridge/src/connector/clients/core-link/messages/index"]
  bridge_src_connector_engines_normalize_index["bridge/src/connector/engines/normalize/index"]
  bridge_src_connector_engines_recording_match_index["bridge/src/connector/engines/recording-match/index"]
  bridge_src_core_access_event_log_index["bridge/src/core/access/event-log/index"]
  bridge_src_core_access_media_index["bridge/src/core/access/media/index"]
  bridge_src_utilities_config_index["bridge/src/utilities/config/index"]
```

## Omissions

- none

## Local View Hints

- specs\001-ring-mcp-bridge\iterations\005\review-diagrams.md
