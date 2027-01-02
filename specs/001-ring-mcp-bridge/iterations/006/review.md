# Review: Iteration 006

**Schema**: v1
**Reviewed**: 2027-01-02
**Overall Verdict**: accepted

## Task Verdicts

| Task | Requirement | Verdict | Notes |
| ---- | ----------- | ------- | ----- |
| P01 | FR-035, FR-043, FR-046 | pass | The rules for the restart of the audit chain are written and were checked twice by Codex. The check for actual effort runs in the CI. One way around it is open, `53b5ea65`. |
| D01 | FR-038, FR-042 | pass | `ws` 8.23.4 and `tar` 8.2.3. The audit and licence gates pass in the CI. See the [dependency report](dependency-report.md). |
| R01 | FR-035, FR-046 | pass | After going back and upgrading again, the chain starts again on record, and damage is still found. Tested on SQLite and SQL Server. Open findings are under [Not covered](#not-covered). |
| A01 | FR-043, SC-010 | pass | Each problem raises its own alert. A real alert was raised and ended in the outage test. |
| F01 | FR-013 | pass | An unsent recovery push waits for its household. One gap of about a minute is open, `8a2e1c82`. |
| F02 | FR-011 | pass | Overlapping reads never move a saved place back. Tested with real overlapping transactions on SQL Server. |
| V01 | FR-042, FR-045, FR-046, SC-011 | pass | Going back and upgrading again was rehearsed on a filled database. The limit that was missed there is accepted by the owner (DRIFT-006-02). See the [deployment report](quality/deployment-report.md). |
| V02 | FR-042, FR-043, SC-001, SC-002 | pass | `80fdfc2` runs in Azure and at home. The owner accepted the [field evidence](quality/quality-evidence.md#v02-field-evidence-1-and-2-january-2027) with its limits. |
| RV | FR-011, FR-013, FR-035, FR-043, FR-046 | pass | Controls before the code, three complete code reviews, and a check of the field evidence. The last code review ended with findings, see [Independent review](#independent-review). |
| RW | FR-011, FR-013, FR-035, FR-043, FR-046 | pass | Four findings that block by the owner's rule are corrected, and Codex confirms them. A fifth, `8a2e1c82`, was moved by the owner. |

<!--
  Review evidence marker (validator-enforced):
    The line below names the run(s) this record RESTS ON. Only what is named here - and the run named
    by the derived independent-review block - is checked against the review store. Run ids appearing
    anywhere else in this document are treated as NARRATIVE and are never checked, so a retraction may
    name a failed run freely without the record being refused for it.
    Leave it empty when the record rests on no campaign run. Do not name a run you are only discussing.
-->
<!-- SPECREW-REVIEW-EVIDENCE: run-20270101-105839402-825e3bd2 -->

## Gap Ledger

- **fixed-now** — SC-001, speed. The requirement was changed by the owner on 2 January 2027 (DRIFT-006-05). The bridge's own share for 71 camera events is within the new limits, and one live doorbell press arrived. The ten live presses of the test plan were not reached. The owner accepted SC-001 with this evidence on 2 January 2027.
- **fixed-now** — SC-002, no important event lost. Both presses of the outage test were recovered, and an alert went out after each recovery. The full list of each reader was not compared. The owner approved SC-002 with this evidence on 2 January 2027.
- **fixed-now** — FR-043, warnings. A real alert was raised 11 minutes after the stop, and its SMS arrived. The email of that alert did not arrive, because the address was not verified in Azure. It is verified now, and the email of a test arrived.
- **fixed-now** — FR-042, recovery after an outage. Both gaps were caught up. The press during the outage of the home connector came back only after about one hour. The owner accepted this as a known limitation. A faster recovery is planned for iteration 007.
- **fixed-now** — FR-035 and FR-046. The audit chain survives going back to the released version and upgrading again (`0baf86ad` of iteration 005).
- **fixed-now** — FR-011 and FR-013. The saved place of a client and the unsent recovery push are safe (`b3011cfd` and `37ff66b6` of iteration 005).

## Not covered

On 1 January 2027 the owner decided that all open findings move to iteration 007. They stand in its [seed](../../iteration-007-seed.md). By the owner's rule, a finding blocks only if it makes things worse than `77cf043`, the version that ran before.

| Finding | Severity | Defect |
| --- | --- | --- |
| `8a2e1c82` | blocking | A saved summary can go out about one minute too early after a reconnect. This is the only one that is worse than `77cf043`, and the owner moved it knowingly |
| `d3de856d` | major | While the archive is unreachable, damage in the current event audit raises no alert |
| `41d4d8ee` | major | A check of the old section that never finishes holds back the restart notice and the write-once copy |
| `14113cbd` | major | The same restart notice can come twice after an outage of the core |
| `03b2469e` | major | `/readyz` says `ready` before the core can accept a home |
| `de3dbf2a` | major | Damage in the event audit also raises the notice that the copy is late |
| `af188887` | major | An event stream stays connected to a core that has lost the lease, and gets no events there |
| `ec691c6f` | major | A deletion of expired entries during the audit check can report damage that does not exist |
| `4f9b7c53` | minor | Offering many saved summaries again delays the live events behind them |
| `05e5da18` | minor | A saved push can go out some seconds after its 24 hours |
| `795fc24c` | minor | An expired push for a missing household leaves a small entry in memory |
| `bd967564` | minor | The notice of automatic arming has no last check of the household |
| `53b5ea65` | minor | An escaped pipe in a task title gets past the effort check |

The findings of iteration 005 that were not part of this iteration stay in the [006 seed](../../iteration-006-seed.md).

## Independent review

<!-- SPECREW-DERIVED-INDEPENDENT-REVIEW v1 -->
<!-- Derived from the review authority store. Do not hand-edit: the validator recomputes it. -->
- Run: run-20270101-105839402-825e3bd2 (harness codex-cli-file-primary)
- Outcome: findings, complete, current, valid - 4 finding(s)
- Reviewed tree: 1cae73e2554da80578ca277e91811949c1663e4a
- Coverage: 104 source path(s) of 104 declared and checked against the frozen target.
<!-- /SPECREW-DERIVED-INDEPENDENT-REVIEW -->

Codex reviewed `a7e9360` in this run. Its verdict is `findings`, and Specrew records `can approve: false`. **This is not a clean pass.** The sign-off rests on the owner's decision about the open findings.

**The released code is almost the reviewed code.** Between `a7e9360` and the release `80fdfc2` only two lines of `infra/main.bicep` and documents changed: a comment and a marker for the linter. The compiled template is the same. After the release only documents changed.

**Who ran what.** Codex read code in every round and ran no tests. Specrew's controller ran the seven verification commands, and all passed. The CI ran on `80fdfc2` and passed. The Implementer ran everything else, including the SQL Server tests, the browser checks, the mixed versions and the rehearsal. The owner took part in the field test and confirmed what arrived.

## Remaining risks

- **Recovery can take an hour** after an outage at home. The cause is not known.
- **Two households.** `8a2e1c82` can send a saved summary about one minute before the home has confirmed that the household may receive it. It needs a rare chain of events, which the [evidence](quality/quality-evidence.md#rv-repeated-code-review-1-january-2027) describes.
- **Going back.** The upgrade cannot be fully undone. Photos of events that the new version recorded are not found after going back. See the [deployment report](quality/deployment-report.md).
- **SQL Server.** The tests kept its data in memory. They cover correctness and not the speed of the real database. The rehearsal used slow storage.
- **Dependencies.** Two packages in use have a report of low severity, see the [dependency report](dependency-report.md).

## Delivery decision

The owner approved the release of `80fdfc2` on 1 January 2027, and it runs in Azure and at home. No merge, no further deployment and no further outage test is authorized. Review sign-off, retrospective and closeout are separate decisions of the owner.
