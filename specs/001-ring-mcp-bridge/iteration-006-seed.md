# Iteration 006 seed

On 31 December 2026 the owner allowed planning of iteration 006, without code. This page lists what is open after iteration 005 and proposes a place for each item. The owner chooses the scope in the [design analysis](iterations/006/design-analysis.md). Nothing here authorizes a deployment, a pull request or a merge.

## Requirements that wait for field evidence

The owner deferred these to iteration 006 by typed line. Each needs a deployed version or a real event.

| Requirement | What is missing |
| --- | --- |
| SC-002 | The real outage test of 16 December has not been repeated. The local recovery tests pass. |
| SC-001 | No HIGH event was timed from its real trigger. No list shows that every event arrived. |
| FR-043 | No record shows that an alert email arrives. |

## Before any deployment

- Update the dependencies. The audit gate of the CI must pass. `ws` is a changed version number. `tar` comes through the Ring library and needs a corrected lock file.
- Run the CI on the branch. It has never run there, and the deploy workflow requires it on the same commit.
- Fix `0baf86ad`, or accept that going back to `77cf043` is possible only once.
- Test the migrations on a filled database, and the speed on storage like that of Azure SQL Basic.

## Findings from iteration 005

The [review of 005](iterations/005/review.md#not-covered) lists the findings with their severity. The points are the Implementer's estimates for the fix and its tests, without review and rework. "Recovery" says whether the fix changes which past events the home reads or tells. Such a fix needs as many points for review and rework as for the work itself.

| Finding | Defect | Points | Recovery | Proposed place |
| --- | --- | ---: | --- | --- |
| `0baf86ad` | Upgrading again after going back breaks the audit check | 8 | No | 006 |
| `a81967df` | One health problem hides a second one from the alert | 3 | No | 006 |
| `37ff66b6` | A saved recovery push is cleared while its household is missing | 3 | No | 006 |
| `b3011cfd` | Two reads at once can move a client's saved place back | 2 | No | 006 |
| `cfa2c62b` | Deleting cached media leaves camera frames in memory at home | 5 | No | 007 |
| `6e29a6ab` | A live press before the first inventory is stored but not pushed | 4 | No | 007 |
| `a4b778bf` | A new push rule does not connect the camera's live feed | 3 | No | 007 |
| `60284823` | A slow household check turns a live press into a late one | 2 | Yes | 007 |
| `bbe80d39` | After a move, history still uses the former household's rules | 4 | Yes | 007 |
| `564273a4` | Push and history give one motion two IDs | 3 | Yes | 007 |
| `cd04333f` | A press almost a day old is lost after a failed first read | 3 | Yes | 007 |
| `bd546640` | A backdated pairing can leave a press outside both histories | 3 | Yes | 007 |
| `9fab76a6` | Moving a scheduled pairing earlier skips official history | 2 | Yes | 007 |
| `73c5df88` | A press with a very long ID is dropped without a warning | 1 | Yes | 007 |
| `35d4cb71` | The only lens that separates two presses can be dropped | 2 | Yes | 007 |
| `984ce8b1` | An old marker can split one recovery summary in two | 4 | Yes | 007 |
| `fe5e7be2` | A late inventory merges two recovery summaries | 3 | Yes | 008 |
| `5248c61c` | A retry forgets a damaged history entry | 3 | Yes | 008 |
| `b77d7459` | No warning when history fails before a scheduled switch | 2 | Yes | 008 |
| `0659312b` | Relinking erases an unsent history warning | 2 | Yes | 008 |
| `acff91f5` | A failure in one household warns another | 2 | Yes | 008 |
| `de275657` | No warning for a camera whose household is not known yet | 2 | Yes | 008 |
| `ca9a6025` | Automatic light switch-offs are missing from the control audit | 2 | No | 008 |
| `70296b43` | Device history leaves out manual light commands | 3 | No | 008 |
| `4408593e` | Old events show a moved device's new name and room | 1 | No | 008 |
| `10b442a3` | Earlier rules are kept for more than two days | 1 | No | 008 |
| `809c0789` | `get_motion` leaves out some long recordings | 2 | No | 008 |
| `9eb04040` | A lens learned late does not reach the photo request | 2 | No | 008 |
| `ddae6faf` | Two outage tests check less than they should | 1 | No | 008 |
| `af31cfe4` | All-in-one mode has no live push to local clients | 3 | No | 008 |
| `77544bc8` | All-in-one mode repeats the first page without a cursor | 1 | No | 008 |

The 31 fixes add up to 82 points. The hardening review of 006 raised four of the estimates and moved `cfa2c62b` to 007. The [hardening gate](iterations/006/quality/hardening-gate.md#independent-review-first-checkpoint) names what its fix needs. 007 and 008 are proposals for the order, not approved iterations.

These stay as they are. Accepted by the owner: `27d82355`, `460be75e`, `8b592c58` and `e5ea7cc4`. Documented, and fixed where they were worse than `77cf043`: `0d9f74ca`, `b13938b0` and `bda3af2c`.

## Improvements from the retrospective of 005

| Action | Proposed place |
| --- | --- |
| A check that fails when a finished task has no actual effort | 006 |
| Add the three photo test files that Specrew's own test run leaves out: `event-media`, `media-handoff` and `direct-media-size` | 006 |
| Codex runs a named set of tests in each round, or says that it ran none | 006 |
| Bring the comparison with `77cf043` into the repository, with a list of what it does not simulate | 007, before the first recovery change |

## Older open items

- The three priorities of the 15 December pilot in the [005 seed](iteration-005-seed.md#priorities-from-the-15-december-2026-dot-pilot): delivery tracing, LOW wording and retryable contention.
- The weekly mutation run on `main` has failed four times in December.
- `ring-client-api` 15.0.1 is available. The branch has 15.0.0. The owner decides on an update.
