# Iteration 004 mechanical checks · 18 December 2026

This is the implementer's evidence for RV. Keep the [original scan](mechanical-findings.json)
intact. The scanner identified 96 possible unused WebSocket fields across 14 files.
The table groups consecutive IDs with the same consumer or contract. It distinguishes
schema checks from use by business logic. No field has been removed or suppressed.

## Consumer checks

| IDs (mf-) | Fields | Consumer and reason to retain |
| --- | --- | --- |
| 001 | source_mode | ExecuteArm checks the observed mode before applying a transition. |
| 002 | bypass | The arm command schema requires an empty array. A nonempty request fails validation. There is deliberately no bypass execution path. |
| 003–005 | device_id, source_on, auto_off_at | ExecuteLight selects the device, checks its source state and parses the optional deadline. |
| 006 | as_of | CoreSession parses the result and EventManager stores its reported time separately from receipt time. |
| 007–010 | keyNotEnrolled, keyRevoked, versionNotAccepted, challengeFailed | The close handler in HomeSession branches on these named constants. |
| 011 | request_id | HomeSession echoes the identifier in the refresh reply. |
| 012–013 | kind, hasSound | HomeMedia forwards the parsed request. The event-media adapter selects frame or clip and the sound policy. |
| 014–018 | fresh, cacheOnly, maxAge, count, seconds | The direct capture adapter decides cache eligibility, burst length and clip duration. |
| 019–021 | to, phase, page | Direct history bounds timestamps and selects the camera or alarm page. |
| 022 | read | HomeMedia destructures the validated direct request and passes the read to the adapter. |
| 023–027 | proof, clientId, code, signature, payload | Partner operations uses these in the confirmation form, token exchange or webhook forwarding path. |
| 028–029 | id, operation | HomePartner passes the operation to its handler and correlates the reply by ID. |
| 030–034 | table, key, values, updated_at, onConflict | Cursor upsert supplies the SQL statement builder with key columns and conflict strategy. The timestamp is a bound column value. |
| 035–038 | table, values, created_at, onConflict | The subscription upsert uses the same builder and binds the creation time. |
| 039–045 | received_at, power_mode, online, state, as_of, room, data | Home message test fixtures exercise eventSchema.safeParse with optional device and event data. |
| 046–050 | control_actions, key_id, connector_version, signature, public_key | CoreSession negotiates capabilities, selects the key and version, verifies the challenge and parses the enrollment key. |
| 051–059 | time_zone, alarm_mode, ownership, battery_pct, battery_low, power_mode, online, locations, devices | The incoming inventory mapper projects both arrays and their location and device metadata. |
| 060–061 | occurred_at, received_at | The event mapper parses the two times separately from core arrival. |
| 062–068 | ring_session, outbox_depth, event_backlog, count, oldest_age_ms, inventory_owed_after, last_ring_event_at | The heartbeat mapper, EventManager and health engine consume session, backlog, inventory and event timing. |
| 069 | error_counts | The heartbeat mapper copies the counters to the intake object. Both tested link schemas require the counters even when empty. Further dashboard use was not established. |
| 070 | id | The media history schema validates the entry ID. The current inquiry result omits it. Both tested receivers reject a history reply without the identifier. |
| 071–074 | at, kind, summary, device_id | The history manager returns the time, category, summary and optional device for each entry. |
| 075–077 | offset_ms, duration, hasSound | Media handoff checks sound and clip duration and projects frame offsets. |
| 078–079 | entries, next | The history manager maps the entries, rejects a repeated page token and constructs the next cursor. |
| 080–082 | code, captureStarted, cachedAt | The media tool distinguishes unavailable outcomes and checks capture and cache metadata. |
| 083 | offset | Media transfer rejects a mismatched chunk position before writing bytes. |
| 084–087 | status, accountLabel, id, result | PartnerCalls correlates a reply and Ring ingress checks the status and account label. |
| 088 | shut | LinkConnection calls the wire close callback with code and reason. |
| 089–095 | version, name, statements, sqlite, tsql, version, name | The migration runner matches version and name and selects statements by dialect. Migration tests check both SQL shapes. |
| 096 | sub_id | The subscription store test matches the returned subscription identifier. |

## Offline contract checks

On 18 December a local Node probe ran 14 assertions. It loaded the current TypeScript
schemas and the same two receiver schemas from baseline `77cf043` through Git. No
credentials, external services or real commands were involved.

- **mf-002** — A synthetic arm payload validated with an empty bypass list. A nonempty
  list failed. Nothing was dispatched.
- **mf-069** — For each receiver, a heartbeat without counters or with a negative
  counter failed. A count of two survived parsing and the intake mapping. The
  connector constructs the map from the counters in Ingest.
- **mf-070** — For each receiver, a direct history reply failed when the entry ID
  was absent or empty and succeeded with a nonempty ID. The public inquiry projection
  omits this ID. The trace says nothing about the missing live event in V03.

Retain the two required fields for compatibility under FR-046. These checks cover
the baseline and current schemas, not every deployed version. The table accounts
for all 96 IDs exactly once. The original findings remain available for independent
review. This evidence does not grant a waiver or close RV.
