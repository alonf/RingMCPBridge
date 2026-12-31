# Drift Log: Iteration 005

**Schema**: v2

<!--
  Markdown authoring note (Specrew lifecycle convention):

  When you add new drift events to this file, watch for MD032 (blanks-around-lists).
  A sentence ending with a colon, immediately followed by a bullet list, is the most
  common violation. Always put a BLANK LINE between the colon line and the list:

      BAD:                              GOOD:
      Resolution steps:                 Resolution steps:
      - Step one                        <— blank line here
      - Step two                        - Step one
                                        - Step two

  The F-033 pre-boundary markdownlint gate runs markdownlint-cli --fix on .md
  changes before every boundary-sync write, so most violations auto-fix — but the
  blank line you write in the first place avoids the cleanup churn.
-->

## Summary

**Total drift events**: 18
**Resolution rate**: 94% (17/18 resolved, 1 goes to iteration 006)
**Specification drift**: DRIFT-005-01 extends FR-013 to delayed callbacks. DRIFT-005-06 amends US3 and FR-016 for photo size

## Events

### DRIFT-005-01 — A callback that Ring delivers late was not covered by FR-013

- **Observed**: FR-013 called an event late when it was recovered after a gap or held at home for more than 2 minutes. A signed callback that Ring retries 10 minutes after the press fits neither, so it would be pushed as a live press (hazard K9).
- **Requirement citation**: FR-013. The approved P01 task asks when a delayed callback counts as late.
- **Resolution**: spec-updated. A signed callback received more than 3 minutes after the event is late. The limit keeps Ring's first five delivery attempts live and equals the time that history evidence is held back (K2). [FR-013](../../spec.md), the [data model](../../data-model.md) and the [link contract](../../contracts/connector-link.md#recovery-batches-and-estimated-times) state it. No other kind of event is affected.
- **Class closure**: V03 delivers a callback 156 seconds and 12 minutes after its press. The first must be live, and the second late with one summary.

### DRIFT-005-02 — P01 changes one source file outside its planned folders

- **Observed**: P01 lists `contracts/**` and `schemas/**`. The published schemas are generated from `bridge/src/contract/event.ts`, and a test compares them with the planned schema. The three have to change together.
- **Requirement citation**: FR-047.
- **Resolution**: P01 added the two optional event fields to `bridge/src/contract/event.ts` and their cases to `bridge/test/contract/event-shape.test.ts`. They are declarations only. Nothing in the bridge produces these fields yet.
- **Class closure**: `npm run schemas:check` fails when the module, the planned schema and the published files differ.

### DRIFT-005-03 — Callback calls pass the shared limiter's backoff, and each Ring API has its own spacing

- **Observed**: K15 asks for every official call to go through the shared limiter. Taken literally, one slow recording request would hold the only slot for up to 8 seconds, and an outage of one API would pause the other. A signed callback would then miss its 4 seconds.
- **Requirement citation**: FR-026, FR-042.
- **Resolution**: One queue for both APIs, with a spacing, backoff and circuit for each. A callback's household check and token refresh can start beside a running call and pass the backoff. The contract states this under "Calls to Ring". The official spacing of 0.2 seconds is a proposed value for the reviewer.
- **Class closure**: `bridge/src/connector/access/ring-adapter/call-limits.test.ts` and `bridge/test/scenarios/paired-callbacks.test.ts` fail if a callback waits for a slow call.

### DRIFT-005-04 — One D01 control failed for the wrong reason

- **Observed**: The D01 scenario "history lists it only after the first scan" was marked as an expected failure. It failed because its helper refuses to wait longer than 10 minutes in one piece, not because of the bridge. It therefore never showed the K16 defect on the unfixed code.
- **Requirement citation**: FR-042, SC-002.
- **Resolution**: R02 fixed the helper and the scenario passes. The corrected scenario was then run on the unfixed revision `34510cd`, with only its wait helper changed. All seven controls fail there on a missing or live press, this one included.
- **Class closure**: `driveFor` in `bridge/test/support/drive-clock.ts` now waits for any length, so a long wait cannot end a scenario early.

### DRIFT-005-05 — R02 was marked done before the K6 clip test existed

- **Observed**: K6 requires the clip of a press that only history showed. No test asked for it when R02 was marked done, and the home answered "missing" for every such clip, because it compared the event ID with one derived from another rule. A second gap let a press count as dropped by a rule while the home's inventory lacked the camera.
- **Requirement citation**: FR-018, FR-042, FR-046.
- **Resolution**: Both are fixed, each with a test that failed first: `paired-callbacks.test.ts` (K6), `recovery.test.ts` and `ingest.test.ts`.
- **Class closure**: NONE — V03 lists the test for each hazard row by name, so that a missing one shows.

### DRIFT-005-06 — Photos for external services may exceed 1280 pixels

- **Observed**: FR-016 limited every photo to 1280 pixels, and the bridge asked Ring for 1280 by 720 whatever the camera. Draft PR #2 reports that a square doorbell picture arrives flattened, with too little detail for face recognition in an external service.
- **Requirement citation**: FR-016, FR-018, FR-020, FR-047.
- **Owner's decisions**: On 27 December 2026 the owner chose design option B for recovery. The [conditional image amendment](design-analysis.md#conditional-still-image-amendment) in the same analysis stayed open. On 28 December the owner decided it: "I'd like to have it, since it will solve the KnownFaces issue". The owner then chose the reduced scope that includes it and approved 57 points with `before-implement`.
- **Resolution**: US3, FR-016, the tool and link contracts and the data model are amended. The owner marks a receiver as an external service. This closes K17, which found that nothing separated an agent from a service. The link capability and the mark's name are proposed values for the reviewer. Ring's documentation gives the 1920 by 1080 limit.
- **Class closure**: `bridge/test/scenarios/still-images.test.ts` fails when an agent receives a larger photo or a circle is not round.

### DRIFT-005-07 — The deployed core refused a home with the new photo capability

- **Observed**: The link contract said that an older core ignores an unknown value in the `control_actions` of `hello`. The deployed core `77cf043` does not know that field and closes the link on it. Commit `8e23ee7` listed the photo capability there for every home with official camera access, so such a home could not connect to that core. The H01 runs had tried the new home only with the core at the start of this iteration.
- **Requirement citation**: FR-046, FR-012.
- **Resolution**: The home announces the capability with its own message after `hello_ok`, beside `media_capable`. An older core logs the unknown message and keeps the session. The paired camera, link, event and recovery tests now pass with a new home and the deployed core, apart from the two intended differences in the H01 evidence.
- **Class closure**: `core-link.test.ts` compares the hello of a home without controls with the exact fields that the deployed core accepts.

### DRIFT-005-08 — The second review found lost presses, and rework needs more than its three points

- **Observed**: Codex reported 14 new findings on `55b7607`. In two of them a press was lost without a trace: when a page of old recordings came first, and when a callback fitted two overlapping recordings. K1 and K10 name both risks, but their tests used one page order and one overlapping pair only.
- **Requirement citation**: FR-016, FR-018, FR-036, FR-042, SC-002.
- **Resolution**: All 14 are fixed, each after a failing test. The [evidence](quality/quality-evidence.md#rw--findings-of-the-second-review-and-their-fixes) lists them. The Implementer estimates the rework at 12 points instead of 3, which makes the iteration 66 instead of the approved 57. The owner approved 66 points and a third review on 28 December 2026.
- **Class closure**: `recovery-completeness.test.ts` now runs both cases through the whole bridge, and both fail on the reviewed code.

### DRIFT-005-09 — The third review found that the order of Ring's evidence still mattered

- **Observed**: Codex reported 10 new findings on `d43c21e` and three incomplete corrections. The blocking one stored a third event for two presses, when Ring listed the second of two overlapping recordings only in a later scan. The correction of `477bd33c` and its test had covered one scan that lists both.
- **Requirement citation**: FR-016, FR-018, FR-036, FR-042, SC-002.
- **Resolution**: All 13 are fixed. Each has a test that failed first, except `52ea1db4`, which asked for a test and showed no defect. The [evidence](quality/quality-evidence.md#third-review-of-28-december) lists them. The home now decides from all callbacks and recordings around a time, and gives nothing a fixed partner. When it cannot tell two recordings apart, it publishes neither and reports it. The owner approved 77 points and a fourth review on 28 December 2026.
- **Class closure**: `recording-journal-orders.test.ts` and `recording-journal-orders-more.test.ts` run small sets of presses, callbacks and recordings in every order, with a restart at each step. They fail when a press gets two events, or is lost without a report.

### DRIFT-005-10 — The fourth review found that the home forgot what it had not decided yet

- **Observed**: Codex reported 11 new findings on `dbcc3a0`, two of them blocking. A recording that waited for its callback was not written down, so a press was lost when Ring stopped listing it. After a failed first read, nothing remembered from when the history was wanted, so a press almost 24 hours old was lost without a report. The order tests missed the first, because in them Ring always repeated everything it had listed before.
- **Requirement citation**: FR-008, FR-011, FR-013, FR-036, FR-042, SC-002.
- **Resolution**: Seven are fixed, each after a test that failed first. The owner moved four to the next iteration and accepted two limits on reading Ring's history. The [evidence](quality/quality-evidence.md#fourth-review-of-28-december) lists all 13. The owner approved 83 points and a fifth review on 28 December 2026.
- **Class closure**: `recording-journal-orders-more.test.ts` now also runs random cases in which a later read leaves out what an earlier one listed. On the unfixed code it finds the lost press by itself. NONE for the failed first read beyond its own tests, because the order tests do not cover the 24-hour limit.

### DRIFT-005-11 — The fifth review found gaps between two files, two pairings and two lenses

- **Observed**: Codex reported seven new findings on `da24808`, four of them blocking. The home could publish a held press from before a new pairing, lose one after a crash between its two files, and lose one when Ring named a lens late. For an unpaired camera, an older event hid a newer one on the same page. The core could send one recovery summary twice.
- **Requirement citation**: FR-008, FR-010, FR-011, FR-013, FR-036, FR-042, SC-002.
- **Resolution**: Six are fixed, each after a test that failed first. Two of these corrections were incomplete at first and were completed before the review. The owner moved `de275657` to the next iteration. The [evidence](quality/quality-evidence.md#fifth-review-of-28-december) lists all seven. The owner approved 89 points and a sixth review on 29 December 2026.
- **Class closure**: `recording-journal-orders-more.test.ts` now also runs random cases in which Ring names a lens late. On the unfixed code it finds the lost press by itself. NONE beyond their own tests for the crash, the pairing, the page order and the summary, because the order tests use only the outbox file.

### DRIFT-005-12 — The sixth review found more ways around the pairing, the order and the person setting

- **Observed**: Codex reported seven new findings on `2b013eb`, three of them blocking. Ring can list a recording again with a later start, which hid that it began before a new pairing. A saved press could fall out of the time that recovery looks at. The reader of community history forgot a disorder at the next page. A signed motion that names no subtype passed the owner's setting for people. A new installation tracked nothing in its first minute. A household missing from one inventory lost its summary.
- **Requirement citation**: FR-008, FR-009, FR-010, FR-011, FR-013, FR-036, FR-042, SC-002.
- **Resolution**: Six are fixed, each after a test that failed first. The owner moved `9eb04040` to the next iteration. The [evidence](quality/quality-evidence.md#sixth-review-of-29-december) lists all seven. The owner approved 95 points, a seventh review and a narrower stopping rule on 29 December 2026.
- **Class closure**: A search of 3602 random cases around the start of a pairing ran once on the corrected code, with crashes and with recordings listed twice. It found nothing sent that began earlier, nothing sent twice and nothing missing. NONE beyond their own tests for the other five.

### DRIFT-005-13 — The seventh review found a repeat after a pairing change, an empty label and late listings

- **Observed**: Codex reported ten new findings on `f4f55a1`. After a doorbell's pairing ends or moves, a press that its callback told could be told again from the community history. An empty subtype from Ring could hide that a held motion showed a person. A press at an unpaired camera that Ring listed more than about 15 minutes late could be lost.
- **Requirement citation**: FR-008, FR-013, FR-036, FR-042, SC-002.
- **Resolution**: These three are fixed, each after a test that failed first. The owner moved the other seven to the next iteration. The [evidence](quality/quality-evidence.md#seventh-review-of-29-december) lists all ten. The owner approved 98 points and an eighth review under the same rule on 29 December 2026.
- **Class closure**: Three earlier forms of the wider read were compared with `77cf043` and corrected. They would have repeated a press or motion, lost another, told a dropped one, or told a new household about the time before it had the camera. In the [final form](quality/quality-evidence.md#the-three-corrections-after-the-seventh-review), one rule covers every change of settings. 240 random histories, read at the same times by both versions, found nothing lost and nothing repeated, and they do find the faults of an earlier form. With its own read times the new version lost 9 of 1200 events that `77cf043` told, and the owner accepted that limit on 29 December 2026. DRIFT-005-14 corrects this: the comparison was too narrow, and the loss is now fixed.

### DRIFT-005-14 — The wider read hid presses, and the comparison that checked it was too narrow

- **Observed**: Codex reported six new findings on `9a36352`. A person alert could hide the press that followed under the same Ring ID. An extra read could lose a press after a change of rules, without any outage. A restored pairing could tell an old press again. An empty lens name could create a second press. The Implementer's comparison with `77cf043` had found none of this, because its histories had no extra reads, no new sessions and no visit with one Ring ID.
- **Requirement citation**: FR-008, FR-013, FR-036, FR-042, SC-002. DRIFT-002-17 already said that Ring keeps one ID for a whole visit.
- **Resolution**: The four are fixed, each after a test that failed first. The upgrade limit `0baf86ad` is documented, and its fix goes to the next iteration with `9fab76a6`. The [evidence](quality/quality-evidence.md#eighth-review-of-29-december) lists all six. The owner approved 104 points and a ninth review under the same rule on 29 December 2026.
- **Class closure**: Only the reads that `77cf043` makes too give a camera's place its time, and every other read can only add a press. The harder comparison has the three missing parts and finds 43 losses in the reviewed version. The [corrected version](quality/quality-evidence.md#the-four-corrections-after-the-eighth-review) lost and repeated nothing. The comparison is not in the repository, because it needs both versions. Tests for each fault are.

<!--
  Every new ### DRIFT-... event includes:

  - **Class closure**: the executable mechanism that makes the next instance impossible or loud

  If the change fixes only this instance, write NONE — <why class closure is not in scope>.
  A bare Resolution: FIXED is not class closure.
-->

### DRIFT-005-15 — What the wider read adds could still change what the version in use tells

- **Observed**: Codex reported on `9b8cf79` that a failure in the optional older hour of the history could bring back a press that a rule had dropped, and that an extra read could turn a live press alert into a late summary. The correction of `8b592c58` also missed a run that ends before its first recovery pass. The Implementer reproduced all three. While fixing the first, the Implementer found four more ways to the same fault: a damaged entry, entries out of order before a page that fails or in a history without an end, and an empty page before one that fails.
- **Requirement citation**: FR-008, FR-013, FR-036, FR-042, SC-002.
- **Resolution**: The three are fixed, each after a test that failed first. The [evidence](quality/quality-evidence.md#ninth-review-of-29-december) lists all findings. The owner approved 108 points and a tenth review under the same rule on 30 December 2026.
- **Class closure**: A camera's place now moves whenever that of `77cf043` would. What the new version reads beyond that decides only whether the read is repeated and reported. Six boundary tests over the real Ring Adapter hold this rule. `77cf043` passes all six, and `9b8cf79` fails them. The random comparison now also has an older hour that fails, pushes that come late and a check whether a press came live. It found one repeat and two late presses in `182d556` and none in the [corrected form](quality/quality-evidence.md#the-three-corrections-after-the-ninth-review).

### DRIFT-005-16 — A press that a rule silenced could still come back, and the comparison never changed rules over time

- **Observed**: Codex reported on `f662ab3` that Ring's late listing could bring back a press that a rule had dropped, once the rule was removed. This happened on a paired doorbell, and on an unpaired camera when the rule went during a read. Two earlier corrections were incomplete: a press could be told twice when Ring's clock is ahead, and an extra read could still take a press from a push that came 3 minutes late or more. The Implementer reproduced all four and found four more forms: a rule that came and went between two regular reads, an extra read after the rule went, an account that is linked again while Ring's clock is ahead, and a press at a paired doorbell whose callback never reached the home. The documents also promised a report for a damaged history entry, which never comes.
- **Requirement citation**: FR-008, FR-013, FR-036, FR-042, SC-002.
- **Resolution**: All eight forms are fixed. Seven had a test that failed first. The comparison below found the extra read, and its test followed. The [evidence](quality/quality-evidence.md#tenth-review-of-30-december) lists all findings. The wrong statements are corrected, and the missing report goes to the next iteration as `5248c61c`. The owner approved 112 points and an eleventh review under the same rule on 30 December 2026.
- **Class closure**: The home now records a callback that a rule drops, and keeps the earlier rules with their times. A change of a camera's own rules ends the reread in the same transaction that saves the rules. A new random comparison with `77cf043` changes rules, pairings and account links over time, for a paired and an unpaired camera. It finds 420 silenced presses that came back in the reviewed version and none in the [corrected one](quality/quality-evidence.md#the-four-corrections-after-the-tenth-review). It is not in the repository, because it needs both versions.

### DRIFT-005-17 — A camera that no read had finished was treated as one whose rules never changed

- **Observed**: Codex reported on `2e890d2` that an extra read could tell a silenced press of an unpaired camera whose rule had dropped everything since tracking began. The home skips such a camera, so it has no place in the history, and the check for changed rules looked only at cameras with one. While checking the correction, the Implementer found a second form: after the camera's first finished read, later reads went back to the time when the rule still held.
- **Requirement citation**: FR-008, FR-013, FR-036, FR-042, SC-002.
- **Resolution**: Both forms are fixed, each after a test that failed first. The [evidence](quality/quality-evidence.md#eleventh-review-of-31-december) lists all findings. The owner approved 113 points and a twelfth review on 31 December 2026.
- **Class closure**: Without a finished regular read of a camera, no extra read tells anything of it, and later reads go back no further than that first read. `77cf043` has no such reads, so nothing it tells is lost. The random comparison missed this because its Ring gave the history of a camera that the real adapter skips. A second one now skips it too. It finds 21 silenced presses that came back in the reviewed version and none in the corrected one.

### DRIFT-005-18 — A press almost a day old can still be lost when the first read after a restart fails

- **Observed**: Codex reported on `aaff365` that the correction of DRIFT-005-17 has a cost. The home stops before it ever read a camera, and starts again almost 24 hours after a press there. The first history read fails. A retry a minute later sees the press but may not tell it, and at the next regular read the press is older than 24 hours. It is lost without a warning. This is `cd04333f`.
- **Requirement citation**: FR-013, FR-042, SC-002.
- **Resolution**: Not fixed. The Implementer ran the same case on `77cf043` and on the reviewed code. Both lose the press while the link stays open, and both recover it when the link reconnects in time. By the owner's rule it does not block. The owner ended the review with this finding open, and it is proposed for iteration 006.
- **Class closure**: NONE — not fixed in this iteration. A camera without a finished read should keep the time range of the failed read until a regular read covers it, or report it.

### Resolution Strategies (Unused)

The following resolution strategies remain available if drift is detected later in execution:

- **spec-updated**: Update the spec to reflect implementation choice
- **implementation-reverted**: Revert implementation to match spec
- **deferred**: Mark drift as deferred to next iteration
- **human-decision**: Escalate to Alon for resolution

### Notes

- This artifact was scaffolded before review starts so drift can be logged immediately when detected.
- Replace the zero-drift summary with real counts when the first drift event is recorded.
