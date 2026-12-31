# Review: Iteration 005

**Schema**: v1
**Reviewed**: 2026-12-31
**Overall Verdict**: accepted

## Task Verdicts

| Task | Requirement | Verdict | Notes |
| ---- | ----------- | ------- | ----- |
| P01 | FR-008, FR-009, FR-011, FR-013, FR-046, FR-047 | pass | The contracts name exact and estimated times, late callbacks and summary membership. The contract tests are in the last verification run. |
| D01 | FR-008, FR-011, FR-013, FR-042, SC-002 | pass | The seven controls fail on the unfixed revision `34510cd`. The Implementer ran them again on 31 December: 7 failed, 6 passed. See [D01](quality/quality-evidence.md#d01--failing-results-before-the-fix). |
| R01 | FR-008, FR-034, FR-036, FR-042, FR-045 | pass | Recording identity, batches and scan progress share the home outbox transaction. SQL Server and SQLite passed. Known limits are under [Not covered](#not-covered). |
| R02 | FR-009, FR-010, FR-011, FR-012, FR-013, FR-014, FR-026, FR-042, FR-046, FR-047 | pass | A press without its callback is recovered once, with one summary. Known limits are under [Not covered](#not-covered). |
| V03 | FR-008, FR-009, FR-011, FR-013, FR-036, FR-042, SC-002 | pass | Local result only. All scenario tests passed again on 31 December: 93 passed, 1 skipped. See [V03](quality/quality-evidence.md#v03--recovery-on-the-integrated-bridge). The real outage test is a gap, see below. |
| P02 | FR-016, FR-018, FR-020, FR-047 | pass | The contracts give 1280 pixels as the limit for agents and the larger size for approved services. |
| I01 | FR-016, FR-018, FR-020, FR-021 | pass | Checked with simulated photos only. See [I01](quality/quality-evidence.md#i01--photos-in-the-cameras-own-proportions). |
| H01 | FR-012, FR-035, FR-042, FR-043, FR-044, FR-045, FR-046 | pass | Local faults and mixed versions passed. Two known defects are marked in the suite: `a81967df` and `ca9a6025`. See [H01](quality/quality-evidence.md#h01--operational-resilience-under-injected-faults). |
| V02 | FR-010, FR-014, FR-042, FR-043, SC-001, SC-003, SC-010 | pass | The retained records are reconciled. Conditions that they cannot show are gaps, see below and [V02](quality/quality-evidence.md#v02--field-evidence-reconciled-from-retained-records). |
| RV | FR-011, FR-013, FR-016, FR-020, FR-034, FR-035, FR-042, SC-002 | pass | Twelve complete Codex rounds. The last verdict is `findings`, and the owner ended the review. Codex read code and ran no tests, see [Independent review](#independent-review). |
| RW | FR-008, FR-011, FR-013, FR-016, FR-018, FR-020, FR-042, SC-002 | pass | The last round confirms `b78eca44` in both forms. The corrections of every round and their tests are in the [evidence](quality/quality-evidence.md). |

<!--
  Review evidence marker (validator-enforced):
    The line below names the run(s) this record RESTS ON. Only what is named here - and the run named
    by the derived independent-review block - is checked against the review store. Run ids appearing
    anywhere else in this document are treated as NARRATIVE and are never checked, so a retraction may
    name a failed run freely without the record being refused for it.
    Leave it empty when the record rests on no campaign run. Do not name a run you are only discussing.
-->
<!-- SPECREW-REVIEW-EVIDENCE: run-20261231-000915124-5b9ba655 -->

## Gap Ledger

- **deferred** — SC-002, real outage test. The failed test of 16 December has not been repeated, because it needs a deployment and a real press. The local recovery tests pass. Deferred to iteration 006 by the owner, decision `defer-requirement-sc-002-aac626ab`. [`.squad\decisions.md`](../../../../.squad/decisions.md#2026-12-31t125427z--deferred-requirement-sc-002-to-iteration-006-typed-by-the-human)
- **deferred** — SC-001, time from the real trigger. No record measures a HIGH event from the moment a device is triggered, and no list shows that every event arrived. Deferred to iteration 006 by the owner, decision `defer-requirement-sc-001-d39f0b75`. [`.squad\decisions.md`](../../../../.squad/decisions.md#2026-12-31t125726z--deferred-requirement-sc-001-to-iteration-006-typed-by-the-human)
- **deferred** — FR-043, alert by email. SMS arrived in time. No record shows that an email arrives. Deferred to iteration 006 by the owner, decision `defer-requirement-fr-043-4f15e45d`. [`.squad\decisions.md`](../../../../.squad/decisions.md#2026-12-31t130257z--deferred-requirement-fr-043-to-iteration-006-typed-by-the-human)
- **fixed-now** — FR-008, FR-013, FR-036 and FR-042. The lost doorbell press of DRIFT-004-11 is reproduced and fixed locally. See the [drift log](drift-log.md), DRIFT-005-08 to DRIFT-005-17.
- **fixed-now** — FR-016, FR-018 and FR-020. Photos keep the camera's proportions, and an agent never gets more than 1280 pixels.

## Not covered

The owner typed `stop the review here` on 31 December 2026, with 33 findings open. Specrew recorded this as accepting them at the stop, and its gate allows sign-off on that basis. The [official list](review-signoff-listing.json) names the files. By the owner's rule, a finding blocks only if it makes things worse than the version in use, `77cf043`.

| Finding | Severity | Defect | Place |
| --- | --- | --- | --- |
| `b3011cfd` | major | Concurrent Azure SQL reads can move the saved client cursor backwards | Iteration 006 |
| `cfa2c62b` | major | Delete-all and retention do not invalidate the connector's frame cache | Iteration 006 |
| `ca9a6025` | major | Automatic light switch-offs never reach the 90-day control audit | Iteration 006 |
| `a81967df` | major | The health query hides simultaneous audit and Ring incidents | Iteration 006 |
| `af31cfe4` | major | All-in-one mode does not connect live event delivery to local MCP clients | Iteration 006 |
| `27d82355` | blocking | A single old page can hide newer paired presses on subsequent pages | Accepted limit |
| `460be75e` | major | An empty community page with a continuation is counted as complete | Accepted limit |
| `fe5e7be2` | major | Delayed inventory merges independent recovery summaries for the same household | Iteration 006 |
| `6e29a6ab` | major | An on-time HIGH press arriving before the first inventory loses its live notification | Iteration 006 |
| `73c5df88` | major | A community ding rejected during normalization still advances its camera checkpoint | Iteration 006 |
| `de275657` | major | A camera that times out before inventory identifies its household never gets a warning | Iteration 006 |
| `9eb04040` | major | A lens learned after publication never reaches the private reference used to fetch media | Iteration 006 |
| `0d9f74ca` | blocking | Changing the pairing can replay an already delivered press under its community ID | Documented limit. Fixed where it was worse than `77cf043` |
| `bbe80d39` | blocking | Community recovery applies the former household’s policy after a camera moves | Iteration 006 |
| `35d4cb71` | major | A running copy can carry the only lens that separates two presses | Iteration 006 |
| `60284823` | major | Time spent validating a signed press can turn an on-time callback into a late event | Iteration 006 |
| `37ff66b6` | major | A missing household on a delivery retry permanently clears an unsent recovery push | Iteration 006 |
| `a4b778bf` | major | Saving a push rule for a previously disabled camera leaves its live feed disconnected | Iteration 006 |
| `b77d7459` | major | A scheduled source switch silences community history failures before the switch | Iteration 006 |
| `b13938b0` | major | Follow-up scans can drop a press first listed 12 minutes after a longer outage | Documented limit. Fixed where it was worse than `77cf043` |
| `564273a4` | major | Community push and history can assign two IDs to the same human motion | Iteration 006 |
| `8b592c58` | blocking | Restoring a pairing can republish a community press as a new official recording | Accepted limit |
| `9fab76a6` | major | Moving a scheduled pairing earlier leaves its official history checkpoint in the future | Iteration 006 |
| `0baf86ad` | major | An event written by the rolled-back core breaks audit verification after re-upgrade | Iteration 006 |
| `e5ea7cc4` | major | A follow-up read can turn a live community doorbell push into a late summary | Accepted limit |
| `984ce8b1` | major | An uncommitted marker can claim events from the next outage before its history scan | Iteration 006 |
| `bd546640` | major | Restoring a backdated pairing can leave an undelivered press outside both history sources | Iteration 006 |
| `bda3af2c` | blocking | Removing a drop rule during a community read can disclose an earlier press | Documented limit. Fixed where it was worse than `77cf043` |
| `5248c61c` | major | A retry forgets a required damaged community entry after the checkpoint moves | Iteration 006 |
| `0659312b` | major | Relinking before another camera recovers erases an unsent history warning | Iteration 006 |
| `acff91f5` | major | A failure in one household raises a false history warning in another | Iteration 006 |
| `70296b43` | major | Device history omits manual light commands recorded in the household audit | Iteration 006 |
| `cd04333f` | major | A press seen on retry can age out before the camera gets its first checkpoint | Iteration 006, proposed by the Implementer under the owner's rule |

**Also in iteration 006.** These five are not in Specrew's list: `809c0789`, `77544bc8`, `ddae6faf`, `10b442a3` and `4408593e`.

**The new finding `cd04333f`.** A press almost 24 hours old is lost when the first history read after a restart fails and the camera was never read before. The Implementer compared both versions with a temporary test, which is not in the repository. Both lose the press while the link stays open. Both recover it when the link reconnects within the first ten minutes, and both recover a press of 20 hours ago. So it is not worse than `77cf043`.

## Independent review

<!-- SPECREW-DERIVED-INDEPENDENT-REVIEW v1 -->
<!-- Derived from the review authority store. Do not hand-edit: the validator recomputes it. -->
- Run: run-20261231-000915124-5b9ba655 (harness codex-cli-file-primary)
- Outcome: findings, complete, current, valid - 1 finding(s)
- Reviewed tree: 1f5fdf12eee96d6f95e36e2b483aaa486b0e26ee
- Coverage: 80 source path(s) of 93 declared and checked against the frozen target.
<!-- /SPECREW-DERIVED-INDEPENDENT-REVIEW -->

Codex reviewed `aaff365` in run `run-20261231-000915124-5b9ba655`, tree `1f5fdf12eee96d6f95e36e2b483aaa486b0e26ee`. The run is complete and current. Its verdict is `findings`, and Specrew records `can approve: false`. **This is not a clean pass.** The sign-off rests on the owner's decision to stop.

The twelfth round had a narrow scope, set by the owner: known defects and their corrections. It confirms `b78eca44` and finds no loss, delay or repeat from that correction compared with `77cf043`. It names one loss compared with `2e890d2`, which is `cd04333f`.

**Who ran what.** Codex read code in every round and ran no tests. Specrew's controller ran the seven verification commands on the reviewed tree, and again when the owner stopped the review. The Implementer ran everything else, including the SQL Server matrix, the browser checks, the mixed versions, the rollback and the comparisons. No independent party repeated those.

| Check that RV requires | Who | Result |
| --- | --- | --- |
| D01 controls fail on `34510cd` | Implementer, repeated on 31 December | 7 of 7 fail |
| V03 scenarios | Controller, and Implementer on 31 December | 93 passed, 1 skipped |
| I01 boundaries, K17 first | Codex, by reading in the earlier rounds. Controller, by test | Early findings on photo size are fixed. `9eb04040` is open |
| Dependencies against `package-lock.json` | Implementer | **Two high, see below** |
| Exact tree | Codex | `1f5fdf12`, tag `specrew-reviewed/run-20261231-000915124-5b9ba655` |

## Remaining risks

- **Dependencies.** On 28 December the audit showed nothing high. On 31 December it shows two production packages with high advisories: `ws` 8.23.1 and `tar` 8.0.5. The [dependency report](dependency-report.md) has the details. **`ws` must be updated before any deployment.** The reviewed tree does not contain the update.
- **Going back.** The upgrade cannot be fully undone. After going back to `77cf043`, do not upgrade again with this build (`0baf86ad`). Photos of events that the new version recorded are then not found. See [the limits](quality/quality-evidence.md#going-back-to-the-released-version).
- **SQL Server.** The tests kept its data in memory. They cover correctness, not the speed of Azure SQL Basic or its storage. Migrations on a copy of live data were not tested.
- **CI** has not run on this branch.
- **Open statements.** The quality evidence still calls the independent check pending. It is part of the reviewed tree and was left unchanged. This document is the current record.

## Delivery decision

No deployment, pull request or merge is authorized. Review sign-off, retrospective and closeout are separate decisions of the owner.
