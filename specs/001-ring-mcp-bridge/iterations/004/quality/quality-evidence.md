# Quality Evidence: Iteration 004

**Profile Ref**: `quality-profile.custom-composition.v1`
**Preset Refs**: Bounded custom composition. The [iteration plan](../plan.md#quality-and-release-gates) adds explicit concurrency, resilience and recovery checks to the resolver baseline.
**Findings Ref**: `specs/001-ring-mcp-bridge/iterations/004/quality/mechanical-findings.json`
**Reviewed By**: Codex, closeout evidence reconciliation pending independent sign-off
**Reviewed At**: 2026-12-16

The [hardening gate](hardening-gate.md) records the signed-off pre-implementation design review. The matrix below tracks checks to run during implementation.

## Gate Matrix

| Gate | Requirement | Evidence Source | Status | Exception |
| --- | --- | --- | --- | --- |
| `dead-field` | mechanical quality bar, unused-state hygiene | `specs/001-ring-mcp-bridge/iterations/004/quality/mechanical-findings.json` | 96 signals mapped in [field triage](field-triage.md), independent check pending | `—` |
| `anti-pattern` | mechanical quality bar, deterministic anti-pattern scan | `specs/001-ring-mcp-bridge/iterations/004/quality/mechanical-findings.json` | No findings reported | `—` |
| `test-integrity` | mechanical quality bar, assertion-driven tests | `specs/001-ring-mcp-bridge/iterations/004/quality/mechanical-findings.json` | No findings reported | `—` |
| `stack-tooling-evidence` | stack tooling evidence | `specs/001-ring-mcp-bridge/iterations/004/quality/quality-evidence.md` | SQL Server and SQLite passed locally on 18 December | `—` |
| `quality-lens-review` | quality-lens review | `specs/001-ring-mcp-bridge/iterations/004/quality/quality-evidence.md` | Open, see RV and V03 | `—` |

## V04 · Global stream and recorded-clip boundaries

On 7 December 2026 the two Vitest suites passed 26 tests using loopback HTTP, synthetic clients and an in-process connector. Four clients held 16 streams each across both protocol eras. A fifth client received HTTP 429 until a reader disconnected, after which the modern listen request received HTTP 200. Both recorded and live clip replies with eight keyframes round-tripped byte-for-byte at 33,554,432 bytes. At 33,554,433 bytes each returned MEDIA_TOO_LARGE. [Endpoint regression](../../../../../bridge/test/mcp-endpoint/events.test.ts) · [Transfer regression](../../../../../bridge/test/link/direct-media-size.test.ts)

## V05 · Carried advisory checks

All three cases reproduced on 7 December 2026 with synthetic fixtures. A persisted event with an unavailable device label produced zero webhook deliveries after all retry delays. A cap-only camera edit persisted the new value but created no second owner audit row. The signed-in owner submitted a valid form for 32 configured receivers and received HTTP 413. These failing assertions cover FR-010, FR-035 and FR-039 respectively. RW owns the corrections and reruns.

### RW · Delivery and camera permissions

Commit `b687721` preserves the three failing tests. With the fixes applied, the authorized event reached the webhook and stream once each after the optional label retries ran out. The SQLite audit recorded the battery cap changing from 6 to 7 and recorded no duplicate when 7 was saved again. The signed-in owner's camera form saved all 32 receiver selections. The camera endpoint still rejected a body over 256 KiB with HTTP 413. These checks used a fake clock, synthetic events and a local test server.

## C01 · First interactive Arm Away milestone

On 7 December 2026 a read-scoped MCP client signed in through the test issuer, discovered the tools and prepared Arm Away for its synthetic owned household. Preparation made zero alarm calls. The home had enrolled over the loopback WebSocket, proved its connector key and advertised Arm Away. Two concurrent confirmations of the same token produced one successful result, one confirmation refusal and one call to the fake Ring adapter. The core command record contained the returned command ID, household, action and outcome. [Integration test](../../../../../bridge/test/host/interactive-arm.test.ts)

C01 remains in progress. The first milestone covered interactive Arm Away with no bypass.

## C01 · Simulated Arm Home and owner approval

On 7 December 2026 the loopback client confirmed Arm Home from Disarmed for one owned household. An Away to Home request for a second owned household required the owner to sign in afresh on the bridge and submit a decision for that request. Opening the page sent nothing. An incorrect form token and a submission for a different request were refused. Two concurrent confirmations after approval produced one fake Arm Home call. The [MCP integration test](../../../../../bridge/test/host/interactive-arm.test.ts) covers automatic Away to Home taking the owner-confirmation path and a connector that advertises only Arm Away.

The [owner decision tests](../../../../../bridge/test/core-access/arm-owner-decision.test.ts) cover a different owner, decline, the two-minute expiry and a source mode that changes and later returns. The [connector test](../../../../../bridge/src/connector/managers/execute/execute-arm.test.ts) changes the mode after the core decision and before the fake adapter call. The connector reports `not_done` and sends nothing. Built-in camera lights, late-result reconciliation, automatic arming from Disarmed and live device acceptance remain open. The live Ring adapter advertises neither arm action.

## C01 · Simulated built-in camera light and restart

On 7 December 2026 a read-only client received ACTION_DISABLED. A client that signed in with explicit control consent prepared a timed light request on the enrolled simulated home. The preview named the camera, household and duration. Confirming once produced one adapter call and an absolute switch-off time. A replay and a request naming the wrong household produced no additional call. [Authenticated MCP test](../../../../../bridge/test/host/interactive-arm.test.ts)

The connector refused a stand-alone light and a doorbell without a reported built-in light. The timer test closed and reopened the home SQLite file four seconds into a ten-second timer. The fake light stayed on until the original deadline, then switched off once and produced one queued `light.auto_off` event. An explicit Off cancelled the next timer and preserved a subsequent external On. The production Ring actuator remains disconnected. C01 still owes late-result reconciliation and the published control schemas. [Connector restart test](../../../../../bridge/src/connector/managers/execute/execute-light.test.ts)

## C01 · Late command outcomes and public schemas

On 7 December 2026 the fake-clock test held an Arm reply across the 60-second deadline. At 59,999 ms the request was still pending. At 60,000 ms it returned TIMEOUT and preserved the original command ID. Replaying the confirmation produced no second send. The authenticated loopback test disconnected an enrolled home while its simulated Arm call was in progress. The client received HOME_OFFLINE with an unknown outcome and its command ID. After reconnecting, the home delivered the completed result under that ID. The core retained the original unknown, appended the separately timed result and left the observed Disarmed mode untouched. [Deadline test](../../../../../bridge/test/core-access/arm-owner-decision.test.ts) · [Reconnect and discovery tests](../../../../../bridge/test/host/interactive-arm.test.ts)

A duplicate or contradictory reply, unknown command ID and different enrolled key added no audit or event entry. A matching receipt created one household event and one event audit entry. The [receipt test](../../../../../bridge/src/core/managers/event/event-path.test.ts) checks the command timestamp, connector timestamp, core receipt time and household observation independently. The [published control schemas](../../../contracts/iteration-004-controls.schema.json) cover both MCP tools. Automatic Arm notice shapes were checked against synthetic examples. C02 owns their runtime implementation. [Contract tests](../../../../../bridge/test/contract/control-contract.test.ts)

## C01 · Loss of authority before dispatch

On 10 December 2026 the signed-in test client confirmed an Arm Away command for its simulated owned home. The test revoked its OAuth grant after the core claimed the command and before dispatch over the home link. At `b357ed2` the fake alarm received one call. With the dispatch-time grant check, the fake alarm received zero calls, the core recorded `not_done`, and the revoked bearer received HTTP 401 on its next request.

In a separate run the core gave up its lease at the same point. The signed-in client received `not_done`, the core stored that outcome, and the fake alarm received zero calls. Both cases used the enrolled loopback connector. [Dispatch regression tests](../../../../../bridge/test/host/interactive-arm.test.ts)

## C01 · Connector compatibility

On 10 December 2026 one authenticated MCP client prepared Arm Away on a simulated home and kept its connection while a replacement connector enrolled. The replacement sent the hello shape used at `77cf043`, which omits `control_actions`. The client read the replacement's Home mode through `get_overview`. Discovery omitted `prepare_action` and `confirm_action`. Direct calls to both returned tool-not-found, including confirmation with the token issued before the change. The core recorded zero commands, dispatched none to the replacement, and the original fake alarm received zero calls. This exercises the earlier wire format with the current simulator. [Compatibility regression](../../../../../bridge/test/host/interactive-arm.test.ts)

## C01 · Hybrid connector writes

On 12 December 2026, simulated panels accepted the Home and Away commands without a sensor bypass. An interrupted panel observation released the listener after one write. A mocked HTTPS transport returned 429, 504 and a lost reply in separate runs. Each made one request. The connector passed 429 to the shared backoff logic. A timer whose acknowledgement was lost survived reopening SQLite without a second light command. Both controls defaulted to disabled and the connector exposed only the configured handlers.

The full Vitest run passed 1,806 tests and skipped 199. After moving light dispatch outside the precheck error handler, 139 focused tests passed across eight files, including authenticated MCP and connector tests. TypeScript and dependency checks passed. These tests used simulated devices. Physical alarm and light operation remain unverified.

[Panel observation](../../../../../bridge/src/connector/access/ring-adapter/arm-panel.test.ts) · [Light transport](../../../../../bridge/src/connector/access/ring-adapter/camera-light-write.test.ts) · [Timer recovery](../../../../../bridge/src/connector/managers/execute/execute-light.test.ts)

## C01 · Acceptance reconciliation

On 12 December 2026 the [connector check](../../../../../bridge/src/connector/managers/execute/execute-arm.test.ts) changed the household from owned to shared during the contact check while retaining the expected alarm mode. The result was `not_done` with zero simulated alarm calls. A separate case changed only the source mode and also refused dispatch.

The [public contract check](../../../../../bridge/test/contract/public-contract.test.ts) resolved both input and both reply references from the [004 schema index](../../../contracts/iteration-004-controls.schema.json) and compared the targets with the generated definitions. The [control examples](../../../../../bridge/test/contract/control-contract.test.ts) cover legacy and explicit automatic requests, the private owner link, confirmation, and notice outcomes. A separate local JSON Schema 2020-12 structural check against the published files accepted six valid examples and rejected an invalid execution mode and a missing outcome notice. Format validation was disabled in that separate check.

The full suite passed 1,809 tests with 199 skipped. The earlier C01 entries chronicle intermediate milestones. The hybrid connector and late-result checks above complete the simulated C01 scope. C02 owns automatic execution and notice delivery. Live controls require separate owner authorization.

## C02 · Automatic arming and agent-mediated notices

On 12 December 2026 Alon directed that “RingMCP should provide the mechanism, other agents and services can hook to it to get the result”. The bridge uses its authenticated event stream, signed webhooks and per-household history. A mediator chooses the final notification channel. Both events identify the command, action and household. The command row records execution mode, both attempt times and results, and the separate command outcome. The implementation allows two seconds per notice and counts a 2xx from any eligible webhook as acceptance. Stream delivery alone remains unconfirmed.

The [delivery test](../../../../../bridge/src/core/clients/delivery/delivery.test.ts) exercised multiple mediator subscriptions, one revoked client, a refusing webhook, a successful webhook and a stream listener. The [command tests](../../../../../bridge/test/core-access/arm-owner-decision.test.ts) covered failed advance and outcome notices independently and together, a slow mediator, rate limiting, loss of authorization, a source mode change and a 60-second command timeout. The first red run reproduced four missing behaviors before implementation.

The [authenticated loopback test](../../../../../bridge/test/host/interactive-arm.test.ts) exercised read, media and control credentials separately. Ordinary prepare sent nothing. Explicit automatic Arm Home from Disarmed issued one simulated command per request. Shared-home requests and agent-only Away to Home confirmation were refused. A read client retrieved both notices by command ID. The private owner page authorized one Away to Home change despite two simultaneous confirmations.

The final Vitest run passed 1,815 tests with 203 skipped. TypeScript, lint on changed files and dependency checks passed. C02 remains in progress for the separately verifiable in-client owner response where supported. The bridge currently uses private-page approval. Physical devices, live mediators and production SQL were outside this simulated run.

## C02 · Client-assisted Away to Home confirmation

On 13 December 2026 the authenticated [SDK loopback test](../../../../../bridge/test/host/interactive-arm.test.ts) used the 2.4.0 MCP client pinned to 2026-07-28, a synthetic identity provider and a simulated home. Before the change the client received zero URL prompts. With URL elicitation enabled, accepting the prompt alone returned the same pending request. Declining produced HUMAN_DECLINED and zero calls. A fresh owner session approved the named household and transition on the private bridge page. The SDK resumed the original call and the simulated home received one Arm Home command.

The [manager tests](../../../../../bridge/test/core-access/arm-owner-decision.test.ts) refused altered state, a different household, a changed execution mode, a changed source mode and reuse after consumption. An early response retained the signed token and original expiry. The bridge verifies the independent owner decision on the server. The MCP response alone conveys no approval authority. [MCP URL elicitation semantics](https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation)

The full run passed 1,816 tests with 203 skipped. TypeScript, changed-file lint and dependency rules passed. This completes C02's simulated client check. The proof covers client-assisted navigation and verified private-page submission. Native approval in ChatGPT, Claude or Dot and physical alarm operation remain unverified. D01 separately covers protected PIN input.

## D01 · Protected sign-in and PIN feasibility, 13 December 2026

**Dot verdict for typed and spoken input — inconclusive.** No Dot app appeared in the available desktop inventory and the browser host was unavailable. No instrumented Dot session exposed its actual model input, MCP arguments, logs or transcript. No microphone, real credential or Ring device was used.

- Fresh sign-in passed with the [synthetic issuer](../../../../../bridge/test/support/entra-stand-in.test.ts). The bridge accepted the configured owner with auth_time and refused a different account in the same tenant. The issuer and logging suites passed 27 tests. This proves the bridge component only.
- Run `node --test bridge/dev/protected-input-check.ts` for the [four negative controls](../../../../../bridge/dev/protected-input-check.ts). All passed. Each run generates digits in memory and constructs an English digit-word transcription. Both samples were visible in simulated ordinary transcripts and model inputs. Adding either as an extra PIN field exposed it in serialized MCP arguments before both control schemas rejected it. The structured logger retained the fixture request ID and omitted the unexpected field. This check covers neither arbitrary error text nor client logs.
- Keep hands-free Disarm pending. C03 must use the private owner page with fresh authentication and explicit approval. Ordinary chat, dictated text and MCP arguments are unsuitable for PIN entry. Revisit with a protected client test session, verifying the same owner and inspecting all four surfaces separately for each input method. Never use a real PIN in this probe.

## D02 · Discovery measurements, 13 December 2026

### LOW delivery work and latency (seed 7, SC-001 and SC-011)

The [sensor burst test](../../../../../bridge/test/host/event-path.test.ts) runs 32 batches of ten eligible LOW motions followed by a HIGH doorbell press. Two signed webhook subscriptions use in-memory SQLite and an in-process callback. Each run checks the exact event set for each client. Reproduce with `node node_modules/vitest/vitest.mjs run bridge/test/host/event-path.test.ts -t "sensor bursts" --reporter=verbose`.

| LOW subscribers | HIGH p95 ms | LOW p95 ms | Webhook posts | Body bytes | Process CPU ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0 | 14.30 | — | 64 | 19,594 | 374 |
| 1 | 10.79 | 12.99 | 384 | 114,337 | 452 |
| 2 | 7.09 | 10.38 | 704 | 209,080 | 359 |

All three runs made 352 device-label lookups and 640 LOW preference checks. Each additional subscriber added 320 posts and 94,743 body bytes. The default case still pays for preference checks. Process CPU includes runtime noise and the fixed run order can favor warm caches. The timings measure stored event to callback invocation, excluding ingestion, external network, headers and client display. They were below 500 ms locally. These samples cannot establish the full SC-001 path or price Azure SQL and egress against the SC-011 monthly ceiling. Keep the current path and compare actual bill and field timing in V02 before estimating an optimization.

### Signed download destinations (seed 8)

[Ring Partner API documentation](https://developer.amazon.com/docs/ring/api-documentation.html) describes a temporary signed redirect from the media API. The API origin api.amazonvision.com is distinct from the redirect destination. The [23 November pilot](../../../research.md) records a regional redirect and successful JPEG and MP4 downloads after a compatibility correction. It does not identify a complete set of destination names.

The [redirect fixtures](../../../../../bridge/test/ring-pilot.test.ts) exercise a regional download host under prod.phoenix.devices.amazon.dev and synthetic subdomains of cloudfront.net, amazonaws.com, amazonvision.com and ring.com. Each returns both formats without forwarding the account credential. The regional lookalike is refused. These are compatibility tests. No test host is promoted to a verified production endpoint. The real distribution and bucket inventory remains incomplete. Keep the current policy until a future authorized sample covers snapshot, recorded photo and clip across the supported regions. Retain only the sanitized destination family and outcome, excluding signed URLs, paths, queries and credentials. Estimate any narrowing separately.

### Owner playback and receiver allowance (seed 9)

The [allowance test](../../../../../bridge/test/host/playback-allowance.test.ts) uses the shared download handler, a real rolling limiter at the default 600 per hour, fake time, synthetic identity and clip bytes. With no owner traffic the receiver can fetch 600 times. One full owner GET (200) leaves 599. One full GET and one or nine single-byte range requests (206) leave 598 or 590 respectively. In each case the next receiver GET returns 429 with 3,600 seconds to retry and a different receiver still gets 200.

Each HTTP request for a seek consumes one slot. A browser may satisfy a seek from its buffer. This measures request accounting only. The workload that would exhaust the allowance in normal use is unknown. Keep shared limits for now and use separately attributed owner and receiver activity to assess any real contention before estimating a split.

## C03 · Protected Disarm on the private page, 13 December 2026

The [control manager checks](../../../../../bridge/test/core-access/disarm.test.ts) started red before the policy existed. The [authenticated MCP scenario](../../../../../bridge/test/host/interactive-arm.test.ts) uses an in-process identity provider, webhook-free simulated home and generated credentials. Preparation requires control scope, a modern URL-capable client, a capable connector, a configured PIN and an enabled owned household. All-in-one has no Disarm policy. The connector switch is independent and defaults off. Automatic Disarm is refused.

- GET only prompts. A fresh same-owner session reviews the requesting connection, household, consequence and countdown. Cross-origin, stale, missing or forged form credentials fail. The host test approves once, rejects resubmission and verifies one simulated command after MCP resume. Five subsequent bad PIN submissions produce one HIGH security.disarm_locked event and no further command. No real alarm or monitoring service was contacted.
- The [policy](../../../../../bridge/src/core/managers/control/disarm-policy.ts) uses asynchronous Node scrypt with N=131072, r=8, p=1, a new 16-byte salt and a 32-byte result compared with timingSafeEqual. Secrets holds only the verifier and parameters under pin-hash. A single SQL setting holds the owner, revision, policy generation, enabled homes, counter and lock expiry. An unpredictable per-process binding cancels pending requests on restart. Retrying an expired, revoked or stale request cannot execute it. A correct try resets the count. A fifth error locks for 15 minutes and the first error after expiry leaves four attempts. The PIN is absent from captured core log lines and MCP results.
- The owner chooses 6–8 digits on the private page. Replacing the PIN disables Disarm across all households pending explicit re-enablement. The [runbook](../../../../../infra/README.md#optional-private-disarm) documents the required scoped Key Vault permission. No cloud permissions have changed. The optional live integration, SQL Server matrix and Dot input remain unverified.
- The published schema check initially rejected any change inside an anyOf. A failing regression preceded recursive comparison of fixed-position variants. Added action values now follow the existing additive enum rule, while removed alternatives, fields and values still fail. The full Vitest run passed 1,830 with 204 skipped. The added stale sign-in and log assertions then passed in the targeted host rerun. TypeScript, ESLint and dependency checks passed.

### U01 — owner access and activity, 13 December 2026

SQLite and fake-provider tests cover persisted control restrictions, revocation and rejection of the old token, fresh authentication and typed confirmation for risky changes, and server paging across tied timestamps. Activity distinguishes notice acceptance from the outcome and a later observation. A01 owns the integrity and secondary copy of audit entries. Browser checks across the three layouts and both themes passed (156). Vitest passed 1,833 with 206 skipped. TypeScript, changed-file ESLint and dependency checks passed. No live device actions.

## V02 · Field observations, 13 December 2026

### T061 · November charges

The paid Azure billing profile invoice issued 9 December covers 1–30 November. Across all eight pages of subscription usage details for that period, all 125 rows for the bridge resource group matched the invoice ID. Their cost in billing currency totaled USD 12.00564701272 before tax, agreeing with Cost Management daily PreTaxCost to six decimal places. The [deployment record](../../001/state.md) and the 18 usage dates agree on 13–30 November inclusive. **USD 12.01 was below the USD 30 ceiling for this partial month** (SC-011). This comparison excludes unrelated subscriptions and charges and makes no full-month projection.

### T056 · Alert delivery

The [19 November outage](../../../tasks-iteration-002.md#phase-6-the-alert-rule-and-the-listen-stream-option-b-step-5) started at 21:21:13 UTC. Azure fired at 21:33:31 and triggered actions at 21:33:32. The phone's notification timestamps corroborate both owner-confirmed SMS messages for this rule. The fired SMS arrived at 21:33:37, **12 min 24 s after the stop**, within SC-010's 15 minutes. The resolved SMS arrived at 21:49:39, six seconds after resolution.

The configured mailbox contained the Azure Monitor address verification at 21:16:11 UTC. Searches for the rule name and display name from 18 November onward and the Azure sender around the outage found no corresponding fired or resolved email. Actual email delivery remains unverified (FR-043). No new outage or test message was initiated.

### T049 · ChatGPT webhook timing

In the seven-day window below, the core logged 837 ChatGPT webhook attempts, including 833 HTTP 200 responses, two refusals and two failures. The private pilot journal holds the accepted samples. The [delivery log](../../../../../bridge/src/core/clients/delivery/delivery.ts) measures elapsed time from the stored event occurrence to HTTP acceptance. The table uses nearest-rank percentiles and groups by the [identifier suffix](../../../../../bridge/src/connector/engines/normalize/normalize.ts) or shape. Priority was absent from the log.

| Logged identifier | Accepted rows | p95 (ms) | Maximum (ms) | Over 10 s | Over 30 s |
| --- | ---: | ---: | ---: | ---: | ---: |
| Doorbell suffix | 1 | 1,104 | 1,104 | 0 | 0 |
| Motion suffix | 123 | 1,786 | 7,367 | 0 | 0 |
| Masked | 697 | 11,608 | 17,622 | 44 | 0 |
| UUID | 12 | 120,883 | 120,883 | 1 | 1 |

The 136 visible IDs were distinct. Masked rows cannot be deduplicated or assigned to a priority. These observations cannot establish SC-001 by priority.

**6 December outlier, investigated 14 December.** The first attempt succeeded at 16:44:40.571 UTC with a measured delay of 120,883 ms. Subtracting that delay gives 16:42:39.688. Subtracting the offline durations from the next three health sample times gives 16:42:39.691, .691 and .690. All four calculations use application timestamps and agree within 3 ms.

The [health engine](../../../../../bridge/src/core/engines/health/health-engine.ts) waits two minutes before declaring the home offline. The [event manager](../../../../../bridge/src/core/managers/event/event-manager.ts) dates that event from the last sign of life. This explains how the detection window could contribute to the measured delay. The callback log omits the event kind, so the association remains provisional. Keep the full 120,883 ms in the sample. The remaining 883 ms cannot be attributed to bridge processing alone.

The [local event-path test](../../../../../bridge/test/host/event-path.test.ts) measured 6.92 ms p95 from simulated receipt to webhook invocation across 24 presses with two stream readers, below 500 ms. All seven event-path tests passed. The deployed callback records lack a separate bridge receipt timestamp. Ten paired owner-visible timings and the corresponding field bridge p95 remain open.

### T061 · Soak and clocks

For the unique bridge App Service in the deployment resource group, 10,085 AppServiceConsoleLogs bridge_health_sample records fall within the seven days starting 2026-11-30 21:27:34 UTC. The first was 1.593 seconds after the start and the last 5.628 seconds before the end. The maximum interval was 92.909 seconds. No sample reported Ring session lost. On 6 December, 16:45–16:47 UTC, three samples reported the home offline, up to 284.945 seconds. At 16:48 UTC the session was unavailable. All other session samples were OK. On 14 December the owner answered yes when asked about manually signing the bridge back in during this window and reported that it now works well. This week does not establish SC-003. The sign-in time and its relationship to the interruption are unknown.

**SC-003 passed for 7–14 December 2026.** The owner confirmed on 14 December that the bridge needed no manual Ring sign-in during the seven days from 7 December 21:27:34 UTC to 14 December 21:27:34 UTC, end exclusive. The private pilot journal records the confirmation. This also satisfies the unattended operation requirement in FR-042. Reconnect timing and catch-up remain separate checks.

The application recorded 10,077 health samples. Of these, 10,072 reported an OK Ring session and five reported unavailable on 11 December between 17:37 and 17:43 UTC. None reported a lost session or an offline home. Three gaps exceeded two minutes, with a maximum of 129.045 seconds. At 21:39:02 UTC on 14 December the cached health reading showed the home connected, Ring session, database and push OK, and zero queued events.

On 13 December three interleaved read-only measurements compared UTC milliseconds from the trusted VM via SSH with the HTTP Date of the deployed core liveness endpoint. Subtracting the local request intervals and allowing one second of HTTP quantization gave an intersection of −269 to +424 ms (VM minus HTTPS). This bounds current host versus HTTP clock offset only. A front end can supply Date. No simultaneous application timestamps from the end of the soak were available.

At this check the two-client restart had not yet occurred. See the 16 December V03 results below.

### V02 and V03 · Dot user acceptance, 15 December 2026

The owner supplied a redacted report from Albert, the ChatGPT Dot client. It combines new reads on 15 December with observations from 18 November onward. The deployed revision was not established. These observations do not verify the unreleased client upgrade.

| Check | Client evidence | Assessment |
| --- | --- | --- |
| Status and freshness (FR-001, FR-002, FR-005, FR-006) | Both connections returned the same cached, non-stale snapshot. Home link, Ring session, database and upstream push were healthy with zero backlog. Prior inventory and individual sensor reads worked. | Pass for these reads. The two connections shared a snapshot. Individual tool attribution and stale behavior remain unverified. |
| Push (FR-009, FR-010, FR-012) | Four person callbacks and one HIGH doorbell reached Dot directly on 18 November. Only the doorbell retained its priority. | Direct receipt demonstrated. The synthetic probe, independent phone alerts, email and pulls are excluded. Grouped or suppressed chat messages do not establish lost callbacks. |
| Timing (T049, SC-001) | Five direct receipts lack receipt times. Three later chat examples include workflow time or lack an exact event match. No owner stopwatch samples were supplied. | **0 of 10 paired samples**. Neither priority ceiling, the HIGH p95 goal nor field bridge p95 can be scored. The existing HTTP timings remain separate. |
| Continuity (FR-011, FR-042, SC-002, SC-003) | The reported 6 December link interruption and 11 December upstream unavailability agree with the two soak records. A historical event query succeeded. | The 7–14 December no-login pass stands. Earlier client authorization prompts concern a different session. Reconnect duration after service restoration, completeness, duplicates and order remain unverified. Neither real client completed V03 in this report. |
| History (FR-004) | Four of five simultaneous reads returned a retryable busy result. All four succeeded serially and all four had another page. One historical mode change could not be matched. | Partial reads only. Follow the same range and filters to the last page before concluding a row is missing. The [history contract](../../../contracts/mcp-tools.md#get_history-iteration-003) does not guarantee a Ring actor or input method. Never infer identity from an unmatched email. |
| Media (FR-014, FR-016, FR-018, FR-020) | Authorized exact-event JPEGs worked. A clip returned protected playback information and keyframes. Native MP4 attachment failed. Earlier discovery, grant and reconnect issues were distinct. | Successful stills and clip resolution only. An event can lack a frame. Native attachment is outside FR-018. The report cannot establish that any grant refusal was erroneous. |

**Location follow-up (FR-036).** The November HIGH example occurred one second before the acceptance time in [DRIFT-002-19](../../002/drift-log.md). That incident involved a shared location before filtering was corrected. The timestamps are consistent but there is no shared event ID in this report. Treat it as a probable historical match. A current routing failure has not been demonstrated. Verify a fresh authorized callback against its permitted location if the symptom recurs.

**Timing context.** Dot measured 2.38 and 2.26 seconds for Alarm health and overview, 2.55 and 2.22 seconds for Media, and 1.05–1.22 seconds per serial history retry. These are tool round trips. See [DRIFT-004-09](../drift-log.md) for the outer error classification.

**Local checks.** On 15 December, 191 tests passed across seven files on the bridge tree at `a41fffe` (unchanged from `fdee58c`). The paired-camera host test verified a retryable busy response during a photo transfer and successful history after release. Other suites covered direct history, the Ring adapter, priority policy, inquiry, event management and delivery. These tests did not exercise Dot's outer error mapping or reproduce five concurrent reads through Dot.

**Disposition.** The client accepts daily reads and supplemental alerts. V02 and RV remain open. At that point the V03 restart was still pending. For T049, pair each real occurrence and actual priority with webhook outcome and first visible Dot time or an observed miss in the private journal. Record any independently timestamped callback receipt separately. Keep field processing time separate from every external hop. Email receipt and the original clock comparison remain open.

### V02 addendum · Direct LOW trigger receipt, 15 December 2026

Albert reported one real LOW camera motion callback with an independent Dot trigger timestamp. The event occurred after the initial report. Dot issued no motion alert and Albert changed no settings. Exact times are in the private pilot journal.

| Interval | Observed difference |
| --- | ---: |
| Ring occurrence to home connector receipt | 2,945 ms |
| Home connector receipt to Dot trigger receipt | 2,722 ms |
| Ring occurrence to Dot trigger receipt | **5,667 ms** |
| Ring occurrence to core logging HTTP 200 | 6,031 ms |

The three-minute Azure console log window contained one ChatGPT webhook attempt, accepted on the first try. Subtracting the logged delay from the application timestamp reproduced the reported occurrence to the millisecond. This is a strong time match without a common event ID. The log did not expose priority or the dispatch reason. The 364 ms difference between Dot receipt and the logged acknowledgment crosses clocks and cannot isolate network or processing time.

This demonstrates a timed LOW receipt. It contributes no qualifying HIGH or MEDIUM sample to T049 or SC-001. The connector-to-Dot interval includes several stages. No owner-visible timing or isolated bridge duration was measured. See [DRIFT-004-10](../drift-log.md) for the discrepancy in the published tool descriptions.

### V02 · Natural HIGH and MEDIUM receipt collection, 15 December 2026

Albert reports that the existing Dot monitor now records the Ring event ID, occurrence time, home connector receipt and independent Dot trigger receipt for up to **10 distinct live events per priority through 29 December 2026**. The monitor excludes LOW and replayed events. No test events were generated and no Ring settings, subscriptions or alert rules changed. This update describes collection only. It supplied no HIGH or MEDIUM timing rows.

**Latency (SC-001).** For each priority, use the first live receipt per distinct event and subtract occurrence time. Report sample size, maximum, count over the ceiling and observed p95. Keep HIGH at ≤10 s with a p95 goal of 5 s and MEDIUM at ≤30 s. Report shortfalls when natural traffic is sparse. Preserve failures alongside successful samples. The [T049 procedure](../../../iteration-004-seed.md) still tracks HTTP acceptance, owner-visible time and field bridge processing p95 (≤0.5 s) separately.

**Coverage (FR-008, FR-010, FR-011, FR-013).** Record the actual monitoring start, gaps and stop or cap time separately for each priority. Compare the bridge's full set of eligible live events for the Dot subscription with receipts over the same fully observed interval. Verify how the reported Ring ID maps to the bridge event ID before joining. Account for receipts near the cutoff. Report distinct matches, eligible IDs without receipts, unmatched receipts, duplicates where retained and unknowns. A capped sample cannot establish coverage beyond its cutoff. If the monitor kept only a sample within an interval, coverage there is unverified. Keep identifiers and exact times in the private journal.

This comparison concerns live delivery to Dot. The V03 comparison with the retained log is separate from this sample (SC-002). The [next-iteration seed](../../../iteration-005-seed.md) records the requested follow-up.

### V03 · Azure core restart and ChatGPT Dot recovery, 16 December 2026

**SC-002 failed for the observed doorbell press through the end of Dot's read.** The owner pressed the doorbell during the authorized Azure stop. A direct Ring history query confirmed a ding within the outage. Dot found no corresponding doorbell row in its unfiltered recovery read. The Echo announcement and reported phone notification corroborate the occurrence only. A delayed append after this read remains possible. See [DRIFT-004-11](../drift-log.md).

| Check | Evidence | Result |
| --- | --- | --- |
| Service restoration | The connector remained running. Application stop to start took 373.919 s. Its connector session opened 4.380 s after application startup. Both probes returned HTTP 200, then a fresh heartbeat showed zero queued events. | Automatic reconnect observed. No manual login or subscription change. |
| Baseline correction | Despite the initial readiness report, Dot was still reading when the authorized stop interrupted Phase 1 with HTTP 403 Site Disabled. It retained an earlier checkpoint. | No end-of-log baseline. The partial checkpoint preceded the outage. |
| Cursor continuation (FR-011) | Dot reported 949 consecutive rows over 43 pages through the end of the log at read time. Of these, 310 overlapped Phase 1 and 639 were newly read. No duplicate IDs within the traversal. | Continuation passed over the observed range. Full comparison with an independent retained-ID list remains open. |
| Push (FR-013) | Before querying, Dot recorded the two HIGH link transitions and one LOW recovery summary. Their order and timing match three Azure first-attempt HTTP 200 responses. No duplicate push observed. | Recovery notification received. The two duplicate detections in the connector logs involved motion. |
| Recovery contents (FR-008, FR-009, FR-013, FR-042) | The summary covered exactly six late LOW events, four motion and two contact changes. The expected HIGH doorbell was absent. | The batch was internally consistent but incomplete against Ring history. Late entries are normally summarized. A missing individual push alone would not establish loss. |

**Claude.** The preserved cursor returned the immediately following sequence with no epoch change. Independent doorbell and recovery-summary scans each reached the end after 24 calls. They found seven prior HIGH doorbells, the latest on 1 December, and 104 recovery markers. Claude found the same six-event LOW summary as Dot and no matching doorbell. A device-specific check of the recent tail returned zero entries. The absence of records after 1 December cannot establish when a fault began without evidence of other eligible presses.

**Joint assessment.** Both clients resumed from partial checkpoints and reached the same end sequence. Both missed the known press. The interval contained one known test press and zero matching doorbell entries in each client's results. Claude's filtered reads cannot quantify duplicates or coverage across all event kinds. The private journal holds timestamps and sequence references. An independent retained-ID comparison and a check for later arrival remain open. The home connector was not restarted. V03 and RV remain open.

**Health and scheduling.** In the Azure image revision `77cf043`, [home assembly](../../../../../bridge/src/host/home-assembly.ts) sets the push flag from the presence of a push source. The [heartbeat](../../../../../bridge/src/connector/managers/ingest/ingest.ts) reports that flag. The [health engine](../../../../../bridge/src/core/engines/health/health-engine.ts) retains the stored push timestamp when status is unchanged. This measures reported status continuity and cannot verify receipt of a doorbell. The same revision clears the hourly catch-up timer on link session open. The [scheduler](../../../../../bridge/src/connector/clients/home-scheduler/home-scheduler.ts) checks every 60 seconds. A later hourly scan is worth checking, but the first scan was already due after reconnection. The installed home revision and the actual per-camera scan result remain unverified. All 22 local scheduler and health tests passed.

**Online comparison, 16 December.** A second deliberate press after service restoration reached Dot directly in approximately 6.6 s. Claude found a HIGH doorbell entry without a late flag. Its occurrence was 5.946 s before connector receipt and 7.014 s before Azure recorded ChatGPT HTTP 200 on the first attempt. The occurrence inferred from that acknowledgment agrees with Claude to the millisecond. The webhook ID was masked. This confirms live delivery in this instance. Claude still found no outage press in the extended log. The results do not establish the cause of the earlier omission.

**Time sources.** A device-specific Ring history page showed both test dings. The later history entry preceded the live bridge occurrence by 17.283 s. [Direct history](../../../../../bridge/src/connector/access/ring-adapter/direct-history.ts) prefers creation time. [Push normalization](../../../../../bridge/src/connector/engines/normalize/normalize.ts) prefers trigger time, while the [signed callback path](../../../../../bridge/src/connector/access/ring-partner/camera-callback.ts) uses the supplied timestamp. The input path and raw timestamps for this device remain unverified. The discrepancy cannot be assigned to transport delay. Check the full outage interval and device when reconciling late arrivals.

**Delayed recovery check, 16 December.** Claude reported no further `doorbell.ding` through the observed log tail roughly six hours after the outage press. All reported MEDIUM and HIGH rows in the extension were person detections. The check examined 44 consecutive entries individually. Another 77 positions before the final event lacked a complete review across all priorities. The attempted `recovery.summary` filter cannot establish summary absence because [kind matching](../../../../../bridge/src/core/managers/inquiry/events-read.ts) is exact and the [contract](../../../../../bridge/src/contract/event.ts) uses `bridge.events_recovered`.

The deployed [log aggregation](../../../../../bridge/src/core/access/event-log/event-log.ts) takes the highest priority in each recovery group. A LOW summary would not account for a correctly classified HIGH doorbell. Azure recorded a potential summary callback near a motion duplicate, but other event kinds also use UUIDs and the callback log omitted kind. Check the retained rows for both the summary and any differently classified entry from the tested device. The failure remains open. No subsequent recovery of the press has been demonstrated.

**V02 update.** Before the interruption Dot reported 10 HIGH and 9 MEDIUM natural samples. Raw observations, scoring and reconciliation are pending. Both deliberate presses and all controlled outage activity are excluded from the natural sample.

## A01 · Audit and operational alerts, 13 December 2026

Control claims, confirmations, notices, original outcomes and connector reports use the command ID. The reconnect scenario records unknown followed by a separate successful report. An acknowledgement from a mediator says nothing about human receipt. Media distinguishes owner playback from a receiver operation. Household edits, connection changes, grant changes, enrollment, PIN setup and attempts have separate security or configuration entries. The audit stores identifiers and dispositions. The OAuth test compares creation and revocation references and rejects copied bearer or payload data.

- SQLite tests covered expiry by retention class, validation after trimming a prefix, modified data, tail deletion and the absence of a copy cursor for local mode. See [chain and archive tests](../../../../../bridge/test/core-access/audit-integrity.test.ts).
- A simulated loss of acknowledgement after an append left the cursor behind. Restart matched the existing bytes and advanced without duplication. A separate [adapter test](../../../../../bridge/test/core-access/audit-append.test.ts) checked the exact append offset after a partial batch, a repeated batch and refusal of conflicting bytes.
- The monitor reported lag above 3,600,000 ms during an interrupted copy and reported mismatched bytes on the next daily comparison. The health tests supply the lost Ring session sample. The [Azure rule](../../../../../infra/modules/bridge-health.kql) uses those fields alongside the existing offline and backlog checks. The Bicep build passed locally. No live alert, policy, connector or equipment changes were made.
- Daily verification checks the retained prefix against its anchor and the two hybrid archive streams. Pre-migration event rows precede verification. Pilot retention policies are unlocked. Review the [deployment conditions](../../../../../infra/README.md#check-the-audit-copy-before-rollout) before release. The storage identity's existing media permissions remain broad. A live Azure check of the retention policies, append conditions and alert evaluation is outstanding. The SQL Server matrix was skipped locally.

Final local run with coverage passed 1,837 tests with 209 skipped. Coverage was 94.14% of lines and 87.20% of branches. Browser suite passed 156 tests. The 87 contract checks passed against baseline 77cf043. TypeScript, full ESLint, Prettier, dependency checks and Markdown lint passed. These results do not replace Claude's review of the new implementation.

## RV · Production dependency check, 13 December 2026

At commit `99026be5426c813bdfcd1e30562ab68ceebeee43` (tree `4f996ca11c17203176aa43e2acfe6d5beeffa932`), the root and workspace manifests and lockfile matched baseline `77cf043`. The production lockfile audit reported three high entries and zero critical. All three resolve to [GHSA-2p57-rm9w-gvfp](https://github.com/advisories/GHSA-2p57-rm9w-gvfp) along one path, ring-client-api 14.3.0 → werift 0.22.4 → ip 2.0.1. The full audit gate passed by applying the existing exception. It also reported 13 moderate entries.

The npm registry lists ring-client-api 15.0.0 with werift 0.29.3, above the exception threshold of 0.25. In a temporary copy of the manifests and lockfile with the same overrides, resolving only the bridge workspace's Ring client to 15.0.0 with install scripts disabled removed ip. Running `npm audit --omit=dev --package-lock-only` on that candidate reported zero advisories. The project lockfile is unchanged. This experiment did not test source compatibility, runtime behavior or licenses. [DRIFT-004-06](../drift-log.md#drift-004-06--the-ring-client-has-passed-the-dependency-exception-threshold) remains open. The independent reviewer has yet to inspect this implementation.

## RW · Ring client 15

On 13 December 2026 the bridge moved to ring-client-api 15.0.0. Its werift 0.29.3 dependency removes ip, jspack and the five wildcard werift packages. Removed their obsolete exceptions and overrides. The root still pins mediabunny 1.62.1 and the ffmpeg installer's tar 8.0.5. The stable client supplies push-receiver 4.4.0, ending [DRIFT-002-16](../../002/drift-log.md). The [push regression](../../../../../bridge/test/ring-boundary/push-decrypt.test.ts) still decrypts the synthetic multi-parameter notification. The licence check now requires a successful SBOM without the old push override fallback.

The first isolated v15 run missed the global fetch stub in five sign-in cases because the client imports undici's fetch. Requests may have reached Ring with synthetic values. No owner credentials were used. The [sign-in tests](../../../../../bridge/src/connector/access/ring-adapter/ring-login.live.test.ts) now block socket connections and intercept that import while exercising the real REST client's parsing. At f859468 the old client accepted HTTP 200 without a refresh token. The upgraded client rejects it. Closing setup discards pending sign-in state. The offline smoke test constructed and disconnected the real client with a synthetic token and sockets disabled.

- Node 24.13.0 and npm 11.21.3 installed the lockfile with scripts disabled. Production audit reported zero advisories. The full audit gate reported zero high, zero critical, zero exceptions applied and 13 moderate. The licence gate checked 96 runtime and 402 development components. npm 11.9.0 rejected the existing tar override on both graphs. Downgrading tar in isolation brought back high severity findings, so the pin stays.
- TypeScript passed. Dependency Cruiser found no violations across 528 modules. The 87 contract checks against 77cf043 and 156 browser checks passed.
- Two coverage runs exceeded the five-second limit on the [reconnect test](../../../../../bridge/test/link/link-contract.test.ts). It passed separately in 2.26 s. The test now advances every scheduler tick and checks the overview after the offline threshold instead of reading it 1,200 times. It still verifies stale data after a failed inventory and recovery after storage. The focused rerun took 0.48 s with the same timeout. npm consumed the attempted worker limit, so the full coverage runs used default parallelism.
- Final coverage run passed 1,839 tests with 209 skipped, 94.14% line coverage and 87.20% branch coverage. SQL Server integration remains a CI check. The production-only Windows install passed offline construction and shutdown. The Linux image built and passed all nine smoke checks. The history scan found no secrets in 409 commits.

Live Ring sign-in, hub WebSocket, push and media behavior on the new client remain unverified. No deployment, home restart or device operation was performed. Independent review, V02 and V03 remain open.

## RV · Claude review of 00b0bdc

On 14 December 2026 (Israel time), Specrew invoked Claude in run `run-20261213-223855103-f2fde854`, digest `eae5c21c1b5fb9e8124dc88faaa8b9db48a28535`. Claude completed a partial review of the iteration plan, Ring sign-in, its test and the Disarm policy. The verdict was incomplete. The remaining review must cover Arm, lights, confirmation races, admin request forgery protection, audit integrity, leases and MCP authorization. V02 and V03 remain open.

- **Minor finding 1e4c7fa0b54f5feb.** Ring client 15 rejects a missing or empty refresh token. It did wrap an all-whitespace value. At commit `4e70a34`, [the new two-factor regression](../../../../../bridge/src/connector/access/ring-adapter/ring-login.live.test.ts) received a signed-in result for that synthetic answer. The [adapter](../../../../../bridge/src/connector/access/ring-adapter/ring-login.live.ts) now verifies the decoded rt field before accepting either sign-in path and stores the original wrapper unchanged on success. The refusal carries no token or cause.
- **Evidence note 6e34f4aeadb75a72.** The controller supplied governance results only. The project verification plan now installs locked dependencies with scripts disabled and runs TypeScript, ESLint and focused tests in the review checkout. The same test selection passed locally with 140 passed and 8 skipped. Confirm execution on the next review digest before treating these as controller results.

The fix in `2a16c8d` passed the local TypeScript, lint, formatting, secret and scoped governance checks. The full local suite passed 1,840 tests with 209 skipped. Coverage was 94.14% of lines and 87.20% of branches. The [follow-up review request](../drift-log.md#drift-004-07--follow-up-review-of-the-sign-in-fix-did-not-start) stopped before invocation. No independent verification of this fix is implied.

## RV · Claude review of 29fa179

On 14 December 2026, run `run-20261214-102109287-aad22e79` reviewed digest `379bf6646eb78fc3e1f44f1fc16309774ca7067b`. Claude completed the risk-based review with one minor finding and no major or blocking findings. The verdict was `findings`. The controller reported exit code zero for governance, locked dependency installation, TypeScript, ESLint and focused tests. Claude checked the wrapped refresh token correction, Ring client wiring, lights, Arm, audit verification and retention, Disarm authorization and owner pages.

### RW · Retryable Disarm submissions

Finding `finding-7960b50bc763798a` reproduced at `4227c0e`. An empty PIN returned HTTP 410 while the request was still usable. The [policy](../../../../../bridge/src/core/managers/control/disarm-policy.ts) distinguishes invalid input from a busy check. The [owner page](../../../../../bridge/src/core/clients/web/web.ts) returns 400 for a missing PIN and 409 during another PIN operation. It still rejects inputs over 64 characters at the form boundary. Only a successful decision produces a success message.

The [policy regression](../../../../../bridge/test/core-access/disarm.test.ts) overlaps a wrong PIN and a correct PIN. Only the first is checked, four attempts remain and the owner can still answer. The [HTTP regression](../../../../../bridge/test/host/interactive-arm.test.ts) exercises an empty submission followed by a wrong PIN, a valid approval and rejection of a replay. Both focused checks passed locally, along with TypeScript, changed-file ESLint and Prettier.

The full coverage run hit the five-second timeout in the Ring import scan. All seven tests in that file passed in isolation. The full rerun with four workers and unchanged timeouts passed 1,840 tests with 209 skipped. Coverage reached 94.14% of lines and 87.20% of branches. Scoped governance passed with historical handoff warnings. Live controls and deployment remain outside these checks.

## RV · Claude verification of f6b8ba5

Run `run-20261214-104838948-0eb43230` completed on 14 December against digest `9498715bdc3088bab61a368774d93416226ada7a`. The five configured commands passed. Claude verified the retryable Disarm page responses and wrapped token validation. The verdict was `findings`, with one minor finding and two notes. This used the last verification round. The review focused on Disarm, sign-in and audit integrity. Lights, automatic notices, archive shipping and partner media did not receive a detailed pass in this run.

### RW · Lockout alert recovery

- **5769563e28e8d2a6.** At `a1e9b4e`, simulated lease loss rejected the fifth PIN submission after the lock committed. Replaying a notice also published two events. The [policy](../../../../../bridge/src/core/managers/control/disarm-policy.ts) now saves a pending notice in the same SQL transaction as the lock and audit entry. The setting key includes a fresh event ID. The row contains the household and lock time. It contains no PIN or verifier. The immediate delivery attempt can fail without changing the owner's lockout response.
- The [serving core](../../../../../bridge/src/host/core-service.ts) retries outstanding notices on its one-minute maintenance cycle. The [event manager](../../../../../bridge/src/core/managers/event/event-manager.ts) retains the ownership check and reuses the event ID and original occurrence time. On a successful return the policy removes the pending row. A repeated append of the same ID produces no second publication. The [restart test](../../../../../bridge/test/core-access/disarm.test.ts) and [replay test](../../../../../bridge/src/core/managers/event/event-manager.test.ts) passed. Recovery can take longer than ten seconds. These tests cover durable event storage and local publication only.
- **58ae059ad5e82a7f.** Added the Event manager tests and a separate filtered owner-page command to the project verification plan. Local execution passed 161 tests with eight skipped in the first selection and the Disarm HTTP test in the second. The controller has yet to run the expanded plan.
- **823133b6d0d9143b.** Cleanup now matches pending Disarm bindings as well as plain pending decisions for the same owner and command. The policy test verifies removal after expiry.

The final local run with four workers passed 1,841 tests with 209 skipped. Coverage reached 94.14% of lines and 87.23% of branches. TypeScript and full ESLint passed. Fresh independent review of this rework, the SQL Server matrix and the remaining V02 and V03 observations are still open.

## RV · Claude review of 721ac4f

On 14 December run `run-20261214-121028418-cf64bcf8` reviewed digest `791331d5e4c89a1b84e03be370a07291eae8d2f2` after the approved reset `reset-d32c4828958699d0e6f7`. Claude reported that all six controller commands passed, including the private Disarm page test. The review completed with one minor finding and one note. Both concern acknowledgement of a durable alert.

### RW · Ownership and replay after a committed append

The [regressions](../../../../../bridge/src/core/managers/event/event-manager.test.ts) failed at `3786af2` for missing ownership, shared ownership and replay by a new event manager after an append committed. The [event manager](../../../../../bridge/src/core/managers/event/event-manager.ts) now handles both findings.

- **45c2e73ce26dee37.** Missing or shared ownership returns an unavailable error to the policy. The notice remains pending for a later check. No event is written for an unverified household.
- **94662def3bcaaefc.** A new manager can publish the previously stored lockout after checking its location, event ID, kind, priority and occurrence time. A mismatched time fails the check. The event retains its original sequence and timestamps. A repeat of the most recently published lockout on the same manager is suppressed. A restart after publication but before acknowledgement can repeat a push with the same ID. The test confirms a single event-log entry. It does not establish delivery to the owner.

The full four-worker run passed 1,843 tests with 209 skipped. Coverage reached 94.14% of lines and 87.24% of branches. TypeScript and full ESLint passed.

## RV · Partial verification of a777818

Run `run-20261214-123427087-ed7e0198` examined digest `20eceb6cb421d5e8a66b21044dcdd09cd3ae57b0` on 14 December. All six controller commands passed. Claude checked lockout persistence, acknowledgement, replay and the corresponding tests. The reviewer explicitly left the connector, MCP tools, other managers and contracts outside this pass. Completion was partial and the verdict was incomplete. Both rounds of the 14 December reset at 12:10 UTC have been used.

**Finding 52597f3da5e77075.** In the reviewed version, missing or shared ownership left the notice pending indefinitely. Every minute the serving core retried and logged the failure.

### RW · Undelivered lockout notices

The owner [agreed on 14 December](../../../spec.md#session-2026-12-14) to reduce retries and record undelivered alerts in the one-year security audit. The [policy](../../../../../bridge/src/core/managers/control/disarm-policy.ts) checks each pending household every minute. A shared household confirms loss. Missing inventory leaves the alert pending until 30 days from lockout. Restored ownership at the cutoff permits delivery. A failed audit write rolls back retirement.

For an owned household the bridge retries each minute while locked and hourly after expiry. A core restart can cause an early retry. The original timestamp persists, so the 30-day limit survives restart and does not depend on a configurable event-log retention period.

The [store regressions](../../../../../bridge/test/core-access/disarm.test.ts) at `b073467` reproduced the old behavior. The local SQLite cases now cover hourly retries, ownership loss during backoff, a missing household one millisecond before and exactly at the deadline, ownership restoration and an unavailable audit table followed by recovery.

The full local coverage run passed 1,847 tests with 212 skipped. Lines reached 94.15% and branches 87.25%. TypeScript, ESLint, Prettier and Markdown lint passed. Local reruns of the verification selections passed 167 tests with 11 skipped and the separate simulated owner-page test. The SQL Server matrix remains open.

## RV · Claude verification of fdee58c

On 14 December 2026, Claude completed run `run-20261214-211829092-4420d1c4` against commit `fdee58c7c2154fe2198a63a9f94c5f12371220df`, Git tree `87c2dbd08e22cce04e70f72954a7d7d71bd31515`, review digest `b669adad6686d0dd3e3677eb0f9ba6cfdde3fa55`. The validated result was **pass** with zero findings. Specrew marked the target current and eligible for approval. This used the first round of reset `reset-5135d7fc8d1c1357f6a3`.

All six controller commands passed, covering governance, locked installation, TypeScript, lint, focused tests and the simulated Disarm page. Claude verified both ownership outcomes, the 30-day boundary, hourly backoff, publication checks, duplicate handling and rollback on SQLite. This completes RW, including finding `52597f3da5e77075`. A separate production lockfile audit with npm 11.21.3 reported zero advisories.

V02 still lacks paired owner-visible timings, field processing latency, actual alert email receipt and the original end-of-soak clock comparison. The 16 December V03 restart failed the HIGH recovery check. RV remains open pending results or an explicit owner decision about these gaps. No release or live control was authorized.

## RV · Closeout review, 16 December 2026

The 14 December audit was a point-in-time observation. The [16 December dependency report](../dependency-report.md) records a new high severity finding in the production SQL driver. The lockfile did not change between the reviewed product commit and the closeout baseline. No advisory exception was granted.

The mechanical run returned 96 dead-field signals in 14 files, all under the same websocket rule. They include message declarations, test fixtures and migration definitions. For example, mf-001 flags `source_mode`, which the [execution path](../../../../../bridge/src/connector/managers/execute/execute-arm.ts) reads. The [light execution path](../../../../../bridge/src/connector/managers/execute/execute-light.ts) reads `source_on` from mf-004. The two examples do not resolve the whole set. All findings remain visible for review. A [local focused run](../coverage-evidence.md) exited successfully with skipped cases. No acceptance, blanket suppression or deferral is recorded.

## RV · Local verification on 18 December 2026

[Dependency changes](../dependency-report.md) in `3c24c68` removed the production SQL
driver finding and the critical Vite development finding. The production audit exited 0.
The complete audit exited 1 with 15 moderate development findings. No waiver is claimed.
TypeScript, lint, formatting, dependency rules and the separate baseline schema comparison
passed. The [local matrix](../coverage-evidence.md) used disposable SQL Server and Azurite
instances. Vitest reported no failures, and the record accounts for all 22 skipped cases.

[Field triage](field-triage.md) maps all 96 mechanical signals. Fourteen offline assertions
checked the empty-only bypass constraint and heartbeat and history compatibility against
the iteration baseline. No scanner output changed. Independent verification is pending.

V02 remains partial and V03 retains the SC-002 failure. The absence of the known HIGH event
was not explained by the tests. No deferral had been authorized on 18 December.

## Field dispositions · 20 December 2026

Alon deferred V02 and V03 to the 005 backlog on 20 December 2026. Review approval, closeout and starting 005 remain unauthorized. See the [decision packet](../closeout-proposal.md). The production audit on the beta43 checkout at `ad24082` returned zero advisories. A focused Vitest run of the eight [local suites](../coverage-evidence.md) plus migrations and Disarm reported 58 passed and 19 skipped. Those checks do not supply missing field observations or establish recovery.

## RW · Pre-dispatch outcome accuracy

On 20 December 2026 Claude reported finding-bd69b607548b5c1a on 091eb2b. A failed key lookup or authorization callback could produce an unknown outcome before sending any command. FR-024 requires accurate command outcomes. FR-035 requires an accurate audit.

In 6b927b6 the [interactive and automatic simulated Arm tests](../../../../../bridge/test/host/interactive-arm.test.ts) failed with unknown in both the command row and its audit entry. The simulated home received no Arm call. The [session check](../../../../../bridge/src/core/clients/connector-link/core-session.ts) now returns not_done on either failure. The send remains outside the pre-dispatch handler. The two regression tests and the existing disconnect and eventual-receipt test passed. The latter retained unknown after dispatch with a late done receipt and one home call. No live operation ran.

TypeScript passed. Vitest with coverage and four workers ran against SQLite, temporary loopback SQL Server 2022 Developer CU14 and Azurite 3.37.0 with OpenSSL 3.5.9. All 138 files passed, with 2,039 tests passing, zero failures and 22 skips. Lines reached 95.10% (9,106/9,575) and branches 87.79% (6,070/6,914). Both temporary services were removed.

The skips were 12 missing-SQL guards, three missing-OpenSSL guards, five baseline checks, the private recorded-media fixture and the Windows-excluded permissions check. A separate schemas:check run against 77cf043 passed all 87 tests including the five baseline checks. Counts overlap. These local results establish neither independent approval nor recovery of the V03 press.

## RV · Host verification coverage

The review of 6c4cb08 checked the fix in code but did not include its regression cases in the controller commands. For finding-3cb0a91c5c8410a8 the [project verification configuration](../../../../../.specrew/verification-plan.json) retains command ID disarm-page and removes the test-name filter. It now runs the entire simulated interactive-arm suite, including the private Disarm page, key and authorization exceptions, revocation and lease loss, automatic notices and a disconnect after dispatch. The timeout is 600 seconds.

On 20 December, running the executable and arguments read from that JSON entry passed all 12 tests in 201.18 seconds, exit 0. These overlap the full test run above. This is local evidence only. A fresh Specrew review must execute the expanded command and assess the remaining review scope. V03 is still failed and unaccepted.

## RW · Three review regressions

On 22 December 2026, commit 2429f22 reproduced the three findings from run-20261221-225412408-0aeb0004. Five selected cases failed. The explicit light-off refusal control passed. All six passed after the [repairs](../drift-log.md#drift-004-12--revoked-client-can-match-another-listing).

| Finding | Failure reproduced | Regression evidence |
| --- | --- | --- |
| DRIFT-004-12 | A registered client could resolve to a different listing. | The [issuer suite](../../../../../bridge/test/issuer/issuer.test.ts) checks identity across revocation and legacy binding. The [adapter](../../../../../bridge/src/core/clients/issuer/grants-adapter.test.ts) withholds private metadata. |
| DRIFT-004-13 | Each of two retention classes expired without a durable warning for an unconfirmed archive copy. | [Fake-clock tests](../../../../../bridge/test/core-access/audit-integrity.test.ts) verify the warning survives restart and resumed copying without keeping expired content. |
| DRIFT-004-14 | Two interrupted cleanup cases let an old timer affect a relit camera. | [Simulated light tests](../../../../../bridge/src/connector/managers/execute/execute-light.test.ts) check durable suppression, restart and refusal. |

The first full run passed 2,051 tests and failed two adapter tests. Their stub listed a client but could never find it by ID. Correcting the stub and checking the exact client-visible metadata passed all eight adapter tests. TypeScript passed. Dependency Cruiser found no violations across 529 modules.

Full rerun with four workers, SQLite, isolated SQL Server 2022 Developer CU14, Azurite 3.37.0, OpenSSL and the 77cf043 schema baseline passed all 138 files in 258.21 seconds. Vitest reported 2,053 passes, zero failures and 17 skips. Lines reached 95.15% (9,133/9,598) and branches 87.86% (6,097/6,939). Skips covered 12 missing-SQL guards, three missing-OpenSSL guards, one private media fixture and the Windows-excluded permissions check. Both temporary services were removed.

The expanded [verification configuration](../../../../../.specrew/verification-plan.json) includes the issuer, adapter, light, logging and deployment suites in npm-test with a 300 second limit. Running that command separately passed 274 tests across 20 files, with 13 skips in 15.90 seconds. Counts overlap. The controller still needs to run its own verification. No live device operation, production restart or configuration change was performed. These checks confer no acceptance of V03.

## RW · Partial-day archive recovery

On 22 December 2026 the failing cases in 0da78f7 reproduced [DRIFT-004-15 and DRIFT-004-16](../drift-log.md#drift-004-15--daily-archive-can-stall-after-a-partial-day-expires). All four original SQLite cases failed to write a surviving batch. The deployment check also lacked the combined reason. Eight unrelated checks passed.

The [recovery suite](../../../../../bridge/test/core-access/audit-resume.test.ts) runs six cases per backend using the production append logic. At a 14:00 UTC cutoff, an unconfirmed 08:00 row expires while the 20:00 and 21:00 rows survive. Both retention classes exercise absent and short daily blobs. The cases preserve the prior prefix, lose a write receipt, restart, read back exact sequences, verify the next day and check that deleting a confirmed blob causes a mismatch. Further cases cover a receipt lost before purge and a missing confirmed prefix at recovery. All 12 passed. The deployment test checks combined and individual audit reason ordering statically.

TypeScript, ESLint on changed TypeScript and dependency rules passed. A type-only import cycle seen during development was removed. Dependency Cruiser checked 532 modules. The focused SQLite and deployment run passed 15 tests and skipped six SQL cases. Those six passed in the full run against SQL Server 2022 Developer CU14 with Azurite 3.37.0 on loopback. Both temporary services were removed.

Vitest with four workers, coverage, OpenSSL 3.5.9 and the 77cf043 schema baseline passed all 139 files in 269.51 seconds. There were 2,065 passes, zero failures and 17 skips. Lines reached 95.15% (9,158/9,624) and branches 87.88% (6,129/6,974). Skips cover 12 missing-SQL guards, three missing-OpenSSL guards, the private media fixture and one Windows-excluded permissions check. Counts overlap. The [controller configuration](../../../../../.specrew/verification-plan.json) includes the recovery suite. No deployment, live alert, Ring operation or production configuration change was performed. These results leave V02 and V03 deferred and SC-002 failed.
