# Design Analysis — Ring MCP Bridge / Iteration 006

**Feature**: 001-ring-mcp-bridge
**Iteration**: 006
**Date**: 2026-12-31
**Spec**: [Ring MCP Bridge](../../spec.md)

This proposal uses the [006 seed](../../iteration-006-seed.md), the [retrospective of 005](../005/retro.md) and the [review of 005](../005/review.md). The owner allowed planning on 31 December 2026, without code. No deployment is authorized.

## Problem Framing

Iteration 005 fixed the lost doorbell press, but only in the repository. The version in use, `77cf043`, still loses it. SC-001, SC-002 and FR-043 can be accepted only with evidence from the real installation.

31 findings are open. By the owner's rule none of them blocks: none loses or repeats an alert that the version in use delivers, and none newly shows private data. One changes the form of an alert: `60284823` can turn a live push into a late summary. One of them limits a deployment: after going back to `77cf043`, a second upgrade breaks the check of the event audit (`0baf86ad`).

005 also showed what recovery changes cost. The rework grew from 3 to 59 points, much of it after one change that made the home read more history.

## Key Design Decision Points

1. Should 006 bring the finished work into use first, or fix more findings first?
2. How can the audit check accept entries that the released version wrote, without also accepting entries that somebody changed?
3. How many review rounds are allowed, and what happens to findings that are open after the last one?

## Alternatives

The owner saw these as options 1, 2 and 3. The letters and the words after them are the labels that Specrew's gate requires.

### Option A: Simplest — release and prove (option 1)

**Approach**: Make the finished work safe to deploy, and prepare the deployment and the field tests. Add only fixes that do not change what recovery tells.

**Architectural pattern**: No new component. A recorded restart of the audit chain, see below.

**Quality features considered**: A way back after a failed deployment, evidence from the real home, and few changes to review.

**Effort estimate**: 42 points, of which 16 are for review and rework.

**Reversibility cost**: Low. The deployment is a separate decision, and the fix for `0baf86ad` makes a later way back repeatable.

**Trade-offs**: The other 26 findings wait. The version in use has most of them already.

```mermaid
flowchart LR
  Fixes --> Review --> Report --> Owner{Owner allows deployment?}
  Owner -->|yes| Deploy --> FieldTests --> SignOff
  Owner -->|no| Deferral --> SignOff
```

### Option B: Reasonable — fix lost and repeated alerts first (option 2)

**Approach**: Correct `6e29a6ab`, `bbe80d39`, `a4b778bf`, `564273a4`, `60284823` and `cd04333f`, and bring the comparison with `77cf043` into the repository first. Deploy in a later iteration.

**Architectural pattern**: Changes inside the existing home connector and delivery.

**Quality features considered**: Fewer known ways to lose or repeat an alert.

**Effort estimate**: 42 points: 19 for the fixes, 3 for the comparison, 2 for dependencies and 18 for review and rework.

**Reversibility cost**: Medium. Four of the six change what recovery tells.

**Trade-offs**: The home keeps losing presses in an outage until a later iteration. The owner would have to defer SC-001, SC-002 and FR-043 again. The risk of long rework is the one that 005 showed.

```mermaid
flowchart LR
  Comparison --> AlertFixes --> Review --> SignOff --> LaterDeployment
```

### Option C: By-the-book — everything (option 3)

**Approach**: Fix all 31 findings, then deploy and test.

**Architectural pattern**: As in options A and B together.

**Quality features considered**: No known defects at the time of the deployment.

**Effort estimate**: About 130 points: 74 for the fixes, 16 for preparation and field evidence, and at least 40 for review and rework.

**Reversibility cost**: High. One review would have to cover many unrelated changes.

**Trade-offs**: About three times the proposed capacity. It repeats the pattern of 005.

```mermaid
flowchart LR
  AllFixes --> ManyRounds --> Deploy --> FieldTests
```

## Applicable Lenses

The [questionnaire](lens-applicability.json) is a technical assessment. It makes no workshop confirmations. No page changes, so `ui-ux` is left out.

- **requirements-nfr**
  - Addressed: Option A is the only one that can close SC-001, SC-002 and FR-043 within 42 points.
- **security-compliance**
  - Addressed: The audit check must still find a changed entry after the fix. Deleted camera frames must also leave the memory at home (`cfa2c62b`).
- **data-storage**
  - Addressed: New, released and new version again must work on one filled database, with SQLite and SQL Server. Two reads at once must not move a saved place back (`b3011cfd`).
- **integration-api**
  - Addressed: The link between home and core keeps its version. Both upgrade orders are tested against `77cf043`.
- **devops-operations**
  - Addressed: The deploy workflow needs a passed CI on the same commit. The dependency and licence gates must pass there.
- **architecture-core**
  - Addressed: No option adds a component or a service.
- **component-design**
  - Addressed: The restart of the chain belongs to the audit store of the core. The home does not know about it.
- **observability-resilience**
  - Addressed: Each health problem must raise its own alert (`a81967df`). An unsent recovery push must survive a missing household (`37ff66b6`).

## Crew Recommendation

**Recommended: Option A.** This is option 1 above.

The lost-press fix helps nobody until it runs at home. The other findings do not become worse by waiting, and the field tests may show which of them matter.

### Proposed work and capacity

| Order | Proposed work | Role | Points |
| --- | --- | --- | ---: |
| 1 | Write the rules for the chain restart, the check for actual effort and the larger test set for Specrew's own run | Spec Steward and Implementer | 2 |
| 2 | Update the dependencies so that both CI gates pass | Implementer | 2 |
| 3 | Fix `0baf86ad`, with the round trip on SQLite and SQL Server | Implementer | 5 |
| 4 | Raise an alert for each health problem (`a81967df`) | Implementer | 2 |
| 5 | Fix `37ff66b6`, `b3011cfd` and `cfa2c62b` | Implementer | 6 |
| 6 | Prepare the deployment: migrations on a filled test database, speed on slow storage, steps, way back and stop conditions | Implementer | 4 |
| 7 | After an approved deployment: outage test, timed press, complete event list and test email | Owner and Implementer | 5 |
| 8 | Independent review | Reviewer | 4 |
| 9 | Rework reserve | Implementer | 12 |
| | Total | | 42 |

All points are estimates. No earlier iteration measured its effort.

### The audit chain after going back

`77cf043` writes only to the chain of the 30-day event audit. It advances the counter and leaves the two check values of each entry empty.

| Way | Result |
| --- | --- |
| Accept every entry without check values | Simple. Somebody who empties the values of a changed entry would not be noticed. |
| **Record the gap and start again (proposed)** | When the new version starts and finds such entries, it writes the range to the one-year audit, under the lock of the chain. The chain then starts again after the last entry, and the owner is told once. |
| Forbid the second upgrade | Safe, but after one step back the home stays on the old version. |

The released version also deletes expired protected entries at the start of the chain. The review of 005 did not describe that. The same restart covers it, as the [plan](plan.md#audit-chain-after-going-back-r01) explains. Entries before a restart are no longer protected as a chain. The hardening review must check whether a false restart could hide a change, and what the owner sees. The write-once copy keeps the record of the restart, because it covers the one-year audit.

### Review limit

- One hardening review before the code, and at most two code reviews by Codex.
- The rule of 005 stays. A finding blocks only if the change makes something worse than `77cf043`: it loses or repeats an alert, or shows private data.
- If something still blocks after the second code review, work stops. The owner gets the choices with a range of points, not only the price of one more round.
- All other findings go to the [seed](../../iteration-006-seed.md) of the next iteration.

### What needs a separate yes from the owner

A pull request or another way to run the CI, the deployment, any use of a copy of the live data, the outage test and any new cost. Separate alerts for each health problem add about $0.15 a month for each further problem, so at most about $1.20 to today's $1.50. This is derived from the public price list for Israel Central, read on 31 December 2026. The ceiling of $30 a month stays.

If the owner does not allow the deployment, step 7 cannot be done. SC-001, SC-002 and FR-043 would then need new deferrals.

## Human Decision

- **Chosen option**: Option A — release and prove, shown to the owner as option 1.
- **Decision verdict**: On 31 December 2026 the owner first asked what the release would improve, and then answered "OK, agree. Option 1". Plan approval is a separate step.
- **Decision recorded in commit**: 8ac36dce1555266ff354ec67cb635061a8b8ba72
- **Later change**: After the hardening review the owner agreed to a larger size. The [plan](plan.md#change-of-size-after-the-hardening-review) has 46 points, and `cfa2c62b` moves to iteration 007.
- **Reason**: The owner agreed with the recommendation and gave no further reason.
- **Register**: The [design decision register](../../design-decisions.json) accepts only replies that begin with "design decision". The owner's words were not changed to fit, so it has no entry for 006.
- **Scope**: This choice allows planning. It does not allow code, a pull request, a deployment, the outage test or new cost.
