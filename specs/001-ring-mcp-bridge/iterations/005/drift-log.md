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

**Total drift events**: 5
**Resolution rate**: 100% (5/5 resolved)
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

### DRIFT-005-03 — Callback calls pass the shared limiter's backoff, and each Ring API has its own spacing

- **Observed**: K15 asks for every official call to go through the shared limiter. Taken literally, one slow recording request would hold the only slot for up to 8 seconds, and an outage of one API would pause the other. A signed callback would then miss its 4 seconds.
- **Requirement citation**: FR-026, FR-042.
- **Resolution**: One queue for both APIs, with a spacing, backoff and circuit for each. A callback's household check and token refresh can start beside a running call and pass the backoff. The contract states this under "Calls to Ring". The official spacing of 0.2 seconds is a proposed value for the reviewer.
- **Class closure**: `bridge/src/connector/access/ring-adapter/call-limits.test.ts` and `bridge/test/scenarios/paired-callbacks.test.ts` fail if a callback waits for a slow call.

### DRIFT-005-04 — One D01 control failed for the wrong reason

- **Observed**: The D01 scenario "history lists it only after the first scan" was marked as an expected failure. It failed because its helper refuses to wait longer than 10 minutes in one piece, not because of the bridge. It therefore never showed the K16 defect on the unfixed code.
- **Requirement citation**: FR-042, SC-002.
- **Resolution**: R02 fixed the helper and the scenario passes. The corrected scenario was then run on the unfixed revision `34510cd`, with only its wait helper changed. All seven controls fail there on a missing or live press, this one included.
- **Class closure**: NONE — the other six controls were turned into plain tests in the same change, so no expected failure is left in this file.

### DRIFT-005-05 — R02 was marked done before the K6 clip test existed

- **Observed**: K6 requires the clip of a press that only history showed. No test asked for it when R02 was marked done, and the home answered "missing" for every such clip, because it compared the event ID with one derived from another rule. A second gap let a press count as dropped by a rule while the home's inventory lacked the camera.
- **Requirement citation**: FR-018, FR-042, FR-046.
- **Resolution**: Both are fixed, each with a test that failed first: `paired-callbacks.test.ts` (K6), `recovery.test.ts` and `ingest.test.ts`.
- **Class closure**: NONE — V03 lists the test for each hazard row by name, so that a missing one shows.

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
