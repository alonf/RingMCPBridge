# Hardening Gate: Iteration 005

**Schema**: v1
**Gate ID**: `pre-implementation-hardening`
**Feature Ref**: `specs/001-ring-mcp-bridge/spec.md`
**Iteration Ref**: `specs/001-ring-mcp-bridge/iterations/005`
**Requested Review Class**: `strongest-available`
**Effective Review Class**: `independent host, default model of codex-cli 0.180.0, class not attested`
**Overall Verdict**: `ready`
**Approval Ref**: `—`
**Reviewed By**: Codex, first checkpoint signed off. Round 1 reviewed `f5c9568`, and three read-only checks covered the corrections
**Reviewed At**: 2026-12-28T01:59:04Z
**Post-Implementation Verification**: `verified`
**Verified At**: 2026-12-31T15:02:44Z

`verified` means that runtime evidence is recorded for all five concerns. It does not mean that they are free of defects.

- **Local and simulated only.** The [quality evidence](quality-evidence.md) has the results. The evidence from a real installation is deferred to iteration 006 by the three decisions in the operability row.
- **33 findings stay open**, and some touch the controls below. Examples are `bbe80d39` and `cfa2c62b` for security, `27d82355` and `460be75e` for errors, and `b3011cfd`, `984ce8b1` and `8b592c58` for retries. The [review](../review.md#not-covered) lists all of them with their place.
- **Who checked.** Codex read the code and ran no tests. Specrew's controller ran the V03 and H01 tests of the suite and most I01 tests on `aaff365`. Its set leaves out three files of photo tests: `event-media.test.ts`, `media-handoff.test.ts` and `direct-media-size.test.ts`. Only the Implementer ran those, the older versions, the rollback and SQL Server.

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
| `security-surface` | `security` | `addressed` | `runtime-evidence` | `recorded` | Recheck account, household, grant, camera, kind and lens before publication. Reject revoked grants, never read history from before the current link, and redact identifiers (K1, K7). Send stills above 1280 pixels only to a service approved for that camera, and keep them out of the agent cache. | `true` | R01 and V03 exercise cross-scope, revoked and shared routes. I01 exercises unapproved services, revoked grants and cache separation. | `—` |
| `error-handling-expectations` | `robustness` | `addressed` | `runtime-evidence` | `recorded` | Roll back partial scans. Follow every history page. Surface gaps, ambiguous evidence, discarded callbacks and exhausted retries. Never report a failed scan as finished. Distinguish estimate from exact time (K4, K5, K8, K10). Keep proportions when Ring rejects a still size, with one bounded retry. | `true` | R02 and V03 must retain progress and distinguish unsupported history from an empty response. | `—` |
| `retry-idempotency-requirements` | `resilience` | `addressed` | `runtime-evidence` | `recorded` | Commit identity, outbound work and scan progress in one home outbox transaction, with a stated write order for the separate recording file. Deduplicate events, members and markers. Bound retries (K1, K2, K3, K6). | `true` | V03 repeats callbacks, scans and acknowledgements on both sides of a crash. | `—` |
| `test-integrity-targets` | `verification` | `addressed` | `runtime-evidence` | `recorded` | D01 must fail on the absent press of a paired doorbell and on the duplicate press. V03 requires exact identity and summary membership for two readers. Each hazard below has a test that fails without its control. | `true` | Independently reproduce SC-002 controls and keep V02 unknowns separate in quality evidence. | `—` |
| `operational-resilience-concerns` | `operability` | `addressed` | `runtime-evidence` | `recorded` | Exercise lease loss, timer restart, audit integrity, copy lag and old connector behavior. Preserve supported delivery and reject unsupported controls. | `true` | H01 exercised every control in this row locally. Two of its tests fail as known defects, `a81967df` and `ca9a6025`, which go to iteration 006. Field evidence is deferred there by `defer-requirement-sc-002-aac626ab`, `defer-requirement-sc-001-d39f0b75` and `defer-requirement-fr-043-4f15e45d`. | `—` |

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
| K1 | The home drops a row from the outbox once it is acknowledged, and a history ID differs from a callback ID. The first scan after an upgrade would add every press of the last 24 hours again as a late HIGH event. | Match history to the callback references already kept in `paired_recordings` by device, kind and `start <= time <= end`, which is Ring's own rule. Keep every stored event ID. If one Ring ID appears for two kinds or two link periods, keep both observations apart. Start no earlier than the latest of the current link time, the pairing's `activeFrom` and 24 hours ago. | R01 | Upgrade a populated copy, also after a downgrade. Expect zero new events. |
| K2 | History can show a press before its callback arrives. Publishing it at once makes the event late, so the live alert is lost. | While the link is up, hold history-only evidence until 3 minutes after the recording ends [P]. That covers Ring's first five delivery attempts. An older recording is published at once. | R02 | The callback arrives just after a scan. Expect one live push and no late copy. |
| K3 | A callback can arrive after its press was already recovered from history. Its ID differs, so it would be stored as a second press. | Match it by the rule in K1, record it at home and keep the original event ID. Send nothing to the core and leave the estimated time and interval unchanged. | R02 | Deliver the callback after the recovered event was sent, and again after it was acknowledged. Expect one event, one summary and no second alert. |
| K4 | After a failed history read the home still queues `catchup_done` and waits an hour. The core then closes the batch as if the scan had finished. | Retry with bounded backoff. Keep the scan open and report incomplete coverage. A failed read never closes a batch that depends on it. Give each batch an ID, carried by its members and its marker, so that a marker closes only its own batch. A recording still held under K2 keeps the batch open until it is released. A press found after the batch closed starts a new batch. | R02 | Ring answers 503, then recovers. Expect no early marker and one complete batch. Six LOW events and one held HIGH press give one summary of 7. |
| K5 | `camera_history_checkpoint` already moved past paired events that were skipped, so it is wrong for official history. Ring lists an event only when its recording ends. Its guidance covers 95% of presses in about 2 minutes and 99% in up to 12 minutes. | Keep separate progress for official history. Reread an overlap of at least 15 minutes [P], and scan again after a reconnect until that window has passed. | R01, R02 | The press appears in history 12 minutes after reconnect. Expect it once. |
| K6 | The outbox and the recording references are two SQLite files, so one transaction cannot cover both. A second reference under the same event ID throws, and media lookup requires the ID derived from the callback. | Save the private reference first, then commit the association, outbox row and progress together. On restart, send any reference from the last 24 hours that has no association again under its original ID. The core drops it if it already holds that event, so nobody has to guess which write was lost. Let a history-first event keep its ID and its media after the callback arrives. | R01, R02 | Stop between the two writes. Then fetch the clip of a history-first event before and after a late callback. |
| K7 | History rows arrive without the checks that a callback passes. | Apply the same account, household, grant, pairing, shared-home and event-rule checks at publication time, not only at read time. | R02 | Revoke the grant, change the household or remove the pairing between the read and the write. Expect zero events. |
| K8 | A signed callback can be answered with 200 and dropped without a record: no active account link, a household mismatch, too old, or a time later than the home clock. An unexpected payload gets 400, and Ring does not retry a 4xx. | Count and log every discard by reason, without identifiers. Tolerate a small clock difference [P: 60 seconds]. Answer 5xx when a later retry could succeed. Keep refusing revoked and mismatched callbacks. | R02 | Send a press 2 seconds ahead of the home clock, one before the account link has loaded and one with an unknown version. Expect the first two to be kept and the third to be counted. |
| K9 | A callback that Ring retries after an outage carries the old press time, but home stamps the current time as received. It would be pushed as a live press up to 73 minutes later. | P01 defines when a delayed callback counts as late. R02 marks it late and includes it in a recovery batch. | P01, R02 | Deliver a callback 12 minutes after its press. Expect a late event and one summary, not a live push. |
| K10 | The official history reader takes the first page only and ignores `links.next`. One malformed row fails the whole page. An empty page can still have a next page. | Follow `links.next` on the same host and path until it is absent or the window is passed, with a page limit. Skip and report one bad row. Never move progress past a row that could not be read. | R02 | Place the press on page two, after an empty page and beside a malformed row. |
| K11 | A history motion row may lack the person subtype that sets priority and household rules. | Recover paired motion as well as presses. Use the subtype when Ring gives it. Otherwise store plain motion and never claim a person. If a rule would drop either plain motion or a person there, drop the event and count it, so a missing subtype never bypasses a rule. | P01, R02 | A person recording without a subtype gives plain motion. With a subtype it keeps its priority. With a rule that hides people, neither is stored. |
| K12 | The core saves the recovery summary first and pushes it afterwards. A restart between the two loses the push, because the repeated marker is already recorded as done. | Save the pending push in the same transaction as the summary. Clear it only when each subscription has accepted it or finally failed, not when it is handed to the queue. Finish it after a restart under the same event ID. | R02 | Stop the core after the save, and again after the hand-over but before the webhook answers. Expect the push to arrive under one event ID. |
| K13 | On reconnect the home sends waiting events before its inventory. A late event from a household the core does not know yet is stored but never joins a summary. | Establish the household before accepting its late events, or hold them until it is known. | R02 | A new household has a press waiting at reconnect. Expect it in one summary. |
| K14 | New events wait behind an unacknowledged recovery marker, and nothing sends them when the acknowledgement arrives. A live press can wait for the next 10-second tick. The first resend can also slip from 10 to 20 seconds. | Order recovery members against their own marker only. Allow at most 40 unacknowledged recovery events, so that 10 of the 50 send slots are always free for live events [P]. A full window left by the previous version is cleared when a new session marks all events unsent. Send waiting work as soon as an acknowledgement arrives. Time the first resend from the actual write. | R02 | Lose the marker's acknowledgement, then press. Repeat with 100 waiting recovery events, of which 40 are sent and unacknowledged, and after an upgrade that left 50 in flight. Expect the live push within the SC-001 limit. |
| K15 | Calls to Ring's official API do not pass through the shared limiter that FR-026 requires. A history scan would add load outside it. | Send official history, household and media calls through the shared limiter. Work for a live callback goes to the front of the queue. If it cannot finish within 4 seconds [P], answer 503 so that Ring retries, because Ring stops waiting after 5 seconds. Background reads run in short, limited steps. | R02 | Two callbacks arrive during a scan. Expect no overlap beyond the limit and no delayed alert. |
| K16 | For an unpaired camera, a history entry with only `event_id` is dropped, and one that appears after the scan is skipped for good. | Accept both ID fields. Use the same overlap and follow-up scans as K5. A row that could not be read makes the scan incomplete, and it is tried again. It does not hold the camera's place (changed after the ninth review), so it is normally not reported (`5248c61c`). | R02 | Both cases on an unpaired camera. Expect each press once. |
| K17 | A still larger than 1280 pixels is accepted when Ring ignores the requested size. Any registered agent with media rights can also be a receiver, so nothing separates an agent from an external service. | Let the owner mark a receiver as an external service, with "agent" as the default. Carry the still's variant through the link, the cache, the grant and the download, and check the decoded size at each delivery. Treat an oversized cached still as a service variant. | P02, I01 | Ring returns 1920 by 1080. An approved agent that opens the service's item link must not receive it at that size. |
| K18 | Pre-roll video moves a recording's start earlier after the bridge has used it. | Update the interval in the private record at home, under the same history ID. The published estimate and interval never change. Never move a callback that is already matched, never merge two presses and never reach back before the current link. | R01, R02 | Move the start so that it covers an earlier press. Expect both presses and unchanged IDs. |

### Scope chosen by the owner

On 28 December 2026 the owner chose the reduced scope at 53 points.

- **No later correction.** A press recovered from history keeps its estimated time and recording interval, even if Ring's callback arrives afterwards. No reader needs to look up a changed event.
- **All-in-one mode.** It has no official camera pairing and no live push to local clients. V03 checks recovery there on an unpaired camera and in the event log only. The missing push and the missing saved position for local readers stay known defects.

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

The controls need more work than the 42 points first approved. The Implementer first proposed 46 and then 51. The Reviewer estimated 65 for the full scope. The owner chose the reduced scope at 53, which is the Implementer's estimate based on the Reviewer's numbers. The Reviewer then estimated 57 for that scope, with R02 at 13 instead of 9 and every other task unchanged. The Implementer accepts 57, and the owner approved it with `before-implement` on 28 December 2026. The plan, the task list and the limit now say 57.

| Task | First plan | Full scope | Approved |
| --- | ---: | ---: | ---: |
| P01 | 2 | 3 | 2 |
| D01 | 4 | 4 | 4 |
| R01 | 4 | 7 | 7 |
| R02 | 5 | 17 | 13 |
| V03 | 7 | 11 | 8 |
| P02 | 1 | 2 | 2 |
| I01 | 4 | 6 | 6 |
| H01, V02, RV, RW | 15 | 15 | 15 |
| Total | 42 | 65 | 57 |

## Independent review, first checkpoint

Codex reviewed `f5c9568` in run `run-20261228-005145139-fd4c28e4` and reported 21 findings: 1 blocking, 16 major and 4 minor. It read the whole bridge and ran no tests. The Implementer checked each finding against the code and disputes none.

| Finding | Severity | Where it is handled |
| --- | --- | --- |
| `4739dd3a` lost callback loses the press | blocking | The purpose of this iteration: D01, R01, R02 and V03 |
| `5785c0d9` failed scan closes the batch | major | K4 |
| `c8a5ef89` entry with only `event_id` | major | K16 |
| `939b78b7` late history on an unpaired camera | major | K16 |
| `b79d2698` press ahead of the home clock | major | K8 |
| `f8e5becb` retried callback pushed as live | major | K9 |
| `26653b54` crash between two files | major | K6 |
| `19fe0d3e` summary push lost on restart | major | K12 |
| `eea3258d` late event before inventory | major | K13 |
| `b4bf31ab` marker blocks a live press | major | K14 |
| `e40e51ba` official calls outside the limiter | major | K15 |
| `e2c6f5fe` still larger than 1280 pixels | major | K17 |
| `45ac405f` first resend after 20 seconds | minor | K14 |
| `abb4676a` only the first history page | minor | K10 |
| `ed674d32` restart test bypasses recovery | minor | D01 and V03 |

### Follow-up check

Codex then read the revised hazards without changing files and without using a Specrew review round. Its answer was "not ready". It asked for clearer rules on earlier callbacks, batch closing, durable delivery, live priority, missing subtypes, service identity, correction lookup and all-in-one coverage. K1, K2, K4, K6, K11, K12, K14, K15, K17 and K18 now contain those rules. The owner's scope choice removed correction lookup and all-in-one push from this iteration.

The next check closed seven of the nine gaps. Codex asked for a fixed limit on recovery events (K14), for the home to own the record of a late callback (R02), and for a decision on size. It also found four wording conflicts. The first two points and the conflicts are corrected. Codex left the timing thresholds, the batch fields and the service marking to P01 and P02, which come before the code they affect.

The last check found every point resolved and answered "GATE: READY". It treats the size as settled once the owner approves 57 and the limit, plan and task list are raised before any code.

### Existing defects outside this iteration

These six are in released code and are not part of the approved scope. With the scope chosen on 28 December 2026 they go to the next iteration, at about 12 points.

| Finding | Severity | Defect | Requirement | Points |
| --- | --- | --- | --- | ---: |
| `cfa2c62b` | major | Deleting all cached media, or the 7-day limit, does not clear the camera frames held in memory at home | FR-021 | 2 |
| `a81967df` | major | While one health problem is active, the alert query hides a second one, such as a lost Ring session | FR-043 | 2 |
| `ca9a6025` | major | An automatic light switch-off is missing from the 90-day control audit | FR-035 | 2 |
| `b3011cfd` | major | Two simultaneous reads by one client can move its saved position back, which repeats events | FR-011 | 2 |
| `af31cfe4` | major | All-in-one mode does not push live events to local clients | FR-012, FR-045 | 3 |
| `77544bc8` | minor | All-in-one mode repeats the first page when a client gives no cursor | FR-011 | 1 |

H01 tests overlapping alerts and the audit, and records these defects as failed until they are fixed.

### Second checkpoint

Codex reviewed the finished code at `55b7607` and reported 14 new findings. It found 12 earlier ones resolved. It listed five of the six defects above as still open. The sixth, `77544bc8`, is deferred with them and is not fixed either. Two of the new findings lost presses, under K1 and K10. The [quality evidence](quality-evidence.md#rw--findings-of-the-second-review-and-their-fixes) lists every finding with its correction and test.

### Third checkpoint

Codex reviewed `d43c21e` and reported 10 new findings and three incomplete corrections. One of them stored a press twice, under K1: Ring listed the second of two overlapping recordings only in a later read. All 13 are fixed. Each has a test that failed first, except `52ea1db4`, which asked for a test and showed no defect. The [quality evidence](quality-evidence.md#third-review-of-28-december) lists them. The five older defects stay deferred. The owner approved a fourth review.

### Fourth checkpoint

Codex reviewed `dbcc3a0`. It confirmed 9 of the 11 corrections that it had to check and reported 11 new findings, two of them blocking. The [quality evidence](quality-evidence.md#fourth-review-of-28-december) lists them. Seven are fixed, each after a test that failed first. The owner moved `fe5e7be2`, `6e29a6ab`, `73c5df88` and `809c0789` to the next iteration, accepted the limits `27d82355` and `460be75e`, and approved a fifth review. After it, only a problem that loses or duplicates an alert, or exposes private data, blocks sign-off.

### Fifth checkpoint

Codex reviewed `da24808`. It confirmed all seven corrections and reported seven new findings. By the owner's rule five of them block sign-off. The [quality evidence](quality-evidence.md#fifth-review-of-28-december) lists them. Six are fixed, each after a test that failed first. The owner moved `de275657` to the next iteration and approved a sixth review under the same rule.

### Sixth checkpoint

Codex reviewed `2b013eb`. It confirmed all six corrections and reported seven new findings. By the owner's rule six of them block sign-off. The [quality evidence](quality-evidence.md#sixth-review-of-29-december) lists them. Six are fixed, each after a test that failed first. The owner moved `9eb04040` to the next iteration and approved a seventh review under a narrower rule.

### Seventh checkpoint

Codex reviewed `f4f55a1`. It confirmed all six corrections and reported ten new findings. By the owner's narrower rule two of them block sign-off, `0d9f74ca` and `383d31ec`. Whether `b13938b0` does for unpaired cameras was for the owner to decide. The [quality evidence](quality-evidence.md#seventh-review-of-29-december) lists all ten beside the version in use. These three are fixed, each after a test that failed first. The owner moved the other seven to the next iteration and approved an eighth review under the same rule.

### Eighth checkpoint

Codex reviewed `9a36352`. It confirmed `383d31ec`, keeps `0d9f74ca` and `b13938b0` open and reported six new findings, three of them blocking. The [quality evidence](quality-evidence.md#eighth-review-of-29-december) lists them. Four are fixed, each after a test that failed first. The upgrade limit `0baf86ad` is documented. The owner moved its fix and `9fab76a6` to the next iteration and approved a ninth review under the same rule.

### Ninth checkpoint

Codex reviewed `9b8cf79`. It confirmed `ebb41b03`, `86bc21f8` and `99f4d458`, keeps `8b592c58` open and reported four new findings, one of them blocking. The [quality evidence](quality-evidence.md#ninth-review-of-29-december) lists them. `8b592c58`, `65b6e1d5` and `e5ea7cc4` are fixed, each after a test that failed first. The owner moved `984ce8b1` and `bd546640` to the next iteration and approved a tenth review under the same rule. The treatment of K16 changed. A damaged entry still makes the read incomplete, and so do pages that fail after entries out of order. Neither holds the camera's place any more, because a dropped press could then come back. The cost: an entry that Ring gives properly only more than about an hour later is not recovered. `77cf043` never recovers it.

### Tenth checkpoint

Codex reviewed `f662ab3`. It confirmed `65b6e1d5`, keeps `8b592c58` and `e5ea7cc4` open and reported four new findings, two of them blocking. The [quality evidence](quality-evidence.md#tenth-review-of-30-december) lists them. `8b592c58`, `d890695c`, `bda3af2c` and `e5ea7cc4` are fixed, each after a test that failed first. The owner moved `5248c61c` and `ddae6faf` to the next iteration. An eleventh review follows under the same rule. The text of K16 is corrected: the home does not report a damaged entry that stays, because the retry no longer needs it.

### Eleventh checkpoint

Codex reviewed `2e890d2`. It confirmed `d890695c`, keeps `8b592c58`, `bda3af2c` and `e5ea7cc4` open and reported six new findings, one of them blocking. The [quality evidence](quality-evidence.md#eleventh-review-of-31-december) lists them. `b78eca44` is fixed, after tests that failed first. The owner accepted what is left of `8b592c58` and `e5ea7cc4`. What is left of `bda3af2c` is the same in `77cf043`. The owner moved the other five to the next iteration and approved a twelfth review, of the known defects and their corrections only.

### Twelfth checkpoint

Codex reviewed `aaff365`, limited to the known defects and their corrections. It confirmed `b78eca44` and reported one new finding, `cd04333f`, which is the same in `77cf043`. On 31 December 2026 the owner typed `stop the review here` and later approved the review sign-off. The [review](../review.md) is the current record.

## Notes

The computed verdict `ready` reflects coverage of the five concerns at planning time only. Codex signed off the design controls. It never approved the code: its last verdict is `findings`, and the sign-off rests on the decision of the owner. The three follow-up checks ran outside the Specrew review rounds, so Specrew's own record shows only round 1 with its findings. The owner approved `before-implement` on 28 December 2026.

The Implementer has since recorded local runtime results for all five concerns in the [quality evidence](quality-evidence.md): V03 for recovery and retries, I01 for photos and H01 for operation. At closeout the table changed from `pending-post-implementation` to `recorded`, with the limits stated at the top. No exception is claimed.
