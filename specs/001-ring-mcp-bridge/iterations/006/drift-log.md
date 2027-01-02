# Drift Log: Iteration 006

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

**Total drift events**: 5
**Resolution rate**: 75% (3/4 resolved)
**Specification drift**: One, the fifth event. The owner changed SC-001. The first event refines an approved hazard control. The second one misses a limit of another control and waits for the owner. The third one concerns the choice of the reviewer. The fourth one is a template that a newer version of the Bicep tool rejects.

## Events

### DRIFT-006-01 — The wait for a new inventory had no limit

- **Observed**: Hazard row H8 lets a saved push wait until a newly connected home has stored its inventory. It names no limit. If Ring gives no inventory for a day while the home stays connected, the push would end after its 24 hours without being sent. The released version sends it.
- **Requirement citation**: FR-013, and the owner's rule that nothing may be lost that the released version delivers.
- **Resolution**: implementation-refined. A saved push waits at most 5 minutes, counted from the first time it has to wait for that inventory. Then the household as the core holds it decides, as in the released version. At first the 5 minutes were counted from the time the home connected. The code review showed that a quick reconnect does not change that time, so the push did not wait at all. The rule since `b0ecbbf`: a wait belongs to one owed inventory, one lease term and one connection of the home. It ends when the inventory is stored. A home that was offline, or a core that got the lease back, begins a new wait. A quick reconnect does not, so a home that reconnects all the time cannot hold a push back for longer. The push is also offered as soon as the inventory is stored, not only at the next minute.
- **Class closure**: `push-permission.test.ts` fails if the wait has no end, or if a quick reconnect, an earlier wait, a change of the lease or a time offline lets a push skip it. `recovery-batches.test.ts` fails if a stored inventory does not offer the push or does not end the wait.

### DRIFT-006-02 — The first step of the audit restart can take longer than 5 seconds

- **Observed**: Hazard row H10 allows 5 seconds for the first step on slow storage. It took 0.6 to 0.8 seconds with an empty cache. When SQL Server also had to create its first statistics, it took 4.9 and 5.4 seconds.
- **Requirement citation**: Hazard control H10, a provisional limit [P].
- **Effect**: The slow part is a read before the chain is locked. The new core starts to serve later, and events wait at home. The limit protects against a wait of two minutes, after which an event becomes a late summary.
- **Resolution**: open. The Implementer proposes to accept it. The owner decides together with the deployment.
- **Class closure**: NONE - the time depends on the storage and on whether the database already has its statistics. An automated test on a fast database would not show it. The deployment report has the measurements.

### DRIFT-006-03 — The third code review ended without a result, and Copilot was refused at first

- **Observed**: The provider of Codex stopped the third code review. The owner then asked for a review with Copilot. Specrew refused it twice with `review-host-not-current`, because the approved order has only Codex. Nothing was started or spent. `--remediate different-host` and a change of the reviewer in the project settings had no effect, and that change is taken back.
- **Requirement citation**: FR-001 of Specrew. The approval to start the implementation fixes the order of the reviewers for the iteration. The feature plan has no section `Review budget`, so no second reviewer was approved.
- **Correction**: The first text of this entry said that no other reviewer can take the place of Codex in this iteration. The owner corrected that. After a second failure of Codex in a row, the same command opens a stop, and the owner can allow another reviewer there. A failed run uses no review round. This way was not needed and is not tested here.
- **Resolution**: resolved. On the owner's instruction Codex ran once more. That review is complete, see `run-20270101-105839402-825e3bd2` in the quality evidence.
- **Class closure**: NONE - a provider can stop a review at any time. The seed of iteration 007 asks for the section `Review budget` with a second reviewer, so that Specrew can go on to that one without a stop.

### DRIFT-006-04 — A newer version of the Bicep tool rejects the template

- **Observed**: The preview of `a7e9360` stopped before it reached Azure. Bicep 0.50.24 reports `use-secure-value-for-secure-inputs` for the setting `eventRules` in `infra/main.bicep`. Older versions accept the same line, which did not change since `77cf043`. The machines of GitHub have different versions now, so the result depended on the machine. Two checks of 31 December 2026 had failed for the same reason, and the Implementer had not followed them up.
- **Requirement citation**: FR-045, any owner can deploy with the project's infrastructure code. The way back in the deployment report needs it too.
- **Effect**: A deployment could stop before it changes anything. Going back to the released version could stop in the same way, because it uses the same workflow.
- **First correction, wrong**: The default value for an empty setting moved into `modules/app-service.bicep` (`c3aa4ff`). Both Bicep versions and the preview accepted that. The deployment of 1 January 2027 then failed, because Azure cannot read the constant `'[]'` inside that module. The network, the database settings, the storage and the alert were deployed. The core was not touched and stayed on `77cf043`.
- **Resolution**: fixed, and the deployment of `80fdfc2` on 1 January 2027 showed it. Both files have their old form again. One comment tells Bicep that the constant `'[]'` in `main.bicep` is no secret. Bicep 0.41.2 and 0.50.24 now give the same compiled template. Its part for the core is the same as in `77cf043`, which was deployed without a problem.
- **Class closure**: NONE - the workflow still uses the version that the machine has, and neither the preview nor the validation of Azure shows such an error inside a module. The seed of iteration 007 has both.

### DRIFT-006-05 — SC-001 limits Ring's delay, which the bridge cannot change

- **Observed**: Five of 136 alerts needed more than 10 seconds on the first day in the field. In all five, the event reached the home late, and the bridge then needed at most 1.5 seconds.
- **Requirement citation**: SC-001. The specification says that it is amended when the pilot misses 10 seconds.
- **Effect**: The bridge could fail SC-001 although it is fast, or pass it although it adds too much itself.
- **Resolution**: resolved by the owner on 2 January 2027. SC-001 now limits the bridge's own share, 2 seconds at the 95th percentile and 5 seconds in any case while the connection works. Ring's share is reported. The specification, the plans, the task V02 and the quickstart are changed. The workshop records keep the old numbers as history.
- **Class closure**: NONE - a changed goal has no automatic check. The CI still checks the 0.5 seconds inside the bridge.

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
- **human-decision**: Escalate to the project's human owner for resolution

### Notes

- This artifact was scaffolded before review starts so drift can be logged immediately when detected.
- Replace the zero-drift summary with real counts when the first drift event is recorded.
