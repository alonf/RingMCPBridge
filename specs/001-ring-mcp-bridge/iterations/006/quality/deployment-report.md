# Deployment Report: Iteration 006

**Status**: **deployed on 1 January 2027, commit `80fdfc2`**, with the owner's approval. The proof with real doorbell presses (V02) is still open. The sections after the result were written before the deployment and are about `a7e9360`, which Codex reviewed. The program in `80fdfc2` is the same, only two comment lines in the infrastructure template and some documents differ.

## Result of the deployment

| Step | Result |
| --- | --- |
| Preview of `a7e9360` | Stopped. A newer Bicep tool rejects the template (DRIFT-006-04) |
| Deployment of `c3aa4ff` | Failed before the core. The network, the database settings, the storage and the alert were deployed. The core stayed on `77cf043` |
| Checks and preview of `80fdfc2` | Passed, without an unexpected change |
| Deployment of `80fdfc2` to Azure | Successful. The new core waited for the old one and took the lease 8 seconds after the old one had stopped. The home was connected again 13 seconds later |
| Proof of the new core | The log has `core_lease_acquired`, then `bridge_health_sample` with `audit_mismatch` 0 |
| Update of the home connector | Successful. The link was open again after about 4 seconds |
| Events after the restart of the home | The home sent 88 known events again, and the core recognised all of them as duplicates |
| First hour | No warning and no error on either side, no mismatch in the audit |
| First real doorbell press | Sent once, accepted by the receiving service 4.8 seconds after the time that the bridge has for the press. Ring's history shows a time about 5 seconds earlier |

## The report before the deployment

**Measured on**: `821c30a`, 31 December 2026. After that only six source files changed, for the corrections from the two code reviews. They decide whether a push goes out. Migrations, queries, the audit and the home did not change, so those results stand. The saved push and the mixed versions ran again on `b0ecbbf`.
**Version in use**: `77cf043`, the release of 2 December 2026. It is also the image to go back to.
**Nothing had been deployed when the following was written.** All results come from test data on one PC. Azure had not been touched.

## In short

- **The released version still works after the upgrade.** The new database works with the released core, also after an upgrade that stopped half-way.
- **The upgrade itself cannot be undone.** Migrations only go forward. Going back changes the program, not the data.
- **The new version is about as fast as the released one**, on fast and on slow storage.
- **The first start can fail once on very slow storage.** In the test it recovered with the second start.
- **Dependencies**, checked on 1 January 2027: no high or critical report. The program itself has two of low severity, in `hono` and `koa`. The released version has both too. The updates are on the list for iteration 007.
- **Cost**: about $23 a month as now, at most about $24.20. These figures are derived from list prices, not from a bill.

## How it was tested

The real core and the real home connector of both versions ran in real time against SQL Server 2022, with a simulated Ring cloud and a simulated webhook receiver.

| Setup | Data | Storage |
| --- | --- | --- |
| Fast | 20,000 events and audit entries, 72 MB | In memory |
| Slow | 50,000 events and audit entries over 30 days, 72 MB | 20 reads and 20 writes per second, 1 CPU, 2 GB |
| Slowest | The same | 5 reads and 5 writes per second |

Microsoft gives 1 to 4 operations per second for each DTU. The database has 5 DTU, so 5 to 20. **The slow setups are not Azure.** The number of events is an assumption, not the owner's real count.

## Migrations

There are 13 migrations, from schema 18 to 31. Each statement may take 15 seconds.

| Storage | Cache | All 13 | Longest (28, an index on `event`) |
| --- | --- | --- | --- |
| Fast | warm | 0.6 to 0.8 s | 0.1 s |
| Slow | warm | 1.6 s | 0.2 s |
| Slow | empty | 9.4 to 9.8 s, 3 runs | 7.6 to 7.9 s |
| Slowest | empty | **the first start failed after about a minute** | over 15 s |

After the failure on the slowest storage, migration 28 was rolled back completely and the database stood at schema 27. The second start finished the rest in 7 seconds, because the data was then in the cache. The slowest press after that took 3.6 seconds. The core ends itself after such a failure, and App Service is expected to start it again. That was not tested on Azure.

App Service allows 230 seconds for a start by default. The template does not change that.

## Speed

The medians of all steps in the table below, in milliseconds, lowest to highest:

| What | Storage | Released core (steps 1, 4, 5) | New core (steps 2, 3, 6, 7) |
| --- | --- | --- | --- |
| A press until its webhook arrives | Fast | 93 to 120 | 101 to 120 |
| A press until its webhook arrives | Slow | 101 to 119 | 104 to 131 |
| A page of 50 events | Fast | 154 to 181 | 143 to 191 |
| A page of 50 events | Slow | 160 to 180 | 151 to 244 |

The highest values of the new core come from step 2, right after the upgrade. On the slowest storage, two runs of each version gave 305 and 310 for the released one and 316 and 317 for the new one. The page took 364 to 369 and 360 to 388. Each run had 20 to 30 presses, so small differences mean nothing.

**One slow press after a cold start, in both versions.** When the cache is empty, SQL Server creates its first statistics for a column, and reads the whole `event` table for that. A press that is being stored waits. In the case looked at closely, the first try ran into the limit of 15 seconds, was rolled back and repeated, and the second try finished. The press was 28 seconds late.

- The released version delayed one press by 28.1 seconds.
- The new version did the same after going back and upgrading again, in two runs with 28.5 seconds each.
- In a direct upgrade its slowest press took 0.6 seconds, because the migration had already read the table.

No press was lost or sent twice. If a second try fails too, the home keeps the event and sends it again. This is not worse than today, so it was not changed. It goes to the list for the next iteration, because a larger table could need more tries.

## Both orders, going back and upgrading again

The same steps ran on the fast and on the slow database, with 20 presses in each step.

| Step | Core | Home | Result |
| --- | --- | --- | --- |
| 1 | released | released | all 20 arrived |
| 2 | **new** | released | all 20 arrived, no audit problem |
| 3 | **new** | **new** | all 20 arrived. With the link cut for 130 seconds, the notices "home offline" and "home back" arrived too. A press during the cut was stored late |
| 4 | released | **new** | all 20 arrived, old entries were deleted as usual |
| 5 | released | released | the same |
| 6 | **new** | released | all 20 arrived. The audit started again, and its old part was `checked` |
| 7 | **new** | **new** | all 20 arrived, no second restart |

No press arrived twice in any step.

- **A saved push** survived going back. It was the summary of the press during the cut, which the receiver had not answered. The released core left it alone, and the new core sent it once after the second upgrade.
- **An upgrade that stopped at schema 27**: the released core worked on it, with 10 of 10 presses. The next upgrade then finished normally.
- **Restart of the audit after going back**: the first step took 0.1 s with a warm and 0.6 to 0.8 s with an empty cache on slow storage, for 200 to 20,000 entries. When SQL Server also had to create its first statistics, it took **4.9 and 5.4 seconds**. The second value is over the limit of 5 seconds from the hazard review (DRIFT-006-02). The slow part is a read before the chain is locked. It delays the start of the new core, and events wait at home until then.
- **Automated tests with mixed versions**: new core with the released home, 22 passed. Released core with the new home, 48 passed and 2 failed. The two failures are intended differences, known since iteration 005: the new home no longer sends a press again when Ring repeats it, and the released core does not show the estimated time of a recovered press as a separate field.

**Handover between two cores.** The released core took 130 presses on slow storage while the new core started next to it. This ran twice, each time with a direct upgrade.

| Run | New core next to the released one | Presses at the released core | Afterwards, new core |
| --- | --- | --- | --- |
| 1 | Migrations took 1.9 s. It served only after the released core had ended and given up the lease | 130 of 130, none twice. The slowest took 27.9 s, before the new core started | 20 of 20, no audit problem |
| 2, cache emptied while both ran | It could not connect within 15 seconds and ended. Nothing was changed | 130 of 130, none twice. The slowest took 37.5 s | The next start upgraded in 1.4 s. 20 of 20, no audit problem |

Migration 28 did not run with an empty cache next to live presses, because of the failure in run 2. So how long it could hold up a press in that case is not known. If a core is killed without a clean stop, the next one waits up to about 46 seconds. The home keeps events during that time.

## Steps

Each step needs the owner's approval of the deployment first.

1. Done: the CI passed on `a7e9360`. The workflow deploys the last commit of a branch, so the branch `release/iteration-006` ends at this commit and must stay there.
2. Run the Deploy workflow with **preview** and read the list of changes. Expected are the new image, two write-once containers for the audit copies with a deletion rule, and the changed alert.
3. Run it with **deploy**. The core changes first. The home stays on the released version.
4. Check the core, see below.
5. Update the home connector to the same commit with `infra/home/update-home-connector.ps1`. The switches for arming, disarming and lights stay off.
6. Check again, with one real press.

**Is the new core really running?** The smoke test alone does not prove it, because the old core answers it too. `get_health` does not help either: both versions report `0.1.0`. The proof is in the core's log: `core_lease_acquired` after the deployment, and then a `bridge_health_sample` that contains `audit_mismatch`. The released core never writes that field.

`/readyz` can already say `ready` while the new core still prepares the audit and accepts no home. A repeated `core_lease_term_preparation_failed` in the log means that this step fails. The limit for the home below covers it.

## When to stop and go back

| Sign | Limit | Action |
| --- | --- | --- |
| The new core does not start | One failed start is acceptable. After 10 minutes or a third failed start | Go back |
| No `core_lease_acquired` | 5 minutes after `bridge_started` | Go back |
| The home is not connected | 5 minutes after the lease | Go back |
| A test press does not arrive, or takes over 10 seconds | Twice in a row | Go back |
| A press arrives twice | Once, except for the rare repeated callback that the owner accepted on 31 December | Go back |
| `audit_mismatch` is 1 after the first upgrade | Once | Do not update the home. Keep the data and find the cause first |

## The way back

Run the Deploy workflow with **deploy** and `image_tag` set to the full SHA of `77cf043`. The workflow first checks that the image is still in the registry. That was not checked for this report, because reading the registry is not authorized. **Check it before step 3.**

- Turn the controls off first, if they were turned on. Then set the home back too, with the same tag.
- The template of the new version stays in use with the old image. The web app's own template did not change since `77cf043`. The new alert stays quiet for a healthy released core. This was tested with a sample in the released format on Microsoft's own query engine.
- The two write-once containers and their contents stay. Their retention rules protect the copies, but they are not locked, so the owner can still remove them.
- **Photos and clips**: the released home does not find them for official-camera events that the new version recorded. After the next upgrade they are found again.
- The released version does not recover lost presses of a camera with official access.

**After a failed migration**: wait for the second start. If that fails too, go back. The released core works on every schema state that was tested, 27 and 31.

**Upgrading again after going back**: the released core must be stopped first. The steps are in [infra/README.md](../../../../../infra/README.md). While it is stopped, Azure answers Ring with 403, and Ring does not send such a callback again. The new home finds the press in Ring's history and reports it late. The released home does not do that for a camera with official access.

## What this report does not prove

- How long the migrations take on the real Azure database, and what App Service does after a failed start.
- Presses that Ring reports directly to the core, for cameras with official access. The timings above use the other way, through the home. Only the automated tests cover the official way, in both version orders. Without a connected home both cores answer 503, and Ring then sends the callback again.
- Whether a Bicep deployment leaves a stopped app stopped.
- How the real Ring service behaves. The time until a press reaches Dot needs a real press after the deployment (V02).
- Alerts by email and SMS. They are part of V02.

## Known limits of the new version

The code reviews found these. The first one is worse than the released version by the letter of the owner's rule, in a rare case. The others are not. The owner moved them all to [iteration 007](../../../iteration-007-seed.md).

- **A saved summary can go out about one minute too early** after a home reconnects (`8a2e1c82`). If the household became shared in that time, the summary goes out although it should have waited. This needs several rare things together. The [evidence](quality-evidence.md#rv-repeated-code-review-1-january-2027) lists them.
- **The notice that the audit started again can come twice**, if the core was offline within 24 hours after it (`14113cbd`). The owner's rule speaks of repeated alerts. The Implementer reads that as alerts about events in the home, not notices about the audit.
- While the archive cannot be reached, damage in the current event audit raises no alert (`d3de856d`).
- A check of the old audit section that never finishes holds back the restart notice and the write-once copy (`41d4d8ee`).
- `/readyz` can be too early, see above (`03b2469e`).
- Damage in the event audit also raises the notice that the copy is late (`de3dbf2a`).
- The daily audit check can report damage that does not exist, if old entries are deleted at the same moment (`ec691c6f`). Because of this, a single `audit_mismatch` is a reason to look for the cause, not a proof of damage.
- While Azure replaces the core, a connected reader can stay on the old one and get no live events there (`af188887`). The released version has this too.
- Offering many saved summaries again delays the live events behind them (`4f9b7c53`).
- Three minor ones: a saved push can go out some seconds after its 24 hours, an expired push leaves a small entry in memory, and the notice of automatic arming has no last household check.

One more limit stays by design: a summary of missed events can arrive twice, with the same event ID. That happens if the core ends after the receiver accepted it and before that is recorded. The released version saves no push, so there an interrupted one is lost instead. The specification allows the repeat (FR-010). Live presses are not affected.

## Questions to the owner

1. **Done**: the owner approved the draft pull request.
2. **Now**: the preview and the check of the released image in the registry. Both only read.
3. **With the deployment**: accept the missed limit of 5 seconds (DRIFT-006-02). The second notice about the audit (`14113cbd`) is settled, the owner moved it to iteration 007.
