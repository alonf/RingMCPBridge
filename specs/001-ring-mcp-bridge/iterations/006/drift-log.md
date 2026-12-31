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

**Total drift events**: 1
**Resolution rate**: 100% (1/1 resolved)
**Specification drift**: None. The one event refines an approved hazard control.

## Events

### DRIFT-006-01 — The wait for a new inventory had no limit

- **Observed**: Hazard row H8 lets a saved push wait until a newly connected home has stored its inventory. It names no limit. If Ring gives no inventory for a day while the home stays connected, the push would end after its 24 hours without being sent. The released version sends it.
- **Requirement citation**: FR-013, and the owner's rule that nothing may be lost that the released version delivers.
- **Resolution**: implementation-refined. A saved push waits at most 5 minutes after the home connected. Then the household as the core holds it decides, as in the released version. The push is also offered as soon as the inventory is stored, not only at the next minute.
- **Class closure**: `push-permission.test.ts` fails if the wait has no end, and `recovery-batches.test.ts` fails if a stored inventory does not offer the push.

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
