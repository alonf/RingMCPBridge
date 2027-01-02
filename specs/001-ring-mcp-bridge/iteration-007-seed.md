# Iteration 007 seed

This page lists what iteration 006 adds to the list of open work. On 1 January 2027 the owner decided that all open findings of 006 move to iteration 007. The findings from iteration 005 stay in the [006 seed](iteration-006-seed.md), with their proposed places. The owner chooses the scope later. Nothing here authorizes work, a deployment, a pull request or a merge.

## Findings from the code review of 006

The [evidence of 006](iterations/006/quality/quality-evidence.md#rv-first-code-review-1-january-2027) says why none of these is worse than the release of 2 December 2026 (`77cf043`). The points are the Implementer's estimates for the fix and its tests, without review and rework.

| Finding | Defect | Severity | Points |
| --- | --- | --- | ---: |
| `d3de856d` | While the archive is unreachable, damage in the current event audit raises no alert | major | 2 |
| `41d4d8ee` | A check of the old section that never finishes holds back the restart notice and the write-once copy | major | 2 |
| `14113cbd` | The same restart notice can come twice after an outage of the core | major | 2 |
| `03b2469e` | `/readyz` says `ready` before the core can accept a home | major | 1 |
| `05e5da18` | A saved push can go out some seconds after its 24 hours | minor | 1 |
| `795fc24c` | An expired push for a missing household leaves a small entry in memory | minor | 1 |
| `bd967564` | The notice of automatic arming has no last check of the household | minor | 1 |

## New findings from the second code review of 006

The owner had the other two, `0a357d40` and `e1b94c2b`, corrected in 006.

| Finding | Defect | Severity | Points |
| --- | --- | --- | ---: |
| `de3dbf2a` | Damage in the event audit also raises the notice that the copy is late | major | 1 |
| `53b5ea65` | An escaped pipe in a task title gets past the effort check | minor | 1 |

## New findings from the repeated code review of 006

`8a2e1c82` is the only one that is worse than the released version by the letter of the owner's rule. The owner saw that and moved it here.

| Finding | Defect | Severity | Points |
| --- | --- | --- | ---: |
| `8a2e1c82` | A slow health read can bring back a wait that a stored inventory has ended, so a saved summary can go out about one minute too early | blocking | 1 |
| `af188887` | An event stream stays connected to a core that has lost the lease, and gets no events there | major | 2 |
| `ec691c6f` | A deletion of expired entries during the audit check can report damage that does not exist | major | 1 |
| `4f9b7c53` | Offering many saved summaries again delays the live events behind them | minor | 1 |

## Found in the rehearsal of the deployment

| What | Points |
| --- | ---: |
| After a cold start, SQL Server creates statistics while a press waits. The press was 28 seconds late, in the released version too | 3 |
| Migration 28 can pass the 15 seconds for a statement on very slow storage. The second start finishes it | 2 |
| Both versions report `0.1.0`, so `get_health` cannot tell which one runs | 1 |
| The workflow cannot build an image without deploying it | 2 |
| The workflow uses the Bicep version of the machine it gets. It needs a fixed one, and a test that compares the compiled template with the last one that was deployed (DRIFT-006-04) | 2 |

## Found in the field

| What | Points |
| --- | ---: |
| Ring often sends a quicker notice before its signed callback, about 2 seconds earlier in half of 27 cases. Find out whether the bridge can use it and still send one alert for each event | 3 |
| After the home was away for 4 minutes, a press came back only one hour later, with the regular read of Ring's history. Ring's repeated callbacks did not arrive either. Find the cause, and recover such a press in the first hour. Check too that a press which Ring lists more than 15 minutes late cannot be missed for good | 3 |
| Field evidence that 006 leaves open: ten live doorbell presses (SC-001), the full list of each reader for a named period against the stored events, with missing events named and no event under two IDs (SC-002), the email of an alert (FR-043) | 2 |

## Dependency updates

| What | Points |
| --- | ---: |
| `hono` 4.13.28 and a `koa` after 3.3.0, for two reports of low severity. Then the development tools with reports of moderate severity | 1 |

## For the plan

Add the section `Review budget` to the feature plan before the owner approves the implementation. It names the number of reviews and a second reviewer after Codex. Without it a second failure of Codex stops the review until the owner allows another reviewer, see DRIFT-006-03.

## Moved from iteration 006

`cfa2c62b`, the camera frames that stay in memory at home. The [hardening gate](iterations/006/quality/hardening-gate.md#why-f03-moves-to-iteration-007) names what a safe fix needs.
