# Iteration Plan: 005

**Schema**: v1
**Spec**: [../../spec.md](../../spec.md)
**Status**: complete
**Capacity**: 113/113 story_points
**Started**: 2026-12-27
**Completed**: 2026-12-31

<!--
  Validator schema (canonical, enforced by validate-governance.ps1):
  - Iteration Status MUST be one of:
      planning | executing | reviewing | retro | complete | abandoned
    (Common mistakes the validator REJECTS: `approved`, `in-progress`, `done`, `ready`.)
  - Capacity format MUST be `<consumed>/<cap> <effort_unit>` with NO trailing prose on that line.
    Append explanatory notes in the Notes section at the bottom instead.
  - Task Status (in the Tasks table) MUST be one of:
      planned | in-progress | done | needs-rework | deferred | blocked
    (Note `in-progress` uses a hyphen, not an underscore. `done` not `completed`.)
-->

## Scope Summary

Recover a known HIGH doorbell press across core downtime and a dropped home link. [Option B](design-analysis.md#human-decision) puts reconciliation in the home connector. The core retains one canonical event, serves independent readers and accounts for each recovered member once. Start with the failing [DRIFT-004-11 fixture](../../iteration-005-seed.md#required-deterministic-regression).

The [16 December test](../004/quality/quality-evidence.md) recovered six LOW rows, sequences 13663 through 13668, and their summary 13669. The 09:03:44 UTC HIGH press was missing. The 09:27:08 UTC press was a separate successful live event. The 13:10:05 UTC callback remains uncorrelated. V03 failed SC-002 and remains unaccepted. The cause and the first availability of history metadata are unknown. The tested doorbell is an officially paired camera. For such a camera the connector takes motion and doorbell presses only from the signed callback and skips them in the community push feed and in history catch-up (`#usesCallback` in `bridge/src/connector/managers/ingest/ingest.ts`). A callback lost during core downtime therefore has no second source today. V02 has missing measurements, a separate evidence gap.

**Capacity** — The plan approved first gave recovery 22 points, which the increase below replaces. Reserve 5 for operational resilience, 3 for V02 and 6 for recovery review and rework. On 28 December 2026 the owner chose to use the remaining 6 for [still-image quality](design-analysis.md#conditional-still-image-amendment): 1 for P02, 4 for I01 and 1 more for RV. The plan has no spare points.

**Increase to 57** — The hardening review found more recovery work than 22 points can hold. On 28 December 2026 the owner chose the reduced scope at 53 points over the full scope at 65. Codex then estimated R02 at 13 points instead of 9, and the owner approved 57 with `before-implement`. The [estimate](quality/hardening-gate.md#size) gives recovery 34 points: P01 2, D01 4, R01 7, R02 13 and V03 8. Image work gets 8, and P02 and I01 cover the service boundary found in the review. The limit in `.specrew/iteration-config.yml` changed from 42 to 53, then to 57 and 66.

**Increase to 66** — The second review reported 14 findings, two of them blocking. Their correction needs 12 points for RW instead of 3. The owner approved 66 points and one more independent Codex review on 28 December 2026.

**Increase to 77** — The third review reported 10 new findings, one of them blocking, and three incomplete corrections. RW needs 23 points instead of 12. The owner approved 77 points and a fourth Codex review on the same day.

**Increase to 83** — The fourth review reported 11 new findings, two of them blocking, and called two earlier ones still open. RW needs 29 points instead of 23 for the seven that are fixed now. Four go to the next iteration, and the owner accepted the two limits on reading Ring's history. The owner approved 83 points and a fifth Codex review on the same day. After that review, only a problem that loses or duplicates an alert, or exposes private data, blocks sign-off.

**Increase to 89** — The fifth review confirmed the seven corrections and reported seven new findings. Five of them block sign-off by that rule. RW needs 35 points instead of 29 for six of them. The seventh goes to the next iteration. The owner approved 89 points and a sixth Codex review under the same rule on 29 December 2026.

**Increase to 95** — The sixth review confirmed the six corrections and reported seven new findings. Six of them block sign-off by that rule. RW needs 41 points instead of 35 for them. The seventh goes to the next iteration. The owner approved 95 points and a seventh Codex review on 29 December 2026. After that review, a new problem blocks sign-off only if it makes things worse than the version in use: it exposes private data, duplicates an alert, or loses one that the version in use would deliver.

**Increase to 98** — The seventh review confirmed the six corrections and reported ten new findings. Two of them block sign-off by the narrower rule, and the owner chose to fix a third with them. RW needs 44 points instead of 41. The other seven go to the next iteration. The owner approved 98 points and an eighth Codex review under the same rule on 29 December 2026.

**Increase to 104** — The eighth review reported six new findings. The owner chose to fix four of them, each of which makes something worse than the version in use, and to document the limit of a fifth. RW needs 50 points instead of 44. The code fix for the fifth and the whole sixth go to the next iteration. The owner approved 104 points and a ninth Codex review under the same rule on 29 December 2026.

**Increase to 108** — The ninth review confirmed three of the four corrections, found `8b592c58` incomplete and reported four new findings. The owner chose to complete `8b592c58` and fix the two new findings that make something worse than the version in use. RW needs 54 points instead of 50. The other two go to the next iteration. The owner approved 108 points and a tenth Codex review under the same rule on 30 December 2026.

**Increase to 112** — The tenth review confirmed `65b6e1d5`, found `8b592c58` and `e5ea7cc4` incomplete and reported four new findings. The owner chose to complete these two and to fix the two new findings that bring back a silenced press. RW needs 58 points instead of 54. The other two go to the next iteration. The owner approved 112 points and an eleventh Codex review under the same rule on 30 December 2026.

**Increase to 113** — The eleventh review confirmed `d890695c` and reported six new findings, one of them blocking. The owner chose to fix that one, `b78eca44`, accepted what is left of `8b592c58` and `e5ea7cc4`, and moved the other five to the next iteration. RW needs 59 points instead of 58. The owner approved 113 points and a twelfth Codex review, limited to the known defects and their corrections, on 31 December 2026.

**Order** — I01 starts only after V03 passes locally. If recovery needs more points, the owner chose on 28 December 2026 to extend iteration 005 and keep the image work in it. The owner approved 57, later 66, then 77, 83, 89, 95, 98, 104, 108, 112 and 113. Report a new total to the owner before going above it. Never cut recovery, resilience or review to make room. Draft PR #2 is an input to I01. It is not merged as is.

## Tasks

| Task | Title | Requirement | Story | Effort | Owner | Owner File Globs | Status | Agent | Actual | Verdict |
| --- | --- | --- | --- | ---: | --- | --- | --- | --- | --- | --- |
| P01 | Specify exact and estimated times, correlation, delayed callbacks and summary membership | FR-008, FR-009, FR-011, FR-013, FR-046, FR-047 | US2 | 2 | Spec Steward | specs/001-ring-mcp-bridge/contracts/**, schemas/** | done | Claude | — | — |
| D01 | Reproduce the omitted press on an officially paired doorbell, and the duplicate, with a fake clock and two readers | FR-008, FR-011, FR-013, FR-042, SC-002 | US2 | 4 | Implementer | bridge/test/** | done | Claude | — | — |
| R01 | Persist scoped source associations and recovery progress in the home outbox transaction | FR-008, FR-034, FR-036, FR-042, FR-045 | US2, US8 | 7 | Implementer | bridge/src/connector/**, bridge/src/utilities/query-layer/** | done | Claude | — | — |
| R02 | Reconcile delayed metadata, protect live delivery and close each batch exactly once | FR-009, FR-010, FR-011, FR-012, FR-013, FR-014, FR-026, FR-042, FR-046, FR-047 | US2 | 13 | Implementer | bridge/src/connector/**, bridge/src/core/**, schemas/** | done | Claude | — | — |
| V03 | Verify completeness, source identity, recovery summary and crash safety on two readers | FR-008, FR-009, FR-011, FR-013, FR-036, FR-042, SC-002 | US2, US8 | 8 | Implementer | bridge/test/**, specs/001-ring-mcp-bridge/iterations/005/quality/** | done | Claude | — | — |
| P02 | Specify the 1280-pixel agent limit and larger, correctly proportioned stills for approved external services | FR-016, FR-018, FR-020, FR-047 | US3 | 2 | Spec Steward | specs/001-ring-mcp-bridge/spec.md, specs/001-ring-mcp-bridge/contracts/**, specs/001-ring-mcp-bridge/data-model.md | done | Claude | — | — |
| I01 | Deliver stills in the camera's own proportions, larger only to approved external services, and verify with synthetic images | FR-016, FR-018, FR-020, FR-021 | US3 | 6 | Implementer | bridge/src/connector/access/ring-partner/**, bridge/src/core/**, bridge/test/** | done | Claude | — | — |
| H01 | Verify lease, timer, audit, alert and mixed-version controls under fault injection | FR-012, FR-035, FR-042, FR-043, FR-044, FR-045, FR-046 | US2, US6 | 5 | Implementer | bridge/test/** | done | Claude | — | — |
| V02 | Reconcile eligible events, client receipts, processing, email and clock evidence | FR-010, FR-014, FR-042, FR-043, SC-001, SC-003, SC-010 | US2, US6 | 3 | Implementer | specs/001-ring-mcp-bridge/iterations/005/quality/** | done | Claude | — | — |
| RV | Independently review hardening, fixture sensitivity, still-image boundaries and final evidence | FR-011, FR-013, FR-016, FR-020, FR-034, FR-035, FR-042, SC-002 | US2, US3, US6 | 4 | Reviewer | specs/001-ring-mcp-bridge/iterations/005/quality/** | in-progress | Codex | — | — |
| RW | Resolve findings and rerun affected cases for fresh review | FR-008, FR-011, FR-013, FR-016, FR-018, FR-020, FR-042, SC-002 | US2, US3 | 59 | Implementer | bridge/src/**, bridge/test/** | done | Claude | — | — |

## Effort Model

| Setting | Value | Notes |
| ------- | ----- | ----- |
| Effort Unit | story_points | Unit used in task effort, capacity, and retro variance. |
| Capacity per Iteration | 113 | Maximum planned effort before overcommit guidance applies. |
| Iteration Bounding | scope | `scope` keeps requirements fixed; `time` enforces a time ceiling. |
| Time Limit (hours) | n/a | Only applies when iteration bounding is `time`. |
| Overcommit Threshold | 1.0 | Warn planners when total estimated effort exceeds 113 story_points (capacity 113 x threshold 1.0). |
| Defer Strategy | manual | How planning should choose deferrals when the iteration is over capacity. |
| Calibration Enabled | true | When true, retrospectives should suggest future capacity adjustments. |

## Concurrency Rationale

Start with P01 and D01. Preserve both failing controls before changing ingest. R01 precedes R02 because matching and scan checkpoints share the same transaction. Serialize schema and link changes. V03 exercises the integrated path after R02. P02 follows P01, because both edit the same contract files. I01 follows V03. H01 may prepare isolated faults in parallel with D01. V02 may inventory retained evidence independently. Coordinate writes to the evidence register. RV checks design controls before implementation and verifies V03 and RW independently afterward. No execution begins at this planning stop.

## Phase Baseline

| Phase | Estimated effort | Tasks |
| --- | ---: | --- |
| Planning | 4 | P01, P02 |
| Discovery | 4 | D01 |
| Implementation | 26 | R01, R02, I01 |
| Verification | 16 | V03, H01, V02 |
| Review | 4 | RV |
| Rework | 59 | RW |
| Total | 113 | 113 available, none spare |

## Technical design

### Event identity and storage

Use the existing TypeScript and Node interfaces in the [shared architecture](../../plan.md). Ingest at home compares authorized callback and official history metadata. A callback already in the queue can survive by resend. A missing callback requires a second source. Do not assume the community camera scan selects doorbell presses or that any recording implies a press. Confirm the kind and pairing with a fake adapter before relying on either.

- In the home SQLite store, index provider-specific observations by account, grant period, household, device, lens where known, kind, source and source ID. Scope the stable bridge event ID to the same authorized route. Do not equate recording and trigger IDs. Match only unambiguous evidence. Keep distinct triggers separate, including two presses in one interval. Preserve ambiguous candidates for reconciliation and report incomplete coverage.
- Commit associations, the outbound event or evidence update and completed page progress atomically. Use a unique constraint for source reuse. Roll back all three on failure. Never advance a checkpoint across a missing page. Recheck revocation, effective pairing and shared-home policy before publication. Drop disallowed media events. Keep raw provider identifiers private and exclude tokens, labels and media from diagnostics.
- Keep the core log authoritative in hybrid Azure SQL and all-in-one SQLite. Deduplicate by the stable event identity. Commit the row and its batch membership before acknowledging. Preserve location ordering, both client cursors, unacknowledged work and the 30-day event retention rule. Bound observation retention to the associated evidence lifetime. Test forward migration and rollback on populated copies. Retain associations on downgrade and never replay completed control actions.

### Contract and timing decisions for P01

Extend the [connector link](../../contracts/connector-link.md) and [MCP contract](../../contracts/mcp-tools.md) additively. Document fields and schema compatibility before implementation. Keep a known trigger exact. Where official history confirms a press with no callback, retain HIGH by policy, the complete recording interval and the derivation of an explicitly estimated occurrence. Recording start is a candidate estimate, never an exact trigger. Require a visible estimate label in the summary and structured provenance in capable readers. Check legacy rendering before enabling that route. Refuse an unsafe representation and surface incomplete coverage if the client cannot preserve the distinction.

A late callback that matches a press already recovered from history is recorded at home under the original event ID. It creates no second event, sequence, alert or summary member. The event keeps its estimated time and recording interval. The owner chose on 28 December 2026 not to send the exact time as a later correction. Preserve triggered, connector-received and independently received times separately. Exclude estimates from live latency metrics.

### Reconnect and failure handling

Use the existing limiter and the last complete checkpoint with a bounded overlap. Scan up to 24 hours on reconnect. Retry delayed visibility with bounded backoff and observable age. Preserve progress across rate limits, timeouts, page reorder and crashes. Keep live delivery independent of scans and snapshots. Reconnect within 60 seconds under the specified conditions with randomized 1–30 second delays. Resend unacknowledged work after 10 seconds.

Queue a durable `catchup_done` after the batch members. Retain a unique membership record across retries of both members and marker. A later scan with newly confirmed members closes its own correlated batch. Empty rescans and late matching callbacks cannot create another recovery notice. Mark gaps outside the window, expired permissions, unresolved identity or exhausted retries explicitly. An empty backlog alone does not establish completeness.

### Still images for approved external services

Ring stills are requested at 1280 by 720 whatever the camera. Draft PR #2 reports that a square doorbell frame arrives flattened. P02 amends US3, FR-016 and the MCP contract before any image code. Agents keep a limit of 1280 pixels on the longest edge. A larger still goes only to a receiving service the owner has approved for that camera under FR-020, through the authenticated item grant of FR-018. Recognition stays outside the bridge.

I01 adapts draft PR #2 at `c0b00f6` and fixes what the design review found. Take the ratio from the selected lens and never from another one. Respect a lower resolution hint. Keep the camera's proportions when Ring answers 400 and one smaller request follows. Keep the agent and service variants apart in the cache. Whether Ring returns undistorted detail at the larger size needs a separately authorized live request.

## Traceability Summary

| Evidence | Required observation and failure control |
| --- | --- |
| P01, D01 · SC-002 | Configure the fixture doorbell as an officially paired camera and withhold its signed callback. Assert that today's source selection drops the press. An unpaired doorbell is a separate control and cannot satisfy this row. Also cover history that appears only after the first scan and a community history entry that carries `event_id` without `ding_id_str`. Use disposable stores, simulated interfaces and a controlled clock. Start two independent readers at the tail. Stop only the simulated core, keep home running, inject a known HIGH press at 09:03:44 UTC, advance over two minutes, restore and await bounded completion. Repeat with a dropped link. Require the oracle to reject the original six-row omission and naive double ingestion. |
| R01, R02, V03 · SC-002 | Test buffered, absent and delayed callbacks separately. Read both cursors through the last page. Require the same single late HIGH row with the original ID mapping and exact trigger when known. In the history-only case require the estimated flag and interval, and no change when the callback arrives later. A duplicate or missing press fails. |
| R02, V03 · FR-013 | Check one HIGH `bridge.events_recovered` per nonempty batch. Compare exact membership, household, count, highest priority and sequence and occurrence bounds. Require count 1 for the single press and 7 with the six LOW events. No individual late pushes. Lose the acknowledgement, repeat the marker, rescan and restart at write boundaries. Expect identical membership and no second summary. |
| R01, V03 · FR-036, FR-042 | Exercise concurrent callbacks, overlapping recordings, revised intervals, two independent presses, delayed pages, revoked grants, mismatched lenses and partial history. Fail cross-scope joins, collapsed triggers, false certainty and skipped pages. |
| H01 · FR-035, FR-043, FR-044, FR-046 | Revisit [004 operational resilience](../004/quality/hardening-gate.md) under decision `defer-hardening-operational-resilience-concerns-6002fd90`. Simulate lease loss, restart timers, chain mismatch and copy lag above one hour. Check alerts and prevent controls on lost lease. Keep supported reads, delivery and media working with the previous connector. Reject unsupported controls before dispatch. |
| V02 · SC-001, SC-003, SC-010 | Reconcile [original evidence requirements](../../iteration-004-seed.md) under their original conditions. Match at least ten real event IDs against independent receipts and eligible subscription logs. Separate missing receipts from slow arrivals and exclude outage samples. HIGH ≤10 s with 5 s p95 goal, MEDIUM ≤30 s, processing p95 ≤0.5 s. Verify original visible-client observations, simultaneous clocks, seven days without sign-in, alert evaluation and actual email and SMS within 15 minutes. Keep absent evidence unknown and replacement observations separate. |
| P02, I01 · FR-016, FR-018, FR-020, FR-021 | Use synthetic circles, grids and fine lines. Compare decoded size, proportions and retained detail at the receiver for square, 16:9, 4:3 and unknown ratios. Require at most 1280 pixels for every agent. Refuse the larger still for an unapproved service, another camera, a revoked grant or an oversized file. Fail a stretched frame, a ratio from another lens and a cached service image served to an agent. |
| RV, RW | Keep failing controls, reviewer reproduction instructions, per-reader counts, sanitized evidence and tested revision. Verify findings against the corrected revision. Do not infer field acceptance from passing local tests. |

## Quality and release gates

The 27 December resolver returned `quality-profile.custom-composition.v1` with no preset. Apply the [feature quality rules](../../plan.md#phase-1-quality-planning) and [implementation rules](../../implementation-rules.yml) to the actual TypeScript, SQLite, SQL and versioned link surfaces. Require type checking, lint, formatting, secret scan, contract checks, deterministic integration tests and independent security, robustness and test-integrity review. Include concurrent writes, retry and failure injection despite the generic resolver fallback. Image work covers still size, proportions and delivery boundaries only. Public release and new control UI have no work in this slice.

The constitution is an unfilled template. Preserve the existing authorization, data protection and retention requirements. The [hardening gate](quality/hardening-gate.md) requires independent sign-off before implementation. Any unresolved critical concern requires explicit owner disposition. [Evidence](quality/quality-evidence.md) is planned only. No review results or task completion are inferred from this document.

## Owner decisions on 28 December 2026

- **Roles.** Claude implements iteration 005 and Codex reviews it independently. This replaces the earlier assignment, after the project moved from Codex to Claude.
- **Paired camera.** The regression must reproduce the failure on an officially paired doorbell.
- **Image quality.** Include it if it can be done, with a stated preference for having it done in this iteration. Recovery keeps its priority. If recovery grows, extend iteration 005.
- **Reduced scope at 53 points.** The owner answered "A" to the two options. A recovered press keeps its estimated time when a callback arrives later. All-in-one mode gets no live push or saved local reader position in this iteration, and V03 checks its event log only. The existing defects listed in the [hardening gate](quality/hardening-gate.md#existing-defects-outside-this-iteration) go to the next iteration.
- **57 points.** The owner approved `before-implement` after being told that it raises the total from 53 to 57, all in R02. The scope is unchanged.
- **66 points and a third review.** The owner sent a prepared answer that starts "Approved: 66 points and one additional independent Codex review on the exact final pushed commit." It also allows read-only use of the Azure log and event history, and allows no production change or deployment.
- **77 points and a fourth review.** The owner answered "OK, fix all" to the question whether to raise the iteration to 77 points for all 13 open items, followed by one more independent Codex review on the final pushed commit, with no deployment.
- **83 points, a fifth review and a stopping rule.** The owner answered "OK, fix them" to the question whether to raise the iteration to 83 points for seven findings of the fourth review, move four to the next iteration, accept two history limits, and run one more Codex review on the final pushed commit, with no deployment. After that review, only a problem that loses or duplicates an alert, or exposes private data, blocks sign-off.
- **89 points and a sixth review.** On 29 December the owner answered "Yes, fix" to the question whether to raise the iteration to 89 points for six findings of the fifth review, move the seventh to the next iteration, and run one more Codex review on the final pushed commit under the same stopping rule, with no deployment.
- **95 points and a seventh review.** On 29 December the owner answered "yes" to the question whether to raise the iteration to 95 points for six findings of the sixth review, move the seventh to the next iteration, and run one more Codex review on the final pushed commit under a narrower stopping rule, with no deployment.
- **98 points and an eighth review.** On 29 December the owner answered "yes" to the question whether to raise the iteration to 98 points for three findings of the seventh review, move the other seven to the next iteration, and run one more Codex review on the final pushed commit under the same narrower rule, with no deployment.
- **104 points and a ninth review.** On 29 December the owner answered "yes" to the question whether to raise the iteration to 104 points for four findings of the eighth review, document the upgrade limit, move `9fab76a6` and the fix for `0baf86ad` to the next iteration, and run one more Codex review on the final pushed commit under the same rule, with no deployment.
- **108 points and a tenth review.** On 30 December the owner answered "yes" to the question whether to raise the iteration to 108 points for `8b592c58`, `65b6e1d5` and `e5ea7cc4`, move `984ce8b1` and `bd546640` to the next iteration, and run one more Codex review on the final pushed commit under the same rule, with no deployment. The owner approved the reset of the review allowance separately.
- **112 points and an eleventh review.** On 30 December the owner answered "OK, fix" to the question whether to raise the iteration to 112 points for `8b592c58`, `d890695c`, `bda3af2c` and `e5ea7cc4`, move `5248c61c` and `ddae6faf` to the next iteration, and run one more Codex review on the final pushed commit under the same rule, with no deployment. The reset of the review allowance needs a separate approval.
- **113 points and a twelfth review.** On 31 December the owner answered yes to the question whether to raise the iteration to 113 points for `b78eca44`, accept what is left of `8b592c58` and `e5ea7cc4`, move the other five findings to the next iteration, and run one more Codex review, with no deployment. The owner limited that review to the known defects and their corrections, unless something is completely broken.

These answers allocate scope. The plan verdict is a separate step. The [design analysis](design-analysis.md) keeps its wording from 27 December, when the six points were still open.

## Notes

No live actions are authorized. Before any deployment, report the exact tested revision, local results, reversible migration and rollback, compatibility and abort thresholds. Obtain separate owner authorization. Validate core delivery with the previous connector before considering a connector upgrade. For a separately authorized field retest, follow the [controlled sequence](design-analysis.md#later-field-decision). Require pre-outage baselines and saved cursors for both clients, time-aligned evidence, one owner press with home still running, recovery and a repeat scan. Keep native alerts enabled. Record the field verdict independently.

Remain within the [owner's budget](../../product-review-2026-12-27.md#budget) and current permissions. The feature remains open. Broader delivery tracing, subscription health, LOW wording and contention handling are outside this allocation.
