# Retrospective: Iteration 005

**Schema**: v1
**Date**: 2026-12-31

All 11 tasks are done, and the owner signed off the review on 31 December 2026. The lost doorbell press of DRIFT-004-11 is reproduced and fixed in local tests. **Nothing is deployed, and the real outage test has not been repeated.** The planned work was finished in one afternoon. Reviews and rework then took two and a half days and more than half of the points.

## Estimation Accuracy

| Task | Estimated | Actual | Delta |
| ---- | --------- | ------ | ----- |
| P01 | 2 | Unrecorded | Unknown |
| D01 | 4 | Unrecorded | Unknown |
| R01 | 7 | Unrecorded | Unknown |
| R02 | 13 | Unrecorded | Unknown |
| V03 | 8 | Unrecorded | Unknown |
| P02 | 2 | Unrecorded | Unknown |
| I01 | 6 | Unrecorded | Unknown |
| H01 | 5 | Unrecorded | Unknown |
| V02 | 3 | Unrecorded | Unknown |
| RV | 4 | Unrecorded | Unknown |
| RW | 59 | Unrecorded | Unknown |

**Average variance**: Unknown. The [plan](plan.md) has no actual effort for any task. What can be measured is how the estimate itself changed:

- **RW grew from 3 to 59 points**, in ten increases. Every other task kept the estimate that the owner approved with `before-implement`.
- **The iteration grew from 57 to 113 points** after that approval, all of it in RW. The first plan had 42.

The commit times show the same shape. They include waiting, sleep and long test runs, so they are not effort. P01, D01, R01, R02, V03, P02, I01, H01 and V02, 50 points together, were committed between 13:42 and 16:29 on 28 December. The rework ran from there to 02:02 on 31 December.

## Phase Variance

| Phase | Estimated | Actual | Delta | Notes |
| ----- | --------- | ------ | ----- | ----- |
| Planning | 4 | Unrecorded | Unknown | P01 and P02. The contracts settled exact and estimated times before any code. |
| Discovery | 4 | Unrecorded | Unknown | D01. Seven controls fail on the unfixed code. One failed for the wrong reason at first (DRIFT-005-04). |
| Implementation | 26 | Unrecorded | Unknown | R01, R02 and I01. |
| Verification | 16 | Unrecorded | Unknown | V03, H01 and V02. Field conditions that no record shows stay open. |
| Review | 4 | Unrecorded | Unknown | Twelve complete Codex rounds. The estimate assumed far fewer. |
| Rework | 59 | Unrecorded | Unknown | Approved with 3 points, final estimate 59. |
| Total | 113 | Unrecorded | Unknown | Approved with 57 points before implementation. |

### What each review round added

The first round checked the design and the existing code before implementation. The other rounds:

| Round | New findings | Corrected afterwards | RW estimate |
| ---: | ---: | ---: | ---: |
| 2 | 14 | 14 | 12 |
| 3 | 10 | 13 | 23 |
| 4 | 11 | 7 | 29 |
| 5 | 7 | 6 | 35 |
| 6 | 7 | 6 | 41 |
| 7 | 10 | 3 | 44 |
| 8 | 6 | 4 | 50 |
| 9 | 4 | 3 | 54 |
| 10 | 4 | 4 | 58 |
| 11 | 6 | 1 | 59 |
| 12 | 1 | 0 | 59 |

"Corrected afterwards" includes earlier corrections that a round found incomplete. The twelfth round looked only at known defects, so its single finding does not mean that nothing else is there.

## Drift Summary

- Total drift events: 18. Seventeen are resolved.
- Resolved via spec update: 2, DRIFT-005-01 for delayed callbacks and DRIFT-005-06 for photo size.
- Resolved via revert: 0
- Deferred: 1, DRIFT-005-18 to iteration 006.
- Escalated to human decision: the ten raises for rework, DRIFT-005-08 to DRIFT-005-17, and the owner's stop of the review.

DRIFT-005-08 to DRIFT-005-18 all come from review findings. See the [drift log](drift-log.md).

## What the Review Left Behind

The twelfth round's verdict is `findings`, not a clean pass. The [review](review.md#not-covered) says where each one goes: 26 to iteration 006, four accepted limits and three documented limits. Specrew's list:

- Not covered (still open): finding-b3011cfd2125727c (major) Concurrent Azure SQL reads can move the saved client cursor backwards at bridge/src/core/access/subscriptions/cursor-store.ts:72-99
- Not covered (still open): finding-cfa2c62b4b06b8e3 (major) Delete-all and retention do not invalidate the connector's frame cache at bridge/src/connector/access/ring-adapter/direct-capture.ts:239-253
- Not covered (still open): finding-ca9a60259257416f (major) Automatic light switch-offs never reach the 90-day control audit at bridge/src/connector/access/outbox-store/outbox-store.ts:296-335
- Not covered (still open): finding-a81967df50c82030 (major) The health query hides simultaneous audit and Ring incidents at infra/modules/bridge-health.kql:8-19
- Not covered (still open): finding-af31cfe40b62ef3b (major) All-in-one mode does not connect live event delivery to local MCP clients at bridge/src/host/all-in-one.ts:133-142
- Not covered (still open): finding-27d82355d15b9406 (blocking) A single old page can hide newer paired presses on subsequent pages at bridge/src/connector/access/ring-partner/recording-history.ts:98-119,155-164
- Not covered (still open): finding-460be75e9723283e (major) An empty community page with a continuation is counted as complete at bridge/src/connector/access/ring-adapter/ring-api-adapter.ts:1012-1027
- Not covered (still open): finding-fe5e7be2622344b1 (major) Delayed inventory merges independent recovery summaries for the same household at bridge/src/core/access/event-log/event-log.ts:205-209,590-622 and bridge/src/core/managers/event/event-manager.ts:503-521
- Not covered (still open): finding-6e29a6ab881529bc (major) An on-time HIGH press arriving before the first inventory loses its live notification at bridge/src/connector/managers/ingest/ingest.ts:988-1009, bridge/src/host/core-service.ts:217-225 and bridge/src/core/clients/delivery/delivery.ts:552-580
- Not covered (still open): finding-73c5df887b27690f (major) A community ding rejected during normalization still advances its camera checkpoint at bridge/src/connector/access/ring-adapter/ring-mapping.ts:127-141, bridge/src/connector/engines/normalize/history-events.ts:29-35 and bridge/src/connector/managers/ingest/ingest.ts:510-517,535-545
- Not covered (still open): finding-de275657c6fa9a1b (major) A camera that times out before inventory identifies its household never gets a warning at bridge/src/connector/managers/ingest/ingest.ts:426-440 and bridge/src/connector/managers/ingest/recovery.ts:226-239,250-265,291-296
- Not covered (still open): finding-9eb0404010f91876 (major) A lens learned after publication never reaches the private reference used to fetch media at bridge/src/connector/access/outbox-store/recording-journal.ts:495-508,723-737, bridge/src/connector/managers/ingest/recovery.ts:489-502, bridge/src/connector/access/ring-partner/client.ts:212-217, bridge/src/connector/access/ring-partner/event-media.ts:279-292
- Not covered (still open): finding-0d9f74ca0bf076b0 (blocking) Changing the pairing can replay an already delivered press under its community ID at bridge/src/connector/managers/ingest/ingest.ts:354-363,509-561 and bridge/src/connector/access/outbox-store/outbox-store.ts:530-551
- Not covered (still open): finding-bbe80d392afa01e2 (blocking) Community recovery applies the former household’s policy after a camera moves at bridge/src/connector/access/ring-adapter/ring-api-adapter.ts:259-274,317-340,761-779,967-987,1083-1089 and bridge/src/connector/access/ring-adapter/ring-mapping.ts:136-145
- Not covered (still open): finding-35d4cb71e32848c4 (major) A running copy can carry the only lens that separates two presses at bridge/src/connector/access/ring-partner/recording-history.ts:137-153,223-238, bridge/src/connector/engines/recording-match/recording-match.ts:59-68 and bridge/src/connector/access/outbox-store/recording-journal.ts:386-393
- Not covered (still open): finding-60284823734c8aee (major) Time spent validating a signed press can turn an on-time callback into a late event at bridge/src/connector/access/ring-partner/app.ts:599-631,650-665 and bridge/src/connector/managers/ingest/ingest.ts:371-402
- Not covered (still open): finding-37ff66b62ce92eac (major) A missing household on a delivery retry permanently clears an unsent recovery push at bridge/src/host/core-service.ts:217-225,239-243, bridge/src/core/clients/delivery/delivery.ts:363-375,577-605 and bridge/src/core/managers/event/event-manager.ts:534-552
- Not covered (still open): finding-a4b778bfca0844e9 (major) Saving a push rule for a previously disabled camera leaves its live feed disconnected at bridge/src/connector/access/ring-adapter/ring-api-adapter.ts:162-164,761-781,1083-1089, bridge/src/connector/managers/ingest/ingest.ts:177-184 and bridge/src/core/managers/media/media-handoff.ts:269-286
- Not covered (still open): finding-b77d7459a1e4db53 (major) A scheduled source switch silences community history failures before the switch at bridge/src/connector/managers/ingest/ingest.ts:354-363,435-454,480-487,551-570 and bridge/src/connector/managers/ingest/recovery.ts:330-335,399-406
- Not covered (still open): finding-b13938b09ebcf2e4 (major) Follow-up scans can drop a press first listed 12 minutes after a longer outage at bridge/src/connector/managers/ingest/recovery.ts:302-304,399-406,436-439,458-459, bridge/src/connector/access/ring-partner/recording-history.ts:223-230 and bridge/test/scenarios/recovery-completeness.test.ts:73-80,140-149
- Not covered (still open): finding-564273a44735793b (major) Community push and history can assign two IDs to the same human motion at bridge/src/connector/access/ring-adapter/ring-client.ts:81-92, bridge/src/connector/access/ring-adapter/ring-mapping.ts:127-144, bridge/src/connector/engines/normalize/normalize.ts:166-173,249-265 and bridge/src/connector/engines/normalize/history-events.ts:55-69
- Not covered (still open): finding-8b592c589756bd5f (blocking) Restoring a pairing can republish a community press as a new official recording at bridge/src/connector/access/ring-partner/paired-history.ts:101-114 and bridge/src/connector/managers/ingest/recovery.ts:331-351,399-406,537-545 and bridge/src/connector/access/outbox-store/recording-journal.ts:386-418,665-677
- Not covered (still open): finding-9fab76a6245426ee (major) Moving a scheduled pairing earlier leaves its official history checkpoint in the future at bridge/src/connector/managers/ingest/recovery.ts:331-337,398-406 and bridge/src/connector/access/outbox-store/recording-journal.ts:325-340,448-450,768-779 and bridge/src/connector/access/ring-partner/recording-history.ts:224-231
- Not covered (still open): finding-0baf86ade2dda759 (major) An event written by the rolled-back core breaks audit verification after re-upgrade at bridge/src/core/access/audit/integrity.ts:100-106,204-242 and bridge/src/core/access/audit/audit.ts:96-103,155-171 and bridge/src/core/managers/event/event-manager.ts:917-923 and specs/001-ring-mcp-bridge/iterations/005/quality/quality-evidence.md:310-320
- Not covered (still open): finding-e5ea7cc4cfcd506e (major) A follow-up read can turn a live community doorbell push into a late summary at bridge/src/connector/managers/ingest/recovery.ts:69-73,327-329 and bridge/src/connector/managers/ingest/ingest.ts:617-640,710-718 and bridge/src/connector/access/outbox-store/outbox-store.ts:558-569 and bridge/src/core/clients/delivery/delivery.ts:331-342
- Not covered (still open): finding-984ce8b17fd09a70 (major) An uncommitted marker can claim events from the next outage before its history scan at bridge/src/connector/access/outbox-store/event-rows.ts:92-107,124-129 and bridge/src/connector/access/outbox-store/outbox-store.ts:148-151,179-180,625-635 and bridge/src/connector/managers/ingest/ingest.ts:305-318,1096-1114 and bridge/src/core/access/event-log/event-log.ts:201-203,591-616
- Not covered (still open): finding-bd546640447803b1 (major) Restoring a backdated pairing can leave an undelivered press outside both history sources at bridge/src/connector/managers/ingest/ingest.ts:375-385,619-620,647-653 and bridge/src/connector/managers/ingest/recovery.ts:355-362,428-435 and bridge/src/connector/access/outbox-store/pairings-in-force.ts:40-51 and bridge/src/connector/managers/ingest/recovery.test.ts:162,654-684
- Not covered (still open): finding-bda3af2c52dc6bb7 (blocking) Removing a drop rule during a community read can disclose an earlier press at bridge/src/connector/managers/ingest/ingest.ts:592-645,701-706 and bridge/src/connector/managers/ingest/community-reread.ts:35-42 and bridge/src/connector/clients/core-link/home-session.ts:145-159
- Not covered (still open): finding-5248c61cfb00f49d (major) A retry forgets a required damaged community entry after the checkpoint moves at bridge/src/connector/access/ring-adapter/history-progress.ts:36-40,61-72 and bridge/src/connector/access/ring-adapter/ring-api-adapter.ts:996-997,1020-1024 and bridge/src/connector/managers/ingest/ingest.ts:596-612,660-675 and bridge/src/connector/managers/ingest/recovery.ts:260-298
- Not covered (still open): finding-0659312b81ad9ac0 (major) Relinking before another camera recovers erases an unsent history warning at bridge/src/connector/managers/ingest/recovery.ts:296-316,325-347,375-388, bridge/src/connector/managers/ingest/recovery.test.ts:871-892, specs/001-ring-mcp-bridge/contracts/connector-link.md:129
- Not covered (still open): finding-acff91f54072019d (major) A failure in one household raises a false history warning in another at bridge/src/connector/access/ring-adapter/ring-api-adapter.ts:977-1005, bridge/src/connector/managers/ingest/ingest.ts:505-521,595-598, bridge/src/connector/managers/ingest/recovery.ts:277-315,342-346, bridge/src/utilities/config/event-rules.ts:124-160, bridge/src/connector/managers/ingest/home-view.ts:97-104
- Not covered (still open): finding-70296b43bf8654f5 (major) Device history omits manual light commands recorded in the household audit at bridge/src/core/managers/inquiry/history.ts:137-160, bridge/src/core/managers/control/control.ts:134-180,808-825,867-875, bridge/src/core/access/audit/integrity.ts:121-134, bridge/src/core/managers/event/event-manager.ts:388-416, specs/001-ring-mcp-bridge/contracts/mcp-tools.md:142-156
- Not covered (still open): finding-cd04333fbb292b83 (major) A press seen on retry can age out before the camera gets its first checkpoint at bridge/src/connector/managers/ingest/community-reread.ts:39-42, bridge/src/connector/managers/ingest/ingest.ts:496-516,532-535,623-649,677-680, bridge/src/connector/managers/ingest/recovery.ts:277-305,318-350, bridge/src/connector/managers/ingest/ingest.test.ts:1801-1852

The owner also moved three requirements to iteration 006: SC-002 (real outage test), SC-001 (time from the real trigger, and completeness) and FR-043 (alert email). Each needs a deployed version or a real event.

## What Went Well

- **Failing tests came first.** D01 reproduced the lost press before any fix. Almost every correction after it has a test that failed first, and those tests are in the suite.
- **The deployed version was tested, not only assumed.** Running new and old parts together found that the deployed core refused a home with the new photo message (DRIFT-005-07). An upgrade that started with the home would have failed.
- **Random comparisons with the version in use found what single tests missed.** They run the same history through both versions and count lost, repeated and returned presses. They showed 43 lost presses in the code of the eighth review and 420 returned ones in that of the tenth, and none in the corrected forms.
- **The owner's narrower stopping rule worked.** From the seventh round on, a finding blocked only if it made things worse than the version in use. The number of corrections per round then fell from six to between one and four.
- **Codex kept finding real defects by reading.** The Implementer disputed none of the new findings.

## What Didn't Go Well

- **Actual effort is missing for the third time.** The retrospectives of [003](../003/retro.md) and [004](../004/retro.md) both asked for it. All 11 actuals are empty again, so there is still no velocity. A written reminder has now failed twice.
- **Each new total was presented as the last one.** The owner had to approve ten increases, each for the findings of one round. The pattern was visible after the third round, and the Implementer should have said then that more rounds were likely.
- **One widening caused much of the late rework.** After the seventh round, the home began to read more of Ring's history to find late listings. Rounds eight to eleven then mostly corrected what that wider read could hide, repeat or bring back (DRIFT-005-14 to DRIFT-005-17). RW grew by 15 points in that time.
- **The Implementer's comparison was too narrow three times.** It had no extra reads, then no rules that change over time, then a simulated Ring that did more than the real adapter. Each time Codex then found a fault that it had missed. In one case the owner had already accepted a limit on the basis of its numbers.
- **Some tasks were called done too early.** R02 was marked done before one of its required tests existed (DRIFT-005-05), and the evidence claimed more than an outage test checks (`ddae6faf`).
- **Codex ran no tests in any round.** Nobody independent repeated the SQL Server matrix, the mixed versions or the comparisons.
- **A security advisory appeared two days after the first check.** The audit showed nothing high on 28 December and two high advisories on 31 December. Only the check at the end of the review caught it.

## Lessons Learned

1. **A correction that widens what the home reads needs its own design step.** Write down what may change compared with the version in use, and build the comparison first.
2. **A comparison proves only what its simulated Ring can do.** List what it leaves out next to every "none lost".
3. **Say how many rounds are likely, not only what the next one costs.** After two rounds with new blocking findings, give the owner a range.
4. **A lesson that was repeated needs a mechanism.** Actual effort must be checked by a command, not remembered.
5. **Check dependencies again just before sign-off and before a deployment.** A result from the start of the iteration is out of date.

## Improvement Actions

| Owner | Phase | Type | Action and expected effect |
| --- | --- | --- | --- |
| Claude | First task of 006, if the owner approves it | implementation | Update `ws` and check the audit again. It must be in place before any deployment. |
| Claude | Planning of 006 | process | Add a small check that fails when a finished task has no actual effort and no waiting time. The first measured velocity comes from 006. |
| Claude | Before the first recovery change in 006 | implementation | Bring the comparison with `77cf043` into the repository as a repeatable command, with a list of what it does not simulate. Today it exists only in the Implementer's temporary folder. |
| Claude, with Codex reviewing | Planning of 006 | process | Split 006 into small slices, and review each before the next starts. Agree with the owner on the stopping rule and a maximum number of rounds at planning. |
| Codex | Reviews of 006 | process | Run a named set of tests in each round, or state that none were run. |
| Owner, with Claude preparing | After an approved deployment | field evidence | Repeat the outage test, time a real press, compare Dot's full list with the stored events, and send a test alert email. This closes SC-001, SC-002 and FR-043. |

## Triage: Reviewer-Instruction Candidates

- **PROMOTE**: compare every recovery change with the version in use, in both directions of an upgrade. Ask what the change can hide, repeat or bring back.
- **PROMOTE**: read the simulation before its result. A reviewer should ask which behavior of the real adapter it leaves out.
- **PROMOTE**: when a finding is corrected, look for its other forms before the next round. The Implementer found four more forms while correcting the ninth round and four more in the tenth, after earlier corrections had proved incomplete.
- **DEFER** to a run in which Codex can start tests: an independent repeat of the SQL Server matrix. SQL Server in memory shows correctness, not the speed of Azure SQL Basic.
- **DROP**: "the round found few new things" as a sign that the work is ready. The eleventh round had more findings than the tenth.

## Friction in the Tools

These are candidates for the Specrew maintainer. None changed a result.

- The owner's stop had to repeat all seven verification commands before it was recorded, which took 28 minutes. The decision screen kept coming back during that time.
- `specrew review --pause-choice` without `--live` replayed iteration 004 instead of refusing.
- The scaffolds of the review and the retrospective wrote counts that did not match the files, such as no deferred drift where the log has one.
- Some rules for the review are only checked after the owner has signed it off. The links from the three deferred gaps to the decisions, and the block about the independent run, had to be added to the signed review. Its verdicts and findings did not change.
- Each requirement that needs field evidence takes its own typed line. The Implementer should ask for these lines before the last round, not after it.

## Calibration Suggestion

- Suggested capacity adjustment: 113 -> 42 for iteration 006, provisional. The owner decides at planning.
- Rationale: 113 is the sum of late increases and not a capacity that was planned. No actual effort was measured, so there is no velocity that supports another number.
- Reserve for rework: for a slice that changes what recovery tells, plan as many points for review and rework as for the work itself. In 005 these were 63 against 50. For other slices, the reserve of 5 points from 004 can stay.

## Signals for Next Iteration

Iteration 006 is not authorized. When the owner opens it, this order is proposed:

1. Update `ws`, before any deployment.
2. Fix the upgrade limit after going back (`0baf86ad`), because it affects every later deployment.
3. Take the other findings in small slices: first what can lose or repeat an alert, then the records and warnings, then the photos.
4. Collect the field evidence for SC-001, SC-002 and FR-043 after a deployment that the owner approves separately.

This retrospective records lessons. It does not authorize a deployment, a pull request, a merge, closeout or work on 006.
