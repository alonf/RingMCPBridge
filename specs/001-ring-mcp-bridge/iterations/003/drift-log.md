# Drift Log: Iteration 003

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

**Total drift events**: 6
**Resolution rate**: 5/6 closed. DRIFT-003-03 awaits the next governed state projection.
**Specification drift**: None detected. The iteration-scoped design record passed the pre-plan gate.

## Events

### DRIFT-003-01 — Camera handoff recorded at iteration scope

- **Observed** November 23 during iteration 003 design. The owner approved a single camera and service permission for photos and video and then typed “move on.” The [decision record](workshop/integration-api.md) preserves that agreement.
- **Evidence** The lens checkpoint requested a confirmed agenda. The agenda renderer then reported a missing `agenda_contract` property. Neither operation established an iteration 003 checkpoint.
- **Repair request, November 23.** With the owner's approval to prepare a proposal, the governed request on Specrew 0.40.0 stopped with a missing `schema_version` property. The feature-level agenda has selected topics and workshop records but no such property. Iteration 003 has a saved camera decision and no iteration-level agenda file. The command returned no proposal or authorization phrase.
- **Proposed recovery for review.** Reproduce the failure in an isolated copy with the same legacy record shape. Test a supported recovery that recognizes the old format and correctly targets iteration 003. Verify that all earlier decisions and the iteration 002 seal are preserved, the iteration 003 camera decision is retained, and only the intended workshop checkpoint would change. Present the generated proposal and its exact authorization phrase before applying anything to the project.
- **Resolution** The owner directed that the feature-level agenda remain untouched. The human decision, UI layout and iteration-scoped design record passed the pre-plan gate for Option B. The earlier recovery proposal is superseded.
- **Class closure**: The pre-plan gate validates the iteration design, recorded choice and gate packet. [Gate packet](../../gates/design-analysis-003.md)

### DRIFT-003-02 — Plan sync refused the execution summary after setting the phase

- **Observed** On November 23, Specrew 0.40.0 wrote `Current Phase` as `plan` during the plan sync for commit `a63b013`. Its own `iteration-state-truth-gate` then refused that phase together with the sentence “Execution has not started yet.” The refusal referred to task progress, resume and gate paths but named no specific repair for this planning state.
- **Human decision** The owner identified this as a Specrew defect and approved deleting only the following plain narrative line from the execution summary in [state.md](state.md).

  ```text
  - Execution has not started yet.
  ```

- **Class closure**: NONE — the approved edit corrects this occurrence only. A general fix belongs in Specrew.

### DRIFT-003-03 — Progress records lagged implementation

- **Observed** The pre-implementation planning snapshot still appears in the generated iteration state. The authoritative before-implement verdict is at `5023777`. The first media handoff checkpoint reviewed code through `c34b962`.
- **Reconciliation** The iteration plan records M02 and M04 as done and M01, M03 and M05 as in progress. [Task checkboxes](../../tasks.md) and [field evidence](quality/quality-evidence.md) identify the outstanding acceptance checks. The hardening record identifies the historical Claude review and owner verdict. Estimates are not used as actual effort.
- **Class closure**: Reconcile the generated state at the next authorized boundary sync and compare it with the task rows. The owner's instruction reserves that sync for the next crossing.

### DRIFT-003-04 — Media deletion and download behavior

- **Observed** At `2d8fcfe`, cache deletion accepted a checkbox from a stale owner session. Streaming rechecked the grant after the response started. Rejected ranges and failures after the first chunk lacked audit evidence.
- **Requirement citation** FR-037 and FR-039 govern owner deletion. FR-018 and FR-020 and the [Option B decision](design-analysis.md) govern transfer authorization. FR-034 and FR-035 govern logging and audit.
- **Resolution** Restored the approved deletion and transfer behavior and recorded range and interruption outcomes. [Verification](quality/quality-evidence.md)
- **Class closure**: Owner-route tests check stale and fresh sign-ins. Multi-chunk receiver tests change the approval or grant after transfer starts, verify the received bytes, and check both forms of subsequent request. Download tests check the audit and log when a later read fails.

### DRIFT-003-05 - Plan status before the review-signoff crossing

- **Observed** On December 2, the Specrew 0.40.0 validator's plan-status rule required `reviewing` once `review.md` existed. The plan at `f65deb8` used that status. The review-signoff sync's `iteration-state-truth-gate` refused it because the last authorized boundary was `before-implement` and no review-signoff crossing was pending.
- **Human decision** On the Specrew reviewer's instruction, the owner authorized manually changing only the plan Status line back to `executing` so the sync can open the crossing. With the review record present, standalone validation is expected to flag that status as stale. The engine owns the next change to `reviewing` after approval.
- **Class closure**: NONE - this correction addresses this crossing. The two version-specific checks still disagree before a crossing is pending.

### DRIFT-003-06 - Review sign-off and independent review attribution

- **Observed** Specrew 0.40.0 required a reviewing plan once the review record existed, while the boundary required executing until a crossing was pending. DRIFT-003-05 documents the authorized plan correction at `15ea65a`. The subsequent sign-off check refused with `latest-result-not-current`. The records changed after Claude's run included the plan and historical task records outside the gate's tolerated records list.
- **Evidence** The implementer saved the state and ledger timestamp diff outside the repository, restored those two paths and refreshed the request. Alon's partial-coverage decision was captured at 2026-12-02T09:34:15Z against `override-60981d92786d70f52b0fbd0a`. The crossing opened at 09:38:35Z. At 10:01:04Z the engine captured "approved for review-signoff" and advanced the plan status.
- **Resolution** The review records the 12 retained task verdicts. V02 remains blocked in the ledger with field acceptance moved to iteration 004. The [defer decision](../../../../.squad/decisions.md#2026-12-02--verdict-iteration-003-gap-ledger-deferrals) covers V02, both minor test findings and three earlier advisory notes. The [review](review.md) identifies Claude's completed run on `63910a4` and its reviewed tree digest in prose.
- **Governance exception** Alon directed removal of the machine evidence marker and excepted only the missing derived independent-review block. The validator proposed `run-20261107-160555736-14798783`, a November 7 Codex run. Inserting it would attribute iteration 003's final review to a different reviewer and tree. Scoped validation exited 1 with that sole failure and 20 warnings. The retro scaffold accepted the 12 retained task rows. Commit `35863e9` records the sign-off.
- **Class closure**: NONE - the recorded exception applies to this sign-off. Future reviews still need the reviewer, run and reviewed tree verified against the authority record.

<!--
  Every new ### DRIFT-... event includes:

  - **Class closure**: the executable mechanism that makes the next instance impossible or loud

  If the change fixes only this instance, write NONE — <why class closure is not in scope>.
  A bare Resolution: FIXED is not class closure.
-->

### Resolution Strategies (Unused)

The following resolution strategies remain available if drift is detected later in execution:

- **spec-updated**: Update the spec to reflect implementation choice
- **implementation-reverted**: Revert implementation to match spec
- **deferred**: Mark drift as deferred to next iteration
- **human-decision**: Escalate to Alon for resolution

### Notes

- This artifact was scaffolded before review starts so drift can be logged immediately when detected.
- Replace the zero-drift summary with real counts when the first drift event is recorded.
