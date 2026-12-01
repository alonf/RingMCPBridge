# Quality Evidence: Iteration 003

**Profile Ref**: `quality-profile.custom-composition.v1`
**Preset Refs**: Bounded custom composition for TypeScript, the two SQL dialects, private media storage and owner settings.
**Findings Ref**: `specs/001-ring-mcp-bridge/iterations/003/quality/mechanical-findings.json`
**Reviewed By**: Claude reviewed the media handoff checkpoint through `c34b962`. Iteration-wide review remains open.
**Reviewed At**: 2026-11-23 (checkpoint)

## Gate Matrix

| Gate | Requirement | Evidence Source | Status | Exception |
| --- | --- | --- | --- | --- |
| `dead-field` | mechanical quality bar, unused-state hygiene | `specs/001-ring-mcp-bridge/iterations/003/quality/mechanical-findings.json` | pending iteration-wide scan | The scaffold predates implementation |
| `anti-pattern` | mechanical quality bar, deterministic anti-pattern scan | `specs/001-ring-mcp-bridge/iterations/003/quality/mechanical-findings.json` | pending iteration-wide scan | The scaffold predates implementation |
| `test-integrity` | mechanical quality bar, assertion-driven tests | `specs/001-ring-mcp-bridge/iterations/003/quality/mechanical-findings.json` | pending iteration-wide scan | The scaffold predates implementation |
| `stack-tooling-evidence` | stack tooling evidence | `specs/001-ring-mcp-bridge/iterations/003/quality/quality-evidence.md` | exercised at media checkpoint | See the verification record below |
| `quality-lens-review` | quality-lens review | `specs/001-ring-mcp-bridge/iterations/003/quality/quality-evidence.md` | checkpoint reviewed | Whole-iteration review remains open |

## Recorded-event receiver pilot · 23 November 2026

A local hybrid core accepted an SDK call to `share_event_media` for a previously captured Ring detection. The pilot replayed its official household, camera, event and capture times from the private manifest. A separate receiver process presented its own bridge OAuth access token and the item grant. The JPEG and MP4 matched the source lengths and SHA-256 digests. The clip supported byte-range reads. The caller’s credential failed at the receiver endpoint. Withdrawal denied the next range request, and reapproval required a new grant. Both clients linked through the real bridge issuer with a local Entra stand-in. [Reproduction](../../../quickstart.md#iteration-003-acceptance-run-planned)

The approved household settings screen passed browser checks at three widths in both themes. It persisted a single service approval covering photos and clips for the selected camera. The database tests checked that another camera and another service retained their settings.

**Open field checks.** The pilot supplied the recorded event metadata and media source locally. The hybrid core still needs a trusted source that resolves a new connector detection to the matching official Ring event. The existing connector derives camera IDs from the community library and adds a kind suffix to its event IDs. The private official API sample used opaque identifiers. A verified mapping or ingestion of the official event identity is required before treating the deployed callback path as working. T064 still needs observed playback with sound in ChatGPT and Claude. No deployment or live household permission change was part of this run.

## Media handoff review fixes · 24 November 2026

The separate receiver scenario exercises per-agent clip and photo limits, stable requester identity, denied fetches, and identifier-only audit records after deletion. Cached media remains usable without a source. A missing representation, absent source, expired event, or oversized representation returns a terminal miss. A temporary provider failure returns a retryable error and an operational log entry.

The owner can review all approvals, add or remove services, cancel unsaved edits, select an event action for forwarded person detections and delete cached photos and clips. Tests cover owner-session, origin and form-token checks, confirmation, deletion through the running admin route, and the effect of the saved event action on storage and push. SQLite and SQL Server exercise additive migrations. Existing audit rows retain the historical identifiers recorded at the time.

Product fixes are in `787e37d`. The full browser suite passed 138 cases across six viewport/theme combinations. The separate SQL Server, SQLite and Azurite run passed 81 tests with three skips. Type checking and the dependency rules passed.

The [hardening record](hardening-gate.md) identifies the independent review and the before-implement authorization. The iteration plan records task progress. The generated state summary awaits reconciliation at the next authorized boundary. [Drift log](../drift-log.md)

## Second media handoff review · 24 November 2026

The MCP scenario repeats a pending clip request 21 times and then obtains the clip. The reply gives a ten-second retry interval. Share attempts and receiver downloads have separate per-client request limits. An over-limit download returns HTTP 429 before reading the item. An authenticated request for an unknown item leaves the access log unchanged.

Camera policy changes, receiving-service approvals and withdrawals, and owner-requested cache deletion write a configuration audit row in the same transaction as the change. The audit keeps identifiers and policy settings for 365 days. The owner-page tests exercise a rejected shared-household preference, an inventory lookup failure before saving, an unconfirmed write, and object storage failure after deletion has already withdrawn access.

A core configured with storage alone omits `share_event_media` from its MCP tool list. The production milestone remains open until a fresh Ring detection resolves to media for the same household, camera and event. Recorded-event replay exercises that flow locally.

## Third media handoff review · 24 November 2026

The media-only OAuth scenario exercises the running MCP endpoint with event delivery enabled. Before the fix, the listen request returned HTTP 200. The test did not establish that any household payload was delivered. The endpoint now inspects the bounded JSON-RPC body before handing it to the SDK. A media-only client can list its sharing tool, while listening and resource subscription return HTTP 403 with the required read scope.

Receiver GETs read at most 256 KiB per storage operation as the client consumes the body. Cancellation stops further reads. At this checkpoint, each chunk rechecked the item grant before delivery. The correction below restores the approved per-request behavior. Exhaustion of the anonymous audit allowance preserves the HTTP 401 bearer challenge.

Configuration-driven withdrawals record the affected receiver and camera in the deletion transaction. An older approval can be identified by an exact camera hash match against inventory, media or audit history. A vanished camera retains its original hash in the withdrawal record. Both pilot media paths validate a signed download destination before contacting it.

## Media deletion and interrupted downloads · 25 November 2026

The delete form requires the owner to type `DELETE`. Both page rendering and submission check the age of the sign-in. The running admin-route test submits a previously opened form after the freshness window, checks the item remains available, signs in again, and returns to the media section.

For the receiver regression, the core pauses a 700,000-byte transfer during its second storage read. The test withdraws camera approval during a GET and expires the stored grant during a Range request. The receiver verifies the full digest both times. Subsequent GET and Range requests using the same grant return HTTP 403. Item retention and delete-now continue to apply during transfer.

Rejected byte ranges have a distinct audit outcome. Storage failures, short reads and timeouts during delivery record an incomplete fetch and log the item identifier. Losing access to the stored item during transfer records a denied fetch. These outcomes preserve the history of the initial authorized access.

## Direct camera reads, event filters, history and battery reports

The enrolled-connector test signs in through the local bridge issuer and requests a camera frame and an event clip. It compares the JPEG and downloaded MP4 with their fixture digests, checks the three inline key frames, denies a different camera, and denies another service that presents the requesting client's item URL. Separate FFmpeg tests exercise burst sampling in one session, cancellation, and the persistent battery-camera budget across restart.

Both supported MCP protocol eras deliver a LOW opt-in to one of two signed-in readers. The other reader still receives the required HIGH event. A household store-only event stays in paged history. Browser tests save and remove a household rule and change the camera budget. The core retains the existing FR-010 requirement for household-eligible HIGH and MEDIUM delivery.

Fixed-clock tests cover motion-window boundaries, matching rooms, paged household history, existing control records and battery recovery. Hub history paging rechecks its last accepted row when Ring prepends a newer event. The weekly battery digest starts seven days after the initial maintenance sample and uses LOW priority with default delivery, so a client can mute the report separately.

The owner reported using recorded camera media successfully in ChatGPT over several days. Field verification of the newly implemented direct capture and finite live clip uses the matching core and home connector release.

## Delivery timing and restart recovery · 29 November 2026

The local event-path test timed 24 simulated doorbell receipts through the home outbox, link, core event log and signed webhook dispatch to a stub receiver. Two stream readers were connected, with a 750 ms preference lookup for one. The webhook p95 was 767.0 ms before the dispatch fix and 6.2 ms after it. A second run measured 8.0 ms. Both readers received all 24 event IDs. The 500 ms budget applies to bridge processing. Live network and user-visible notification timing remain open. [Event-path test](../../../../../bridge/test/host/event-path.test.ts)

Two OAuth clients saved cursors after the first and second events respectively. Later reads advanced both server-side marks, simulating replies lost before either client processed them. The test killed the core process after a fourth event committed, restarted it against the same SQLite database, and committed a fifth event. Using their original tokens and saved cursors, the readers pulled four and three events respectively through HTTP `get_events`. Both ended with five ordered IDs, zero missing and zero duplicates. This verifies client-initiated catch-up. The bridge does not replay webhooks across a core restart. Actual ChatGPT and Claude reconnection behavior remains unmeasured. [Process-restart test](../../../../../bridge/test/host/cursor-restart.test.ts)

The local media integration passed with FFmpeg available, including a separately authenticated receiver in the test environment. A further run with `RING_TEST_BROWSER_PLAYBACK=1` passed both paired-camera tests, including Chromium playback of the audible and silent synthetic clips. The production receiver download check below covers the matching JPEG and MP4 from one real detection. [Playback field evidence](../media-evidence.md)

## Production delivery smoke test · 30 November 2026

Azure and the Hyper-V connector were on `3b5afcf`. At 10:31 UTC, Azure Monitor showed 97 webhook attempts emitted after the deployment smoke test finished at 22:21:11 UTC on 29 November. All 97 were accepted with HTTP 200. The latest acceptance was at 10:25:11 UTC. Authenticated bridge health showed a fresh home connection, healthy Ring session, database and push reception, and zero queued events. This verifies production callback acceptance. User-visible notification timing and automatic catch-up by ChatGPT or Claude remain unmeasured. [Deployment](https://github.com/alonf/RingMCPBridge/actions/runs/46316907050)

## Production receiver download check · 30 November 2026

The owner approved one recorded motion event for a dedicated receiving service. After the camera permission was saved on the correct household, the media connector issued a photo grant and a clip grant for the same household, camera, and event ID. The receiver used its own OAuth credential to download the recorded JPEG (HTTP 200, 85,423 bytes) and MP4 (HTTP 200, 1,211,701 bytes). Its request for MP4 bytes 0–1023 returned HTTP 206 with `Content-Range: bytes 0-1023/1211701`. All 1,024 bytes matched the start of the full MP4. After the test, the dedicated receiver was removed from the live configuration and the GitHub production configuration. A new authorization request for that receiver returned HTTP 400 with `invalid_client`.

## Iteration 003 release rework at aa65831

The local coverage run used SQLite, disposable SQL Server and Azurite services, FFmpeg, and the published schemas from the pre-rework commit. All 124 suites passed (1,919 tests passed, 28 skipped). Line coverage was 94.47% and branch coverage was 87.01%. The browser suite passed all 150 cases with four workers. Type checking, ESLint, Prettier and the dependency boundary check passed.

| V01 check | Observed result |
| --- | --- |
| Link loss and independent cursors | Two readers resumed from different positions after a simulated one-minute home-link outage. Each recovered its expected ordered IDs exactly once, then read an empty page. [Home-to-core test](../../../../../bridge/test/host/event-path.test.ts) |
| Core restart and dispatch latency | Two test clients resumed across a process restart by supplying saved cursors. The slow-lookup benchmark measured receive-to-webhook p95 of 6.8 ms over 24 events with two listeners (ceiling 500 ms). [Restart](../../../../../bridge/test/host/cursor-restart.test.ts) � [Timing](../../../../../bridge/test/host/event-path.test.ts) |
| Outbound body size | The delivery test rejected an oversized event before any callback, logged its identifier without its private body, and delivered the next normal event. [Delivery tests](../../../../../bridge/src/core/clients/delivery/delivery.test.ts) |
| Subscribe authorization | Both protocol eras refused a subscription without read scope before sending the verification challenge. [MCP events tests](../../../../../bridge/test/mcp-endpoint/events.test.ts) |
| Signatures and unsubscribe | The existing challenge, normal delivery and retry tests independently recomputed HMACs. The new endpoint test verified the signatures delivered to two callbacks and confirmed only the control subscription received the next event after unsubscribe. [Signature and retry tests](../../../../../bridge/src/core/clients/delivery/delivery.test.ts) � [Endpoint test](../../../../../bridge/test/mcp-endpoint/events.test.ts) |

The media regression reproduced a grant issued for a pending clip. It now checks that a pending writer issues no ticket, and checks the exact stored bytes, duration and frame count if two encodings compete. A media-only requester received the same refusal for existing and missing event IDs. A receiver needed its own camera approval and item grant to download. Seven missing clips returned a retryable availability error and the next valid request succeeded under the same hourly limit. Owner browser playback and receiver downloads have separate audit operations. [Staging and missing-clip audit](../../../../../bridge/test/host/recorded-capture.test.ts) � [Paired camera playback and quota](../../../../../bridge/test/host/paired-camera.test.ts) � [Separate receiver](../../../../../bridge/test/scenarios/event-handoff-scenario.ts)

The V02 field checks are blocked in 003 and carried to the [004 seed](../../../iteration-004-seed.md). The owner will schedule the real ChatGPT and Claude recovery check. Production remains in monitored use on the previously deployed revision.

## December 1 rework for the two findings from Claude's partial review

| Finding | Failing regression commit | Fix commit | Observed result |
| --- | --- | --- | --- |
| Live frames without a complete clip | `779028b` | `0eda3ad` | With a seven-clip hourly allowance, seven failed streams consumed the seven slots. Two further requests returned `RATE_LIMITED` without starting another stream. Confirmed pre-stream failures returned their reservations. The existing recorded-event test also retained its refund. |
| Ring session opening and battery accounting | `fa0f4c3` | `9e13315` | Ring refusing to open a session released the battery reservation. A failure after Ring opened the session retained it, and the next attempt hit the battery guard. |
| Clip and key-frame transfer size | `5579b83` | `8f4717c` | The connector sent a 33,554,432-byte reply with eight frames and the core received the exact bytes. At 33,554,433 bytes the core schema refused the reply. The connector returned `MEDIA_TOO_LARGE` for both live and recorded sources, with the corresponding capture-start flag. |

At product commit `9e13315`, the local coverage suite passed all 125 suites (1,924 tests passed, 28 skipped) with SQL Server, SQLite, Azurite and the schema baseline from `aa1bcdf`. Coverage was 94.48% of lines and 87.09% of branches. All 150 browser checks passed. Type checking, lint, formatting and dependency boundaries passed. The two-reader dispatch test measured p95 of 12.6 ms across 24 events, within the 500 ms ceiling.

The [next-round brief](rework-review-scope.md) includes the settings forms and their tests, delivery lookup failures, the per-client stream bound, failed clip quotas and the combined transfer size. Independent review of these changes is pending.

## December 1 follow-up to round three

Claude's partial review `run-20261201-114727343-1346bfc7` identified two defects and missing receiver retry tests. The regression commit `b55ce95` preceded the fix in `c53ad49`. Four assertions failed on the reviewed code. Both initial lookup recovery cases sent zero webhooks, a persistent failure stopped after one lookup, and the eighth pending recorded-clip request returned `RATE_LIMITED`.

| Case | Observed after the fix |
| --- | --- |
| Recorded clip quota | The same authenticated test client made eight requests while the exact event clip was pending and eight with frame extraction forced to fail after dispatch. Each returned the corresponding availability error with no media. The next request retrieved the recording and its three key frames. The existing live-stream case still exhausted the seven-slot allowance. [Paired-camera test](../../../../../bridge/test/host/paired-camera.test.ts) |
| Initial delivery lookups | A transient household or subscription-list error recovered with one webhook per receiver and one stream hint. A persistent household error stopped after five attempts. Withdrawing household push permission during the subscription-list backoff prevented the send. [Delivery tests](../../../../../bridge/src/core/clients/delivery/delivery.test.ts) |
| Receiver eligibility during retry | One receiver's subscription and preference lookups failed in succession. The other receiver got the event once. The first receiver got it once after recovery or zero times if the subscription ended, access was revoked, or the preference changed during backoff. [Delivery tests](../../../../../bridge/src/core/clients/delivery/delivery.test.ts) |

At product commit `c53ad49`, all 125 coverage suites passed with disposable SQL Server and Azurite, SQLite, FFmpeg and the schema baseline from `af4c37a`. There were 1,932 passing tests and 28 skips, with 94.60% line and 87.29% branch coverage. Delivery p95 was 6.1 ms over 24 events with two stream readers and a slow preference lookup (ceiling 500 ms). All 150 browser checks passed. Type checking, ESLint, Prettier and dependency-boundary checks passed. Real-client restart recovery remains open for owner scheduling.

## December 1 delivery fixes after round four

Claude's partial review `run-20261201-193614802-0f704aac` found two lookups that could lose a push. The regression commit `52ebc29` reproduced both failures on `3515531` before the fix in `3f164bc`. Four of the 53 focused delivery tests failed on the reviewed code. All 53 passed after the fix. [Delivery tests](../../../../../bridge/src/core/clients/delivery/delivery.test.ts)

| Failure under test | Observed delivery |
| --- | --- |
| Device-label read throws before fan-out | The bridge rechecked household eligibility and retrieved the label on retry. The same event and device name reached one webhook and one stream exactly once. Withdrawing household permission during backoff prevented the second label read and both sends. |
| One listener's preference read throws | The healthy stream and the webhook received the event before the retry. The affected listener received one hint after recovery. Filtering, household withdrawal, client revocation, disconnect and replacement of the connection with the same callback and client ID each prevented a stale hint. Persistent failures stopped after five attempts. |

At `3f164bc`, all 125 coverage suites passed (1,941 tests passed, 28 skipped) against SQLite, disposable SQL Server and Azurite, FFmpeg and the `3515531` schema baseline. Coverage was 94.61% of lines and 87.29% of branches. Local receive-to-webhook p95 was 9.2 ms over 24 events with two readers and a slow preference lookup (ceiling 500 ms). All 150 browser checks passed, as did type checking, ESLint, Prettier and dependency-boundary checks. The new changes await independent review. Production evidence continues to refer to `3b5afcf`.

## Household permission on webhook retries

Run `run-20261201-195837007-4125822c` found that a webhook about to retry could still send an event after its household stopped permitting pushes. On the reviewed revision `d72a0e6`, four new cases failed. The tests were committed at `c2afd17` before the fix in `037b68c`. All 57 delivery tests then passed. [Delivery regressions](../../../../../bridge/src/core/clients/delivery/delivery.test.ts)

- When the owner's withdrawal followed a failed recipient lookup, the receiver got zero sends. A second receiver that had already accepted the event got it exactly once.
- When the first permitted send timed out or returned 503, withdrawal stopped the next send. Later restoration of permission did not restart the cancelled delivery.
- When the household check itself threw during a retry, the bridge withheld the send. The next successful check used the original shared household and event kind, and the receiver was sent the original event ID.

At `037b68c`, all 125 coverage suites passed (1,945 tests passed, 28 skipped) with SQLite, disposable SQL Server and Azurite, FFmpeg and the `d72a0e6` schema baseline. Coverage was 94.61% of lines and 87.30% of branches. Local receive-to-webhook p95 was 16.3 ms over 24 events with two readers and a slow preference lookup (500 ms ceiling). All 150 browser checks passed, along with type checking, ESLint, Prettier and dependency-boundary checks.
