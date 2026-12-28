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

**Total drift events**: 2
**Resolution rate**: 100% (2/2 resolved)
**Specification drift**: DRIFT-005-01 extends FR-013 to delayed callbacks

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
