# Iteration Plan: 006

**Schema**: v1
**Spec**: [../../spec.md](../../spec.md)
**Status**: planning
**Capacity**: 42/42 story_points
**Started**: 2026-12-31
**Completed**:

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

Make the work of iterations 004 and 005 safe to deploy, and prove it in the real home after the owner allows a deployment. This is [Option A](design-analysis.md#human-decision) of the design analysis, which the owner saw as option 1. The version in use, `77cf043`, still loses a doorbell press during an outage.

- **In scope.** The dependency updates, five findings (`0baf86ad`, `a81967df`, `37ff66b6`, `b3011cfd` and `cfa2c62b`), the preparation of the deployment, and the field evidence for SC-001, SC-002 and FR-043.
- **Out of scope.** The other 26 findings in the [seed](../../iteration-006-seed.md), every change to what recovery reads or tells, and new functions.
- **Capacity.** 26 points of work, 4 for review and 12 reserved for rework. All points are estimates, because no earlier iteration measured its effort. Nothing is spare. If the work needs more, the owner decides first.

## Tasks

| Task | Title | Requirement | Story | Effort | Owner | Owner File Globs | Status | Agent | Actual | Verdict |
| --- | --- | --- | --- | ---: | --- | --- | --- | --- | --- | --- |
| P01 | Define the restart of the audit chain, the check for actual effort and the test set of Specrew's own run | FR-035, FR-043, FR-046 | US6 | 2 | Spec Steward | specs/001-ring-mcp-bridge/contracts/**, specs/001-ring-mcp-bridge/data-model.md, scripts/**, .specrew/verification-plan.json | planned | Claude | — | — |
| D01 | Update the dependencies so that the audit and licence gates pass | FR-038, FR-042 | US2, US7 | 2 | Implementer | package.json, package-lock.json, bridge/package.json, scripts/** | planned | Claude | — | — |
| R01 | Accept a recorded gap in the event audit after going back to the released version and upgrading again | FR-035, FR-046 | US6 | 5 | Implementer | bridge/src/core/access/audit/**, bridge/src/core/managers/event/**, bridge/src/utilities/query-layer/migrations/**, bridge/test/** | planned | Claude | — | — |
| A01 | Raise an alert for each health problem, also when another one is active | FR-043, SC-010 | US6 | 2 | Implementer | infra/modules/**, bridge/test/infra/** | planned | Claude | — | — |
| F01 | Keep an unsent recovery push while its household is missing | FR-013 | US2 | 2 | Implementer | bridge/src/core/clients/delivery/**, bridge/src/host/**, bridge/test/** | planned | Claude | — | — |
| F02 | Never move a client's saved place back when two reads overlap | FR-011 | US2 | 2 | Implementer | bridge/src/core/access/subscriptions/**, bridge/test/** | planned | Claude | — | — |
| F03 | Remove camera frames from memory at home after deletion and after the retention time | FR-021, FR-037 | US3, US6 | 2 | Implementer | bridge/src/connector/**, bridge/src/core/**, bridge/test/** | planned | Claude | — | — |
| V01 | Prepare the deployment: migrations on a filled database, speed on slow storage, both version orders, steps, way back and stop conditions | FR-042, FR-045, FR-046, SC-011 | US2, US7 | 4 | Implementer | bridge/test/**, infra/**, specs/001-ring-mcp-bridge/iterations/006/quality/** | planned | Claude | — | — |
| V02 | After an approved deployment, collect the field evidence with the owner | FR-042, FR-043, SC-001, SC-002 | US2, US6 | 5 | Implementer | specs/001-ring-mcp-bridge/iterations/006/quality/** | planned | Claude | — | — |
| RV | Review the hardening controls before code, then the finished change in at most two rounds | FR-011, FR-013, FR-035, FR-043, FR-046 | US2, US6 | 4 | Reviewer | specs/001-ring-mcp-bridge/iterations/006/quality/** | planned | Codex | — | — |
| RW | Correct findings that block by the owner's rule and rerun the affected checks | FR-011, FR-013, FR-035, FR-043, FR-046 | US2, US6 | 12 | Implementer | bridge/src/**, bridge/test/**, infra/** | planned | Claude | — | — |

## Effort Model

| Setting | Value | Notes |
| ------- | ----- | ----- |
| Effort Unit | story_points | Unit used in task effort, capacity, and retro variance. |
| Capacity per Iteration | 42 | Maximum planned effort before overcommit guidance applies. |
| Iteration Bounding | scope | `scope` keeps requirements fixed; `time` enforces a time ceiling. |
| Time Limit (hours) | n/a | Only applies when iteration bounding is `time`. |
| Overcommit Threshold | 1.0 | Warn planners when total estimated effort exceeds 42 story_points (capacity 42 x threshold 1.0). |
| Defer Strategy | manual | How planning should choose deferrals when the iteration is over capacity. |
| Calibration Enabled | true | When true, retrospectives should suggest future capacity adjustments. |

## Concurrency Rationale

P01 comes first, and then the first checkpoint of RV. No product code changes before both are done and the owner has approved `before-implement`. D01 follows, so that every later test runs with the new dependencies. R01, A01, F01, F02 and F03 touch different files and can be done in any order. R01 is the largest and goes first. V01 needs all of them. The code review follows V01, and RW follows the review. V02 needs an approved deployment and comes last. RV ends after V02 with a look at the field evidence.

## Phase Baseline

| Phase | Estimated effort | Tasks |
| --- | ---: | --- |
| Planning | 2 | P01 |
| Implementation | 15 | D01, R01, A01, F01, F02, F03 |
| Verification | 9 | V01, V02 |
| Review | 4 | RV |
| Rework | 12 | RW |
| Total | 42 | 42 available, none spare |

## Technical design

### Audit chain after going back (R01)

`77cf043` writes only the chain of the 30-day event audit. It advances the counter and leaves the two check values of each entry empty. The new version then reports a mismatch, and later the 30-day deletion stops.

- When the new version starts, it looks for entries without check values after the last checked entry. It does this under the lock of the chain and before it writes a new event.
- It records the first and last number of the gap and the count of entries in the one-year audit, in the same transaction. The chain then continues after the gap.
- The check accepts a gap only if the one-year audit has a record for exactly that range. A single entry whose check values were emptied is still a mismatch.
- The 30-day deletion can pass a recorded gap. The owner sees one notice for each gap.
- P01 decides where the record is kept and how the owner is told. The hardening review must try to hide a change behind a false gap.

The entries inside a gap stay unprotected, as they always are in the released version. The write-once copy covers only the two longer audits, so a gap does not touch it.

### Health alerts (A01)

The query returns one row for each active problem instead of only the first. The alert rule keeps a separate state for each problem. A problem that starts while another one is active then sends its own email and SMS. The silent core must still raise an alert when no sample arrives. The added cost is about $0.15 a month for each further problem, at most about $1.20. This is derived from the public price list for Israel Central of 31 December 2026.

### Small fixes

- **F01.** "The household is not known now" and "the household may not receive pushes" become two different answers. Only the second one ends a saved push. The saved push still ends with its retention time.
- **F02.** The comparison of the saved place moves into the write itself, for SQL Server and SQLite. The test uses overlapping transactions on a real SQL Server.
- **F03.** A deletion by the owner reaches the home, also when the home was not connected at that moment. Frames older than the retention time are not served.

### Dependencies (D01)

`ws` needs a new version number. `tar` comes through the Ring library, and a changed override alone does not move the lock file. Both gates must pass with the npm version of the CI. `ring-client-api` stays at 15.0.0, because the owner decides on that update.

### Deployment (V01, V02)

The deploy workflow accepts only a commit whose CI passed. The CI starts for a pull request, so V01 ends with a question to the owner about a draft pull request. A merge is not needed for a deployment from the branch.

1. V01 gives the owner a report: the tested commit, results, migrations, order of the steps, way back and stop conditions.
2. The owner decides on the deployment. Without that decision nothing in Azure or at home changes.
3. The core goes first and works with the previous home. The home follows after the core is checked. The switches for arming, disarming and lights stay off.
4. V02 then collects the evidence: an outage test with one real press, presses with an independent start time, Dot's full list against the stored events, and a test alert email. The owner approves the outage test separately.

If the owner does not allow the deployment, V02 cannot be done. SC-001, SC-002 and FR-043 then need new deferrals by the owner before sign-off.

## Review limit

- One hardening review before the code and at most two code reviews by Codex, unless the owner decides otherwise.
- A finding blocks only if the change makes something worse than `77cf043`: it loses or repeats an alert, or shows private data.
- If something still blocks after the second code review, work stops. The owner gets the choices with a range of points.
- All other findings go to the seed of the next iteration.
- Codex runs a named set of tests in each round, or states that it ran none.

## Traceability Summary

| Evidence | Required observation and failure control |
| --- | --- |
| P01 · FR-035, FR-043, FR-046 | The contract names the record of a gap, what the check accepts and what the owner sees. A finished task without actual effort fails the new check. Specrew's own run includes `event-media`, `media-handoff` and `direct-media-size`. |
| D01 · FR-038, FR-042 | The audit gate and the licence gate pass. The whole test matrix, the browser checks and the image check pass with the new versions. Old and new `ws` exchange messages in both directions. |
| R01 · FR-035, FR-046 | One filled database goes through the new, the released and again the new version, on SQLite and SQL Server. Before the fix the check fails. After it the check passes, the deletion passes the gap and new events continue the chain. A changed entry, an emptied entry and a gap without its record must each still fail. |
| A01 · FR-043, SC-010 | With one problem active, a second one gives its own result. The test that iteration 005 marked as a known failure for `a81967df` passes without its mark. A silent core still raises an alert. |
| F01 · FR-013 | A push fails, the household disappears from one inventory and returns. The push arrives once. A household that is really withdrawn gets no push. |
| F02 · FR-011 | Two overlapping reads end in both orders. The saved place is the later one each time. The test fails on the code of iteration 005. |
| F03 · FR-021, FR-037 | After a deletion no earlier frame is served, also after a reconnect. The same holds after the retention time. |
| V01 · FR-042, FR-045, FR-046, SC-011 | Migrations run on a filled database from `77cf043`. Both version orders work. The speed on slow storage is measured. The expected monthly cost stays under $30. |
| V02 · SC-001, SC-002, FR-042, FR-043 | HIGH within 10 seconds of an independent start time. Every press of the outage test arrives once for each reader. Each event in Dot's list matches one stored event, and missing ones are named. The test email arrives. Unknown stays unknown. |
| RV, RW | Every correction has a test that failed first. Results name the exact commit. A local pass is never called field evidence. |

## Quality and release gates

The resolver returned `quality-profile.custom-composition.v1` with no preset. The [feature quality rules](../../plan.md#phase-1-quality-planning) and the [implementation rules](../../implementation-rules.yml) apply to TypeScript, SQLite, SQL Server, Bicep and the alert query. Required are type checking, lint, formatting, secret scan, contract checks, the full test matrix and the independent review. No page changes, so page design does not apply.

The [hardening gate](quality/hardening-gate.md) needs the sign-off of the Reviewer before implementation. Dependencies are checked again just before sign-off and before a deployment.

## Notes

This plan authorizes nothing outside planning. Code starts only after the owner has approved the plan, the tasks and `before-implement`. A pull request, a deployment, any use of a copy of live data, the outage test and new costs each need their own approval. The [budget](../../product-review-2026-12-27.md#budget) stays at $30 a month.
