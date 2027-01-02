# Iteration Plan: 006

**Schema**: v1
**Spec**: [../../spec.md](../../spec.md)
**Status**: executing
**Capacity**: 46/46 story_points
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

- **In scope.** The dependency updates, four findings (`0baf86ad`, `a81967df`, `37ff66b6` and `b3011cfd`), the preparation of the deployment, and the field evidence for SC-001, SC-002 and FR-043.
- **Out of scope.** The other 27 findings in the [seed](../../iteration-006-seed.md), every change to what recovery reads or tells, and new functions.
- **Capacity.** 30 points of work, 4 for review and 12 reserved for rework. All points are estimates, because no earlier iteration measured its effort. Nothing is spare. If the work needs more, the owner decides first.

## Change of size after the hardening review

The [hardening gate](quality/hardening-gate.md#size-and-scope) has the reasons. Codex estimated 51 points for the approved work. The Implementer proposed 46 points and moved F03, the camera frames in memory at home, to iteration 007. On 31 December 2026 the owner answered "OK, we can have it a bit bigger". The Implementer read this as the proposed 46 points. The approval of `before-implement` confirms or corrects it.

## Tasks

| Task | Title | Requirement | Story | Effort | Owner | Owner File Globs | Status | Agent | Actual | Verdict |
| --- | --- | --- | --- | ---: | --- | --- | --- | --- | --- | --- |
| P01 | Define the restart of the audit chain, the check for actual effort and the test set of Specrew's own run | FR-035, FR-043, FR-046 | US6 | 2 | Spec Steward | specs/001-ring-mcp-bridge/contracts/**, specs/001-ring-mcp-bridge/data-model.md, scripts/**, .specrew/verification-plan.json | done | Claude | 0.6 h | — |
| D01 | Update the dependencies so that the audit and licence gates pass | FR-038, FR-042 | US2, US7 | 2 | Implementer | package.json, package-lock.json, bridge/package.json, scripts/** | done | Claude | 0.5 h | — |
| R01 | Start the event audit chain again, on record, after going back to the released version and upgrading | FR-035, FR-046 | US6 | 8 | Implementer | bridge/src/core/access/audit/**, bridge/src/core/managers/event/**, bridge/src/utilities/query-layer/migrations/**, bridge/test/** | done | Claude | 0.4 h | — |
| A01 | Raise an alert for each health problem, also when another one is active | FR-043, SC-010 | US6 | 3 | Implementer | infra/modules/**, bridge/test/infra/** | done | Claude | 0.2 h | — |
| F01 | Keep an unsent recovery push while its household is missing | FR-013 | US2 | 3 | Implementer | bridge/src/core/clients/delivery/**, bridge/src/host/**, bridge/test/** | done | Claude | 0.3 h | — |
| F02 | Never move a client's saved place back when two reads overlap | FR-011 | US2 | 2 | Implementer | bridge/src/core/access/subscriptions/**, bridge/test/** | done | Claude | 0.2 h | — |
| V01 | Prepare the deployment: migrations on a filled database, speed on slow storage, both version orders, steps, way back with its photo limit, and stop conditions | FR-042, FR-045, FR-046, SC-011 | US2, US7 | 5 | Implementer | bridge/test/**, infra/**, specs/001-ring-mcp-bridge/iterations/006/quality/** | done | Claude | 1.5 h | — |
| V02 | After an approved deployment, collect the field evidence with the owner | FR-042, FR-043, SC-001, SC-002 | US2, US6 | 5 | Implementer | specs/001-ring-mcp-bridge/iterations/006/quality/** | done | Claude | 2.4 h | — |
| RV | Review the hardening controls before code, then the finished change in at most two rounds | FR-011, FR-013, FR-035, FR-043, FR-046 | US2, US6 | 4 | Reviewer | specs/001-ring-mcp-bridge/iterations/006/quality/** | done | Codex | 1.6 h | — |
| RW | Correct findings that block by the owner's rule and rerun the affected checks | FR-011, FR-013, FR-035, FR-043, FR-046 | US2, US6 | 12 | Implementer | bridge/src/**, bridge/test/**, infra/** | done | Claude | 1.8 h | — |

## Effort Model

| Setting | Value | Notes |
| ------- | ----- | ----- |
| Effort Unit | story_points | Unit used in task effort, capacity, and retro variance. |
| Capacity per Iteration | 46 | Maximum planned effort before overcommit guidance applies. |
| Iteration Bounding | scope | `scope` keeps requirements fixed; `time` enforces a time ceiling. |
| Time Limit (hours) | n/a | Only applies when iteration bounding is `time`. |
| Overcommit Threshold | 1.0 | Warn planners when total estimated effort exceeds 46 story_points (capacity 46 x threshold 1.0). |
| Defer Strategy | manual | How planning should choose deferrals when the iteration is over capacity. |
| Calibration Enabled | true | When true, retrospectives should suggest future capacity adjustments. |

## Concurrency Rationale

1. P01 first writes the contract and design text for R01. This is still planning.
2. RV does the hardening review of that text and signs the hardening gate.
3. The owner decides on `before-implement`. No code or script changes before that.
4. P01 then adds the effort check and the larger test set. D01 follows, so that every later test runs with the new dependencies.
5. R01 is the largest and goes first. A01, F01 and F02 follow in any order. The tasks run one after the other, because their folders overlap.
6. V01 needs all of them. The code review and RW follow.
7. V02 needs an approved deployment and comes last. RV ends with a look at the field evidence.

## Phase Baseline

| Phase | Estimated effort | Tasks |
| --- | ---: | --- |
| Planning | 2 | P01 |
| Implementation | 18 | D01, R01, A01, F01, F02 |
| Verification | 10 | V01, V02 |
| Review | 4 | RV |
| Rework | 12 | RW |
| Total | 46 | 46 available, none spare |

## Technical design

### Audit chain after going back (R01)

`77cf043` writes only the chain of the 30-day event audit. It leaves the two check values of each entry empty. Its 30-day deletion also removes protected entries at the start of the chain and does not move the recorded start. Both make the check fail after the next upgrade. The review of 005 described only the first. The second comes from reading both versions and is not tested yet.

- Each time the new version takes the lease, it looks for both signs. It does this under the lock of the chain, before it accepts a link or starts its maintenance.
- If it finds one, it starts the chain again after the last entry and saves the old section in a new table. The first upgrade starts the chain in the same way. This step is short, so no event waits.
- It then checks the old section in the background. The restart and the result of the check each get an entry in the one-year audit. The write-once copy then holds them too.
- The owner sees one notice for each restart. A restart is never silent.
- One changed, emptied or removed entry inside the protected part is still a mismatch, also in an old section. Entries removed at its very start look the same as the deletion by the released version. They cause a restart, and only the notice shows it.

The entries before a restart are no longer protected as a chain. The [data model](../../data-model.md#audit-entry) has the exact conditions. The notice uses the health alert, so it arrives by email and SMS. The hardening review must try to hide a change behind a false restart.

### Health alerts (A01)

The query returns one row for each active problem instead of only the first. It also reports a restart of the event chain. The first step of the query stays without a grouping key, so that a silent core still gives a row. When the core is silent, only that problem is reported. The alert rule keeps a separate state for each problem. A problem that starts while another one is active then sends its own email and SMS. The silent core must still raise an alert when no sample arrives. The added cost is about $0.15 a month for each further problem, at most about $1.20. This is derived from the public price list for Israel Central of 31 December 2026.

### Small fixes

- **F01.** "The household is not known now" and "the household may not receive pushes" become two different answers. Only the second one ends a saved push. The saved push still ends with its retention time.
- **F02.** The comparison of the saved place moves into the write itself, for SQL Server and SQLite. The test uses overlapping transactions on a real SQL Server.

### Dependencies (D01)

`ws` needs a new version number. `tar` comes through the Ring library, and a changed override alone does not move the lock file. Both gates must pass with the npm version of the CI. `ring-client-api` stays at 15.0.0, because the owner decides on that update.

### Deployment (V01, V02)

The deploy workflow accepts only a commit whose CI passed. The CI starts for a pull request, so V01 ends with a question to the owner about a draft pull request. The workflow and the GitHub environment do not limit a deployment to `main`, as checked on 31 December 2026. A merge is therefore not needed.

1. V01 prepares a report for the owner: results, migrations, order of the steps, stop conditions and the way back.
2. The report separates "the released version still works" from "the upgrade can be undone". Migrations only go forward. After going back, photos and clips of official-camera events that the new version recorded are not found until the next upgrade.
3. After RW the report is brought up to date. It names one commit. That commit is the one that Codex reviewed, that passed the CI and that the owner is asked to deploy.
4. The owner decides on the deployment. Without that decision nothing in Azure or at home changes.
5. The core goes first and works with the previous home. The home follows after the core is checked. The switches for arming, disarming and lights stay off.
6. V02 then collects the evidence. The owner approves the outage test separately.

If the owner does not allow the deployment, V02 cannot be done. SC-001, SC-002 and FR-043 then need new deferrals by the owner before sign-off.

## Review limit

- One hardening review before the code, with one follow-up that the owner allowed on 31 December 2026, and at most two code reviews by Codex, unless the owner decides otherwise.
- A finding blocks only if the change makes something worse than `77cf043`: it loses or repeats an alert, or shows private data.
- If something still blocks after the second code review, work stops. The owner gets the choices with a range of points.
- All other findings go to the seed of the next iteration.
- Codex runs a named set of tests in each round, or states that it ran none.

## Traceability Summary

| Evidence | Required observation and failure control |
| --- | --- |
| P01 · FR-035, FR-043, FR-046 | The contract names the conditions for a restart, its record and what the owner sees. A finished task without actual effort fails the new check. Specrew's own run includes `event-media`, `media-handoff` and `direct-media-size`. |
| D01 · FR-038, FR-042 | The audit gate and the licence gate pass. The whole test matrix, the browser checks and the image check pass with the new versions. Old and new `ws` exchange messages in both directions. |
| R01 · FR-035, FR-046 | One filled database goes through the new, the released and again the new version, on SQLite and SQL Server. One run adds events in the released version, and one lets it delete expired protected entries. Before the fix both fail. After it the chain starts again, the one-year audit has one record, the check passes and the 30-day deletion works. A changed entry, an emptied entry and a removed entry inside the protected part must each still fail. |
| A01 · FR-043, SC-010 | With one problem active, a second one gives its own result. The test that iteration 005 marked as a known failure for `a81967df` passes without its mark. A silent core still raises an alert. |
| F01 · FR-013 | A push fails, the household disappears from one inventory and returns. The push arrives once. A household that is really withdrawn gets no push. |
| F02 · FR-011 | Two overlapping reads end in both orders. The saved place is the later one each time. The test fails on the code of iteration 005. |
| V01 · FR-042, FR-045, FR-046, SC-011 | Migrations run on a filled database from `77cf043`. Both version orders work. The speed on slow storage is measured. The report names the photo limit after going back and the final commit. The expected monthly cost stays under $30. |
| V02 · SC-001, SC-002, FR-042, FR-043 | SC-001 (changed on 2 January 2027): over all camera alerts of the period, the bridge adds at most 2 seconds at the 95th percentile and never more than 5 seconds while the connection works. At least ten real HIGH presses are among them. Ring's share is reported. MEDIUM within 30 seconds is reported again. SC-002: one outage of the core and one dropped home link, each with a real press. All HIGH events are readable from the cursor of each reader, none skipped and none repeated under a second ID. Each event in Dot's full list for a named period matches one stored event, and missing ones are named. FR-043: a real alert arrives by email and by SMS within 15 minutes. FR-042: only the catch-up after a gap. The seven days without a sign-in passed in iteration 005. Unknown stays unknown. |
| RV, RW | Every correction has a test that failed first. Results name the exact commit. A local pass is never called field evidence. |

## Quality and release gates

The resolver returned `quality-profile.custom-composition.v1` with no preset. The [feature quality rules](../../plan.md#phase-1-quality-planning) and the [implementation rules](../../implementation-rules.yml) apply to TypeScript, SQLite, SQL Server, Bicep and the alert query. Required are type checking, lint, formatting, secret scan, contract checks, the full test matrix and the independent review. No page changes, so page design does not apply.

The [hardening gate](quality/hardening-gate.md) needs the sign-off of the Reviewer before implementation. Dependencies are checked again just before sign-off and before a deployment.

## Notes

This plan authorizes nothing outside planning. Code starts only after the owner has approved the plan, the tasks and `before-implement`. A pull request, a deployment, any use of a copy of live data, the outage test and new costs each need their own approval. The [budget](../../product-review-2026-12-27.md#budget) stays at $30 a month.
