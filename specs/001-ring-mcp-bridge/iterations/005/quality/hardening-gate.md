# Hardening Gate: Iteration 005

**Schema**: v1
**Gate ID**: `pre-implementation-hardening`
**Feature Ref**: `specs/001-ring-mcp-bridge/spec.md`
**Iteration Ref**: `specs/001-ring-mcp-bridge/iterations/005`
**Requested Review Class**: `strongest-available`
**Effective Review Class**: `(pending hardening review)`
**Overall Verdict**: `ready`
**Approval Ref**: `—`
**Reviewed By**: Reviewer (pending)
**Reviewed At**: 2026-12-27T13:18:49Z

<!--
  Concern Review schema (validator-enforced):
  - Status MUST be one of: `addressed` | `not-applicable` | `deferred-with-approval`. The validator
    rejects placeholder values like `tbd`. Pick a real status per concern before implementation.
  - When Status is `addressed`: EvidenceBasis = `planning-time-analysis`, RuntimeEvidenceStatus =
    `pending-post-implementation`, ExpectedControls = concrete controls you will enforce.
  - When Status is `not-applicable`: EvidenceBasis = `not-applicable`, RuntimeEvidenceStatus =
    `not-needed`, ExpectedControls = `—`. Rationale must explain WHY this concern does not apply.
  - When Status is `deferred-with-approval`: same evidence fields as `addressed`, AND the Approval
    column must reference an approval record (decision or defer) with a recorded human approval.
  - Overall Verdict is computed: `ready` when every concern is addressed/not-applicable/deferred-
    with-approval; `blocked` otherwise. Update the metadata above when you change the table.
-->

## Concern Review

| Concern | Category | Status | Evidence Basis | Runtime Evidence Status | Expected Controls | Blocking | Rationale | Approval |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `security-surface` | `security` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | Recheck account, household, grant, camera, kind and lens before publication. Reject revoked grants, never read history from before the current link, and redact identifiers (K1, K7). Send stills above 1280 pixels only to a service approved for that camera, and keep them out of the agent cache. | `true` | R01 and V03 exercise cross-scope, revoked and shared routes. I01 exercises unapproved services, revoked grants and cache separation. | `—` |
| `error-handling-expectations` | `robustness` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | Roll back partial scans. Follow every history page. Surface gaps, ambiguous evidence, discarded callbacks and exhausted retries. Never report a failed scan as finished. Distinguish estimate from exact time (K4, K5, K8, K10). Keep proportions when Ring rejects a still size, with one bounded retry. | `true` | R02 and V03 must retain progress and distinguish unsupported history from an empty response. | `—` |
| `retry-idempotency-requirements` | `resilience` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | Commit identity, outbound work and scan progress in one home outbox transaction, with a stated write order for the separate recording file. Deduplicate events, members and markers. Acknowledge corrections by revision. Bound retries (K1, K2, K3, K6). | `true` | V03 repeats callbacks, scans and acknowledgements on both sides of a crash. | `—` |
| `test-integrity-targets` | `verification` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | D01 must fail on the absent press of a paired doorbell and on the duplicate press. V03 requires exact identity and summary membership for two readers. Each hazard below has a test that fails without its control. | `true` | Independently reproduce SC-002 controls and keep V02 unknowns separate in quality evidence. | `—` |
| `operational-resilience-concerns` | `operability` | `addressed` | `planning-time-analysis` | `pending-post-implementation` | Exercise lease loss, timer restart, audit integrity, copy lag and old connector behavior. Preserve supported delivery and reject unsupported controls. | `true` | H01 covers local faults. V02 and V03 still need field evidence. The prior deferral does not establish acceptance. | `—` |

## Lens Activation (Planning Baseline)

| Lens Ref | Activation | Planned Evidence Path |
| --- | --- | --- |
| `security-baseline@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/005/quality/lenses/security-baseline.md` |
| `robustness-baseline@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/005/quality/lenses/robustness-baseline.md` |
| `test-integrity@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/005/quality/lenses/test-integrity.md` |

## Hazards found in the current code

The five rows above summarize these. Each hazard was read from the code at `42ac980` or from [Ring's documented rules](../../../research.md#iteration-005-addendum-official-event-history-and-webhook-rules-2026-12-28). The task named in each row owns the control, and V03 repeats the test on the integrated bridge. Numbers marked [P] are proposals for P01.

| ID | Hazard | Required control | Task | Test that must fail without it |
| --- | --- | --- | --- | --- |
| K1 | The home drops a row from the outbox once it is acknowledged, and a history ID differs from a callback ID. The first scan after an upgrade would add every press of the last 24 hours again as a late HIGH event. | Match history to the callback references already kept in `paired_recordings` by device, kind and `start <= time <= end`, which is Ring's own rule. Start no earlier than the latest of the current link time, the pairing's `activeFrom` and 24 hours ago. | R01 | Upgrade a populated copy, also after a downgrade. Expect zero new events. |
| K2 | History can show a press before its callback arrives. Publishing it at once makes the event late, so the live alert is lost. | While the link is up, hold history-only evidence until 3 minutes after the recording ends [P]. That covers Ring's first five delivery attempts. | R02 | The callback arrives just after a scan. Expect one live push and no late copy. |
| K3 | A correction has no route today. The outbox and the event log both treat a repeated event ID as a duplicate. An acknowledgement for the first version could clear a waiting correction. An older core never acknowledges a message type it does not know. | Give a correction its own message with a revision, and acknowledge that revision. Send it only to a core that announced support. Keep it waiting without blocking other events when the core is older. | P01, R02 | Correct a row that is waiting, sent, and acknowledged. Repeat with new home and old core, and with old home and new core. |
| K4 | After a failed history read the home still queues `catchup_done` and waits an hour. The core then closes the batch as if the scan had finished. | Retry with bounded backoff. Keep the scan open and report incomplete coverage. A failed read never closes a batch that depends on it. | R02 | Ring answers 503, then recovers. Expect no early marker and one complete batch. |
| K5 | `camera_history_checkpoint` already moved past paired events that were skipped, so it is wrong for official history. Ring lists an event only when its recording ends. Its guidance covers 95% of presses in about 2 minutes and 99% in up to 12 minutes. | Keep separate progress for official history. Reread an overlap of at least 15 minutes [P], and scan again after a reconnect until that window has passed. | R01, R02 | The press appears in history 12 minutes after reconnect. Expect it once. |
| K6 | The outbox and the recording references are two SQLite files, so one transaction cannot cover both. A second reference under the same event ID throws, and media lookup requires the ID derived from the callback. | Save the private reference first, then commit the association, outbox row and progress together. Repair an orphan reference on restart. Let a history-first event keep its ID and its media after the callback arrives. | R01, R02 | Stop between the two writes. Then fetch the clip of a history-first event before and after its correction. |
| K7 | History rows arrive without the checks that a callback passes. | Apply the same account, household, grant, pairing, shared-home and event-rule checks at publication time, not only at read time. | R02 | Revoke the grant, change the household or remove the pairing between the read and the write. Expect zero events. |
| K8 | A signed callback can be answered with 200 and dropped without a record: no active account link, a household mismatch, too old, or a time later than the home clock. An unexpected payload gets 400, and Ring does not retry a 4xx. | Count and log every discard by reason, without identifiers. Tolerate a small clock difference [P: 60 seconds]. Answer 5xx when a later retry could succeed. Keep refusing revoked and mismatched callbacks. | R02 | Send a press 2 seconds ahead of the home clock, one before the account link has loaded and one with an unknown version. Expect the first two to be kept and the third to be counted. |
| K9 | A callback that Ring retries after an outage carries the old press time, but home stamps the current time as received. It would be pushed as a live press up to 73 minutes later. | P01 defines when a delayed callback counts as late. R02 marks it late and includes it in a recovery batch. | P01, R02 | Deliver a callback 12 minutes after its press. Expect a late event and one summary, not a live push. |
| K10 | The official history reader takes the first page only and ignores `links.next`. One malformed row fails the whole page. An empty page can still have a next page. | Follow `links.next` on the same host and path until it is absent or the window is passed, with a page limit. Skip and report one bad row. Never move progress past a row that could not be read. | R02 | Place the press on page two, after an empty page and beside a malformed row. |
| K11 | A history motion row may lack the person subtype that sets priority and household rules. | Recover paired motion as well as presses. Use the subtype when Ring gives it. Otherwise store plain motion and never claim a person. | P01, R02 | A person recording without a subtype gives plain motion. With a subtype it keeps its priority. |

### Known limit

Ring says several callbacks can match one recording. If two people press during one recording and only one callback arrives, history shows one recording and nothing reveals the second press. The bridge cannot detect or report that case. Tests state the limit instead of claiming coverage.

### Leading explanation for 16 December

Ring sends signed callbacks to the Azure core, which passes them home. The outage test stopped the Azure site, and an agent's read during the stop got HTTP 403 "Site Disabled" from the same host. If Ring's callback got the same answer, Ring would not have retried it. The connector then had no second source for a paired camera. No record shows what Ring received, so this stays an explanation, not a proven cause. The regression withholds the callback, which covers it either way.

An outage that answers 5xx or times out behaves differently. Ring then retries after 1 second, 5 seconds, 30 seconds, 2 minutes, 10 minutes and 1 hour. D01 covers both.

### Files to examine

- `bridge/src/connector/managers/ingest/ingest.ts`
- `bridge/src/connector/access/outbox-store/outbox-store.ts` and `outbox-migrations.ts`
- `bridge/src/connector/access/ring-partner/links.ts`, `app.ts`, `camera-callback.ts` and `event-media.ts`
- `bridge/src/core/managers/event/event-writer.ts` and `event-manager.ts`
- `bridge/src/core/access/event-log/event-log.ts`
- `bridge/src/core/clients/connector-link/core-session.ts`
- `bridge/src/host/ring-ingress.ts`

### Size

These controls make some approved requirements concrete and add others. The Implementer's new estimate is R01 5 instead of 4, R02 7 instead of 5, and V03 8 instead of 7. The total would be 46 points instead of 42. The plan keeps 42 until the owner decides. The Reviewer should say whether 46 is realistic.

## Notes

The computed verdict reflects coverage of the five concerns at planning time only. The displayed date records scaffold creation. Independent review and sign-off are still required before implementation. All five runtime checks remain outstanding. No exception or implementation authorization is claimed.
