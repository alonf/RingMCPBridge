# Quality Evidence: Iteration 005

**Profile Ref**: `quality-profile.custom-composition.v1`
**Preset Refs**: None. Bounded custom composition.
**Findings Ref**: `specs/001-ring-mcp-bridge/iterations/005/quality/mechanical-findings.json`
**Reviewed By**: Reviewer (pending)
**Reviewed At**: 2026-12-27T13:18:49Z

## Gate Matrix

| Gate | Requirement | Evidence Source | Status | Exception |
| --- | --- | --- | --- | --- |
| `dead-field` | mechanical quality bar, unused-state hygiene | `specs/001-ring-mcp-bridge/iterations/005/quality/mechanical-findings.json` | 96 signals explained, independent check pending | `—` |
| `anti-pattern` | mechanical quality bar, deterministic anti-pattern scan | `specs/001-ring-mcp-bridge/iterations/005/quality/mechanical-findings.json` | No findings reported | `—` |
| `test-integrity` | mechanical quality bar, assertion-driven tests | `specs/001-ring-mcp-bridge/iterations/005/quality/mechanical-findings.json` | No findings reported | `—` |
| `stack-tooling-evidence` | stack tooling evidence | `specs/001-ring-mcp-bridge/iterations/005/quality/quality-evidence.md` | SQL Server and SQLite passed locally on 28 December | `—` |
| `quality-lens-review` | quality-lens review | `specs/001-ring-mcp-bridge/iterations/005/quality/quality-evidence.md` | Open, see RV | `—` |

## For the reviewer

The product change since the plan runs from `4e7a93a` to the reviewed commit. The second checkpoint read `55b7607`. The corrections after it are listed under [RW](#rw--findings-of-the-second-review-and-their-fixes).

The third checkpoint read `d43c21e`. The [corrections after it](#third-review-of-28-december) run from there to the reviewed commit.

The fourth checkpoint read `dbcc3a0`. The [corrections after it](#fourth-review-of-28-december) run from there to the reviewed commit.

The fifth checkpoint read `da24808`. The [corrections after it](#fifth-review-of-28-december) run from there to the reviewed commit.

The sixth checkpoint read `2b013eb`. The [corrections after it](#sixth-review-of-29-december) run from there to the reviewed commit.

The seventh checkpoint read `f4f55a1`. The [corrections after it](#the-three-corrections-after-the-seventh-review) run from there to the reviewed commit.

The eighth checkpoint read `9a36352`. The [corrections after it](#the-four-corrections-after-the-eighth-review) run from there to the reviewed commit.

The ninth checkpoint read `9b8cf79`. The [corrections after it](#the-three-corrections-after-the-ninth-review) run from there to the reviewed commit.

The tenth checkpoint read `f662ab3`. The [corrections after it](#the-four-corrections-after-the-tenth-review) run from there to the reviewed commit.

The eleventh checkpoint read `2e890d2`. The [correction after it](#eleventh-review-of-31-december) runs from there to the reviewed commit.

**The twelfth checkpoint: known defects and their corrections only.** On 31 December 2026 the owner asked for one last review with a narrow scope: check the known defects and the corrections, and do not look for new problems. Report something new only if it is completely broken: the bridge does not start or run, loses or corrupts stored data, exposes private data to someone who may not see it, or loses or repeats alerts in ordinary use. Please put anything smaller into the summary, not into a finding. The product change to read is `2e890d2..HEAD`, one file: `bridge/src/connector/managers/ingest/community-reread.ts`. Please answer:

1. Is `b78eca44` resolved, in both forms that [the correction](#eleventh-review-of-31-december) names? Do its tests fail without it?
2. Does that correction lose, repeat or delay an alert that `77cf043` would give?
3. Are the corrections of the earlier rounds still in place?
4. For each earlier finding, please say `resolved` or `still-open`. Those that are left are accepted limits or go to the next iteration, see "Known and deferred" below. `0d9f74ca` and `b13938b0` are fixed as far as they were worse than `77cf043`. What is left of them is documented under the [seventh review](#seventh-review-of-29-december).

**Decided by the owner for this iteration, so not blocking.** What is left of `8b592c58` and `e5ea7cc4` is accepted, see [the limits](#eleventh-review-of-31-december). What is left of `bda3af2c` is the same in `77cf043`.

**Checks that RV requires.** They belong to the whole of RV. The twelfth checkpoint does not need to repeat them.

1. The D01 controls fail on the unfixed revision `34510cd`: `npx vitest run bridge/test/scenarios/paired-doorbell-recovery.test.ts`. There the seven failures carry `it.fails`, so replace it with `it` to see them. First copy today's `bridge/test/support/drive-clock.ts` there, because of [DRIFT-005-04](../drift-log.md).
2. Reproduce V03: `npx vitest run bridge/test/scenarios`.
3. Inspect the I01 boundaries, K17 first.
4. Compare high and critical dependency findings with `package-lock.json`.
5. Name the exact tree reviewed.

**Files, riskiest first**

1. `bridge/src/connector/managers/ingest/` and `bridge/src/connector/engines/recording-match/`: which recording is which press
2. `bridge/src/connector/access/outbox-store/`: identity, batches and progress in one transaction
3. `bridge/src/core/managers/event/`: late events, summaries and kept pushes
4. `bridge/src/core/managers/media/media-handoff.ts`, `bridge/src/core/access/media/` and `bridge/src/host/partner-webhook.ts`: who gets which photo
5. `bridge/src/connector/access/ring-partner/`: discards, history pages and photo sizes
6. `bridge/src/core/clients/connector-link/` and `bridge/src/connector/clients/core-link/`: older versions
7. `bridge/src/core/clients/web/` and migrations 0027 to 0030

**Known and deferred.** Six defects in released code go to the next iteration: `cfa2c62b`, `a81967df`, `ca9a6025`, `b3011cfd`, `af31cfe4` and `77544bc8`. The [hardening gate](hardening-gate.md#existing-defects-outside-this-iteration) describes them. The owner also moved `fe5e7be2`, `6e29a6ab`, `73c5df88` and `809c0789` of the [fourth review](#fourth-review-of-28-december) there, and accepted the limits `27d82355` and `460be75e`. `de275657` of the [fifth review](#fifth-review-of-28-december) and `9eb04040` of the [sixth](#sixth-review-of-29-december) go to the next iteration as well. So do `60284823`, `bbe80d39`, `a4b778bf`, `564273a4`, `37ff66b6`, `b77d7459` and `35d4cb71` of the [seventh](#seventh-review-of-29-december), `9fab76a6` and the fix for `0baf86ad` of the [eighth](#eighth-review-of-29-december), `984ce8b1` and `bd546640` of the [ninth](#ninth-review-of-29-december), `5248c61c` and `ddae6faf` of the [tenth](#tenth-review-of-30-december), and `0659312b`, `acff91f5`, `70296b43`, `10b442a3` and `4408593e` of the [eleventh](#eleventh-review-of-31-december). V02 has unknown field results, listed below.

## Full local matrix

This is the run on `55b7607`, the commit of the second review. The run on the corrected code is under [RW](#rw--findings-of-the-second-review-and-their-fixes).

Run on 28 December 2026 with SQLite, SQL Server 2022 Developer CU14, Azurite 3.37.0, OpenSSL and the published schemas of `77cf043`. All 155 test files passed: 2276 tests passed, 17 were skipped and the two known defects of H01 failed as expected. Coverage is 95.47% of lines and 88.52% of branches. The 156 browser checks of the owner pages passed. CI has not run on this branch, because it starts only for a pull request or on `main`.

**Dependencies.** `npm audit` on 28 December 2026 reports nothing high or critical. Production has 2 low findings (`hono`, `koa`). The development tools have 15 moderate ones.

**Mechanical scan.** Repeated after the corrections, with the same result. It reports 96 fields as unused, all under one rule. The [iteration 004 triage](../../004/quality/field-triage.md) explains 95 of them. The new one is `variant` in `media-request.ts`. The home reads it in `event-media.ts` and `still-size.ts` to choose the photo's size.

## D01 — Failing results before the fix

Run on 28 December 2026 against the product code of `68e450f`, which contains no recovery change yet. The scenario is [`paired-doorbell-recovery.test.ts`](../../../../../bridge/test/scenarios/paired-doorbell-recovery.test.ts). It runs the real core and home assemblies and the real partner webhook on one fake clock with SQLite files. Only Ring is simulated. Two readers keep their own cursors and read page by page.

Result: 13 tests, of which 6 pass and 7 fail as expected. Each expected failure is marked `it.fails`, so the suite turns red as soon as the bridge behaves correctly and the mark is still there.

| Case | Expected by SC-002 | Seen by both readers today |
| --- | --- | --- |
| Paired doorbell, core stopped, press at 09:03:44 UTC, no callback, six LOW events | the press once, HIGH and late, and a HIGH summary of 7 | no press, and a LOW summary of 6 |
| The same with the home link dropped | the same | no press, and a LOW summary of 6 |
| Paired doorbell, press alone, core stopped | the press once and a HIGH summary of 1 | no press and no summary |
| The same with the home link dropped | the same | no press and no summary |
| Callback retried 12 minutes after the press | one late press and one summary | one live press and no summary |
| Unpaired doorbell, listed in history only after the first scan | the press once and a summary of 1 | no press, also after a second scan |
| Unpaired doorbell, history entry with only `event_id` | the press once and a summary of 1 | no press |

Controls that pass today:

- An unpaired doorbell reaches both readers once, from the push kept at home and from history when the push was lost.
- When history and the callback are stored separately, both readers get two presses with different IDs, and the check refuses them with `one press`.
- Separate tests confirm that the paired press is in Ring's history and that the six LOW events and their summary arrive.

To reproduce: `npx vitest run bridge/test/scenarios/paired-doorbell-recovery.test.ts`. To see each failure message, replace `it.fails(` with `it(`.

## V03 — Recovery on the integrated bridge

Run on 28 December 2026 with simulated Ring interfaces, one fake clock and SQLite files. The hybrid scenarios use the real core, home and partner webhook. Two readers keep their own cursors. `recovery-completeness` requires them to agree event by event. The first two rows below come from `paired-doorbell-recovery`, which checks each reader on its own: one press, its priority, the number of late events, and the summary's count and sequence range. It does not compare the readers' event IDs or the summary's times (`ddae6faf`, next iteration). This is a local result. It does not accept the failed field test of 16 December.

Files: [`paired-doorbell-recovery`](../../../../../bridge/test/scenarios/paired-doorbell-recovery.test.ts) (D01, 10 tests), [`recovery-completeness`](../../../../../bridge/test/scenarios/recovery-completeness.test.ts) (28), [`paired-callbacks`](../../../../../bridge/test/scenarios/paired-callbacks.test.ts) (6) and [`all-in-one-recovery`](../../../../../bridge/test/scenarios/all-in-one-recovery.test.ts) (1). All 45 pass on 30 December.

| Case | Presses found by each reader | Summaries |
| --- | --- | --- |
| Core stopped or link dropped, press with six LOW events, no callback | 1, HIGH and late | 1 HIGH, count 7 |
| The same press alone | 1 | 1 HIGH, count 1 |
| Callback kept at home during the outage | 1, exact time | 1, count 1 |
| No callback, then the callback after recovery | 1, estimated time and interval, unchanged by the callback | 1, count 1 |
| Recording listed 12 minutes after the reconnect | 1 | 1, count 1 |
| Two presses in one recording, both callbacks retried later | 2 | 2, count 1 each |
| Two overlapping recordings and a callback that fits both | 1 and `health.history_incomplete`, then 2 after the other callback | each late event counted once |
| Three presses on reordered pages behind an empty page | 3 | 1 HIGH, count 3 |
| Account grant revoked during the outage | 0 and `health.history_incomplete` | none |
| Link cut, home restarted or core restarted, just after the core stored the press or the summary (six cases) | 1 | 1, count 1 |
| Upgrade from an outbox of the last release, two presses already sent | 0 new | none |
| All-in-one, unpaired doorbell, process stopped during the press | 1 in the event log | 1 HIGH, count 1 |

In `recovery-completeness` each summary is also compared with the late events between its bounds: count, first and last sequence, oldest and newest time, and highest priority.

**Known defect, not fixed here.** All-in-one mode sends no live push to local clients. It is finding `af31cfe4` in the [hardening gate](hardening-gate.md#existing-defects-outside-this-iteration).

### The failing test for each hazard

| Hazard | Test |
| --- | --- |
| K1 | `recovery-completeness`: "adds nothing for the presses of the last day, whose callbacks that release already sent". `recovery.test.ts`: "sends a kept callback whose event was lost, under its own id, and no second press for its recording" |
| K2 | `paired-callbacks`: "that comes just after a history scan is one live press, with no late copy". `recovery.test.ts`: "waits for a recording from before the session that may still get its callback" |
| K3 | `recovery-completeness`: "is its recording: an estimated time, which a later callback does not change" |
| K4 | `recovery.test.ts`: "gives up after 15 minutes of failures, with one report for the household, and later recovers". `recovery-batches.test.ts`: "closes its own batch and the events without one, never an open batch" |
| K5 | `recovery-completeness`: "is a recording that Ring lists 12 minutes after the reconnect". `recovery.test.ts`: "repeats every 3 minutes until 15 minutes after a session opened, then hourly" |
| K6 | `recording-journal.test.ts`: the group "a failure half way". `paired-callbacks`: the clip of a recovered press |
| K7 | `callback-discards.test.ts`: "counts a callback without an account link, and one from another household" and "keeps nothing when the account is unlinked during the household check" |
| K8 | `callback-discards.test.ts`: "asks Ring to try again while the owner has not confirmed the link" and "keeps a press under its account link, and one a little ahead of the clock" |
| K9 | `paired-callbacks`: the callback retried 9 minutes later. `recovery-batches.test.ts`: "is late although it just arrived, and a batch ID alone is not" |
| K10 | `recording-history.test.ts`: "finds a press on page two, after an empty page and beside a bad row, and does not call the read complete". `recovery-completeness`: "finds three presses on reordered pages, behind an empty one, in one summary" |
| K11 | `recovery.test.ts`: "takes a person from the subtype only, and counts what a rule drops". `event-path.test.ts` (core): "gives a recovered motion without a subtype the owner's … for people, and no more than that" |
| K12 | `recovery-batches.test.ts`: the group "a recovery summary's push". `delivery.test.ts`: the group "Delivery: a kept push" |
| K13 | `recovery.test.ts`: "waits for a session and for its inventory". `recovery-batches.test.ts`: "counts a waiting event of a household that the inventory names later" |
| K14 | `outbox-events.test.ts`: "holds a marker until its batch is acknowledged, and never holds a later event for it" and "keeps ten places for live events while a hundred recovered ones wait" |
| K15 | `call-limits.test.ts`: the group "two gates on one queue". `paired-callbacks`: the callback beside a slow history read, and the 503 before Ring's 5 seconds end |
| K16 | `paired-doorbell-recovery`: the unpaired doorbell control. `all-in-one-recovery`: "has a press from while it was stopped in its event log once, late, with one summary" |
| K18 | `recording-journal.test.ts`: "keeps both presses when a recording's start moves back over an earlier press" |

K17 belongs to P02 and I01. Its tests are listed [below](#i01--photos-in-the-cameras-own-proportions).

**Can these tests fail?** On the unfixed revision `34510cd` all seven D01 controls fail. On the fixed code, four rules were disabled one at a time in a copy: sending kept callbacks again, the scans after a reconnect, the 3-minute hold and the report of an unclear match. Each time, the scenario for that rule failed.

**Full suite with these tests:** 2030 passed, 209 skipped. Coverage is 94.87% of lines and 88.14% of branches. The gate is 90% and 85%.

## I01 — Photos in the camera's own proportions

Run on 28 December 2026 with a simulated Ring that draws a circle and one-pixel lines at the requested size. The receiver decodes each photo it downloads. The scenario is [`still-images.test.ts`](../../../../../bridge/test/scenarios/still-images.test.ts), with 14 tests. It uses the real core, home and link.

| Camera | Agent receives | Approved external service receives |
| --- | --- | --- |
| 1:1 | 1080 by 1080 | 1080 by 1080 |
| 16:9 | 1280 by 720 | 1920 by 1080 |
| 4:3 | 1280 by 960 | 1440 by 1080 |
| No ratio stated | 1280 by 720 | 1280 by 720 |

The circle is round in every photo. At 16:9 the service's photo keeps more than twice the contrast of the fine lines that the agent's photo keeps. The agent gets the same bytes inline and by link. The service gets a link only.

| Boundary | Test |
| --- | --- |
| Ring answers 400 | `still-images`: "is asked once more, smaller and in the same shape, after Ring refuses the size". 1080 by 1080 becomes 720 by 720. |
| Ring ignores the requested size (K17) | `still-images`: "never reaches an agent, fresh or from the cache" and "reaches the service by link only, and an agent cannot open that link" |
| The owner removes the mark (K17) | `still-images`: "stops reaching the service when the owner removes its mark, although its grant is valid" |
| Unapproved service, another camera, withdrawn approval | `still-images`: "ends the service's access to a camera with its approval, and an older grant stays invalid after a new one" |
| Home without the new capability | `still-images`: "gives the service the agents' photo while the home is older, and the larger one after its upgrade" |
| Only the owner sets the mark | `admin-page.test.ts` and `settings-store.test.ts`: the tests marked K17 |
| Ratio of the selected lens, lower resolution hint | `still-size.test.ts` |
| Byte limit | `event-media.test.ts` (core): "bounds a read from an oversized item created before the byte limit". `direct-media-size.test.ts` |

**Can these tests fail?** Six protections were disabled one at a time in a copy: the size check when a photo is shared, the same check at download, the rule that a service gets no inline photo, the separate cache key, the camera's proportions and the retry after 400. Each time at least one test in `still-images` failed.

**Checks:** the full suite passed with 2081 tests, 210 skipped and the two known defects of H01 failing as expected. Coverage is 94.93% of lines and 88.28% of branches. Types, lint, format, dependency rules, published schemas and the secret scan passed.

**Not shown.** Ring's documentation does not say what Ring does when the requested shape differs from the camera's. Whether real photos arrive undistorted, and with more detail at the larger size, needs a live request that the owner authorizes separately.

## H01 — Operational resilience under injected faults

Run on 28 December 2026 with simulated homes, a fake or real clock and SQLite. These are the local results for `operational-resilience-concerns` in the [hardening gate](hardening-gate.md#concern-review). No Azure alert, device or service was used.

| Fault | Result | Test |
| --- | --- | --- |
| Lease lost just before a confirmed command is sent | Pass. Nothing is sent and the outcome is `not_done`. | `interactive-arm.test.ts`: "records a confirmed Arm as not done when lease loss occurs immediately before dispatch" |
| Lease lost before a request or a confirmation | Pass. Both are refused, no command is recorded or sent, and reads still answer. | `interactive-arm.test.ts`: "sends no control once the lease is lost, and still answers reads (H01)" |
| Home restarted during a light timer | Pass. The light goes off once, at its original time. | `execute-light.test.ts`: "restores only the owned camera at its original deadline after reopening the connector database" and "keeps an ambiguous timed switch-off across restart without sending it again" |
| Changed audit entry | Pass. The next daily check raises `audit_chain_mismatch`. It stays until the entry is right again. | `alert-query.test.ts`: "is raised for a changed entry, stays while it is there, and ends once it is restored" |
| Audit copy behind | Pass. No alert at exactly one hour, `audit_copy_lag` one millisecond later, and none after the copy catches up. | `alert-query.test.ts`: "is raised once a copy is more than an hour behind, not before, and ends when it catches up" |
| Two health problems at once | **Fail, known defect `a81967df`.** The alert names only the first one. | `alert-query.test.ts`: "names a second problem while the first one is active", marked `it.fails` |
| Automatic light switch-off | **Fail, known defect `ca9a6025`.** It is in the household's log but not in the 90-day control audit. | `event-path.test.ts` (core): "is in the 90-day control audit", marked `it.fails` |

Both defects go to the next iteration, as the hardening gate records. The suite turns red when one is fixed and its mark is still there.

`alert-query.test.ts` reads the reasons and limits from the deployed `bridge-health.kql` and applies them to samples from the real audit monitor. Azure itself did not run the query.

### Previous connector with the new core

Each older version's own home code ran against the new core in a temporary copy, using the existing link, event, media and hybrid tests.

| Home | Core | Reads, delivery, media, link | Controls |
| --- | --- | --- | --- |
| `77cf043`, the release of 2 December | new | 21 pass, 3 skipped | All 13 control tests stop because this home offers no controls. The control tools are not listed and a call gets "Tool prepare_action not found". |
| `4e7a93a`, the start of this iteration | new | pass, with photos of 1280 by 720 only | pass |
| new | `4e7a93a` | pass, with the two differences below | pass |
| new, controls off | `77cf043` | pass after a fix, with the two differences below | not offered |

The larger photo and the camera's proportions need a new home. A `4e7a93a` home always asks Ring for 1280 by 720, so the seven tests in `still-images` that expect other sizes fail with it. It never gets a request for the larger photo, and the service receives the agents' photo.

**Defect found and fixed.** The first run of the last pairing failed: a home with official camera access could not connect to the deployed core. [DRIFT-005-07](../drift-log.md) describes the cause. A home with controls turned on still cannot use that core, which is a limit of iteration 004. Turn the controls off before going back to it.

A new home with an older core differs in two intended ways. It no longer sends a press again when Ring repeats it. An older core also does not show the estimated time of a recovered press as a separate field. The [link contract](../../../contracts/connector-link.md) states the second one.

The version runs are not part of the suite. The suite keeps two checks for an older home: "withdraws controls and rejects an outstanding confirmation when the replacement home omits control capabilities" and "gives the service the agents' photo while the home is older, and the larger one after its upgrade".

**Can these tests fail?** Four protections were removed one at a time in a copy: the lease check before a control, the monitor's mismatch flag, the mismatch reason in the query and the one-hour limit. Each time the matching test failed.

## V02 — Field evidence reconciled from retained records

Read on 28 December 2026 from the owner's private pilot journal, its webhook log export and the [004 observations](../../004/quality/quality-evidence.md). Identifiers and exact event times stay in the private journal. Nothing was sent, stopped or queried live. The [original conditions](../../../iteration-004-seed.md) apply.

| Condition | Retained evidence | Result |
| --- | --- | --- |
| At least ten real events matched by ID to an independent client receipt | None. Three receipts belong to the 16 December outage test, and one press followed it deliberately, so all four are excluded. On 28 December the owner supplied the raw rows of Dot's monitor for 15 and 16 December: 10 HIGH and 10 MEDIUM. All 20 match one accepted delivery in the Azure log by occurrence time, to the millisecond. | **20 matched by exact time, not by ID**. See [below](#dots-receipts-of-15-and-16-december) |
| HIGH within 10 seconds, goal p95 of 5 seconds | HTTP acceptance only: 3 presses in November, at 1,250, 1,096 and 913 ms. Three samples cannot give a p95, and acceptance is not receipt. Dot's 10 HIGH rows took 0.26 to 0.64 seconds, counted from receipt at home. | **Unknown** from the sensor's own trigger. Pass from home to Dot in this sample |
| MEDIUM within 30 seconds | HTTP acceptance only: 49 person detections in November, p95 1,978 ms and maximum 2,232 ms. Dot's 10 MEDIUM rows took 1.8 to 11.5 seconds from Ring's event time to receipt. | **Pass in this sample**, 10 of 10 |
| Bridge processing p95 within 0.5 seconds, checked on every change | `event-path.test.ts` measures 5.5 ms over 24 simulated presses and fails above 500 ms. | **Pass locally** |
| The same in the field | Not isolated. From receipt at home to the client's HTTP 200, three events took about 3,086, 1,068 and 510 ms (derived). All include the internet hops and the client's own answer. From receipt at home to receipt at Dot, the 20 rows took 0.26 to 0.67 seconds, across two clocks. | **Unknown**, because no record isolates it |
| Seven days without a Ring sign-in | 7 to 14 December, confirmed by the owner, with 10,077 health samples and no lost session. | **Pass** (SC-003) |
| Clocks compared at the end of the soak | No simultaneous reading was kept. On 13 December the home host was between 269 ms behind and 424 ms ahead of the core's HTTP date. | **Unknown**, and it can no longer be measured for that date |
| Alert SMS within 15 minutes | 12 minutes 24 seconds after the stop on 19 November. | **Pass** for SMS (SC-010) |
| Alert email within 15 minutes | The mailbox holds the address verification only. | **Unknown**, no receipt found |

**Missing or slow.** Among the 833 accepted webhook calls from 30 November to 7 December, 44 with masked IDs took more than 10 seconds, up to 17,622 ms. Their priority was not logged, so they may or may not break the HIGH limit. One took 120,883 ms, which fits the bridge's own two-minute wait before it reports the home offline. These calls are slow, not missing. No retained record shows which eligible events never reached a client.

### Dot's receipts of 15 and 16 December

The owner supplied the rows on 28 December 2026 and allowed a read-only look at the bridge's Azure log. The raw rows and the log extract stay in the owner's private records. Nothing in Azure was changed.

| Measure | HIGH, 10 rows | MEDIUM, 10 rows |
| --- | --- | --- |
| Event time to Dot | not measured, see below | median 2.4 s, maximum 11.5 s |
| Home receipt to Dot | median 0.38 s, maximum 0.64 s | median 0.38 s, maximum 0.67 s |
| Azure log | 10 accepted at the first attempt | 10 accepted at the first attempt |

- **How they match.** The log hides event IDs. Its time minus its delay gives the occurrence time. Each row has exactly one delivery with the same millisecond, among 223 with no repeated time. The IDs could be compared only in the stored event history. Reading that needs a new firewall rule and group membership, and the owner allowed no changes.
- **What HIGH leaves out.** All 10 are motion sensors of the alarm. The home stamps such an event when the hub's message arrives, so the time from the sensor to the home is missing. None is a doorbell press.
- **The slowest MEDIUM.** 11.0 of its 11.5 seconds passed before the home received it.
- **Clocks.** Dot's receipt is 0.24 to 0.43 seconds before the logged acceptance in every row, which is the expected order. The clocks were not compared.
- **Not completeness.** The rows are a sample that the monitor kept. They show how fast these 20 arrived. They do not show that every event arrived, and 10 rows cannot support a p95.
- **Released version only.** The bridge then ran `77cf043`. The rows say nothing about the changes of this iteration.

### Observations that need the owner

Each is a new observation and cannot fill a gap in the old records.

1. **HIGH from its real trigger.** A few doorbell presses or sensor trips with an independent start time, such as a stopwatch.
2. **Completeness.** A list of every event that Dot received in a period, to compare with every event that the bridge stored.
3. **Alert email.** A test notification from the Azure action group shows whether email arrives at all. Only a real alert, which needs a planned stop of more than 10 minutes, shows the time.
4. **Clocks.** A simultaneous reading of the home host and the core, read-only.

SC-001 stays unaccepted until the first is done, and the email part of FR-043 until the third.

## RW — Findings of the second review and their fixes

Codex reviewed `55b7607` in run `run-20261228-150622634-96113ea7` and reported 14 new findings: 2 blocking, 10 major and 2 minor. Its seven verification commands passed. The Implementer disputes none. Each finding was first reproduced by a failing test, committed before its fix.

| Finding | Severity | Correction | Tests that failed first |
| --- | --- | --- | --- |
| `477bd33c` ambiguous callback never considered again | blocking | A recording stands for one press. An ambiguous callback still belongs to none, but it counts, and a callback without a free recording is sent as a further press. | `recording-journal.test.ts`: "count a waiting callback again after a restart". `recovery-completeness`: "keeps three presses in two overlapping recordings, when Ring retries their callbacks in the order …", for all six orders |
| `27d82355` one old page hides newer pages | blocking | Reading stops early only after two pages have shown their order. | `recording-history.test.ts`: "finds a newer press on the pages after an old one". `recovery-completeness`: "finds a press behind a page that is older than the last read" |
| `3d44b0c6` same event ID under two account links | major | The event ID includes the account link. Links that an earlier release made keep their IDs. | `links.test.ts`: "gives Ring's id a new event under a new account link, and keeps the ids of a link that an earlier release made" |
| `7bfb1517` one failed kind discards the other | major | Presses and motion are read and kept separately. The batch still waits for both. | `recovery.test.ts`: "keeps the … it read when the … history fails, and does not end the batch" |
| `93555b7a` kept callbacks sent before the household check | major | The household is checked before anything is sent or stored. | `recovery.test.ts`: "sends a kept callback whose event was lost, under its own id, and no second press for its recording" |
| `b66f2d02` shared household gets a summary for its sensors | major | An event that waited for the inventory counts only if its household's ownership lets that kind be pushed. | `recovery-batches.test.ts`: "gives no summary when a shared household only stores its kind (FR-036)" |
| `5fa9ab9a` kept push takes the current ownership | major | The push is stored with the ownership it was made under (migration 0030). | `recovery-batches.test.ts`: "keeps the ownership it was made under when the household becomes shared" |
| `b11ccc47` media after the recording's end | major | Requests end with the recording, and a later photo or clip is refused. | `ring-pilot.test.ts`: "asks for nothing after the end of a short recording, and refuses what Ring took later" |
| `7ad5bc2d` lens lost in history | major | The lens is kept with the recording. | `recovery.test.ts`: "sends a press that only history shows as estimated, with its private reference, and ends the batch" |
| `40905491` service photo size not checked on delivery | major | The core reads the size from the file, when it issues a link and when it serves one: 1920 by 1080 for a service, 1280 for an agent. | `still-images`: "never reaches the service beyond 1920 by 1080, fresh or from the cache" and "is not served through a link that the service already has" |
| `13f00872` gap of more than 24 hours not reported | major | One report for each household, written together with the progress that leaves the gap behind. | `recovery.test.ts` and `ingest.test.ts`: "reports a camera's gap of more than 24 hours once, before its progress moves" |
| `8646d6bd` recording that ends before it starts | major | It is skipped and the read is not called complete. | `recording-history.test.ts`: "does not take a recording that ends before it starts, keeps the others, and does not call the read complete" |
| `0a8a909f` report ID too long | minor | The ID no longer contains the household ID. | `recovery.test.ts`: "names the household only in the report's location, so a long ID fits the log" |
| `a5bb1cc0` "(time estimated)" cut off | minor | A long summary is shortened before that ending. | `events-read.test.ts`: "still says that a time is estimated when a long summary is cut to …" |

**Both blocking findings lost real presses.** The two scenarios above fail on `55b7607` and pass now.

**Paging.** Ring's [documentation](https://developer.amazon.com/docs/ring/api-documentation.html) says: "Results are ordered by start timestamp descending (newest first)." The reader does not rely on it to stop, so it now reads every page, up to 20 for each read.

**Going back.** A home that returns to `77cf043` finds no photo or clip for events whose IDs were made after this change.

**Older versions.** The host, link and recovery tests ran again between this code and `77cf043`. The released home with the new core passed all 21 tests. The new home with the released core passed 32 and showed only the two intended differences listed under H01. `still-images` with the released home fails the same seven tests as before, all because that home always asks for 1280 by 720. The three new size checks pass there.

**Full local matrix at `7e20a12`, 28 December 2026.** All 155 test files passed: 2316 tests passed, 17 were skipped and the two known defects of H01 failed as expected. Coverage is 95.59% of lines and 88.70% of branches. The 156 browser checks, types, lint, format, module boundaries, schemas and the secret scan passed.

For this run SQL Server kept its data files in memory. An earlier full run, before the last two scenarios were added, passed on Docker's disk except for one check whose folder of released schemas was missing. The next two full runs on that disk failed with 18 and 41 timeouts, all on SQL Server and most of them in tests that these fixes do not touch. Docker's disk then needed about 16 ms for each forced write. The tests create a database each and have 5 seconds. Two of the affected files took 80 to 105 seconds with the reviewed code and 107 to 112 seconds with the corrected code, and one of the corrected runs had 2 timeouts. In memory both took 52 seconds. No test or limit was changed for this.

**Full matrix again at `6de125a`.** 2321 tests passed, 17 were skipped and the two known defects failed as expected, with the same coverage. It ran in three parallel parts whose coverage was merged.

### What the SQL Server runs cover

| Question | Evidence | Not covered |
| --- | --- | --- |
| Does the SQL behave correctly? | The full matrix on SQL Server 2022 with data in memory. The engine, the statements, the locks and the transactions are the same as on disk. | Azure SQL runs its own engine build. |
| Does it also work on a normal disk? | At `55fdddb` the whole matrix ran on Docker's disk. Every SQL Server test passed. The only failure was a missing folder of schemas. The product changed after that. At `6de125a` and again at `32a6e93` the event log, settings, query and migration tests passed on disk, the last time 142 tests. At `f94a9bd` all core storage, query and migration tests passed on disk, 189 of them on SQL Server. | |
| Does data survive a crash of the database? | Not tested here. | In-memory data cannot show it. It relies on SQL Server and Azure. |
| Is it fast enough in production? | No. The local p95 of 5.5 ms does not use Azure SQL. | The database has the Basic size with 5 DTU. Neither its speed under a recovery burst nor its limits were tested. |
| Does the upgrade work on the live data? | On test data, yes. One upgrade starts from the deployed schema 18 with a row in every table and keeps each row as it was. Another starts from schema 5. | The live database has 18 migrations and gets 12 more. They have not run on a copy of it, so its size and the time they need are unknown. |

The last two rows need a check at deployment, which the owner has not authorized.

### Going back to the released version

Working with the released version is not the same as being able to undo the upgrade. Migrations only go forward, and there is no way back to the old schema.

| After going back to `77cf043` | Result |
| --- | --- |
| Core | It runs on the new schema. Its 608 core, store and host tests passed on it with SQLite. It ignores the new tables and columns. |
| Home outbox | Opened by the new, the released and again the new version. Waiting events were kept and offered for sending. Repeated at `14d01cb`: the record of known recordings also survived, so a new read stored no second event. Repeated at `78bd70f`: a press that was held before the change is still sent after the new upgrade. The released version ignores it meanwhile. Repeated at `a5de08d`: how far back a camera may be read and Ring's IDs were kept. Because the released version had read meanwhile, the new one starts from that place. |
| Photos and clips | The released home does not find them for official-camera events that the new version recorded. After a new upgrade it finds them again. |
| Repeated callbacks | The released home makes its event IDs by the old rule. If Ring repeats a callback across the change, for up to about 73 minutes, the same press can be stored twice. After a new upgrade that account link keeps the old rule. |
| Recovery | Presses on a paired camera whose callback was lost are missed again, as before. |
| **Upgrading again** | **Do not do this with this build.** The new core keeps a chain over its event audit. The released core adds events without continuing it. After a second upgrade the check of the chain fails at once. About a month later, when those entries are due for deletion, the 30-day deletion stops, and with it the maintenance that follows it. Two temporary tests showed both. It is `0baf86ad`, and its fix goes to the next iteration. Going back once and staying there is not affected. |

**Since the run at `7e20a12` only tests changed.** The overlap scenario now covers all six callback orders, and all six pass. One new photo check failed in about half of its runs, because it replaced the stored photo of another camera with the same picture. It now replaces every copy and passed 12 runs in a row. It still fails when the size limit is removed.

The [third review](#third-review-of-28-december) checked these fixes and found three of them incomplete. Their rows above describe the first correction.

## Third review of 28 December

Codex reviewed `d43c21e` in run `run-20261228-191004507-c5cb5218`. Its seven commands passed. The verdict was `findings`: 10 new ones, three earlier corrections incomplete, and the five deferred defects still open. The Implementer disputes none of the 13. Each now has a correction and a test that failed before it, except `52ea1db4`, which asked for the test itself. The [fourth review](#fourth-review-of-28-december) confirmed 9 of the 11 it had to check and called `27d82355` and `460be75e` still open.

| Finding | Severity | Defect | Correction | Tests that failed first | In `77cf043` too |
| --- | --- | --- | --- | --- | --- |
| `1160b79c` | blocking | Two presses became three when Ring listed the second of two overlapping recordings only in a later read | The home decides from all callbacks and recordings around a time, whatever their order. If it cannot tell which of two recordings misses its press, it publishes neither and reports it. | `recording-journal-orders.test.ts` and `recording-journal-orders-more.test.ts` | no |
| `b88f4dea` | major | The first read after the upgrade could repeat a press that is about 24 hours old | Kept callbacks are compared from the start of the earliest recording read. | `recovery.test.ts`: "does not send a press again when only its recording's end is within the 24 hours" | no |
| `9f822330` | major | A restart before the batch ended lost the notice about unclear recordings | The notice is written in the transaction that records them as unclear. | `recording-journal.test.ts` and the order tests, which restart at each step | no |
| `8e26348b` | major | A batch could close before the core had saved the new household, so its summary came late | When the core learns of the household after the marker, it closes the events that the marker would have closed, with or without a batch ID, and sends the summary at once. | `recovery-batches.test.ts`: "gives a household its own summary at once when the inventory comes after the marker" and "does the same for the events without a batch and those that lost their marker" | the marker rule, yes |
| `d28f2c0a` | major | `get_motion` gave the start of a recovered recording as the exact time of the motion | The entry says that its time is estimated and gives the recording. The window finds a recording that overlaps it. The summary says "may have been detected" when nothing is certain. | `event-log-and-audit.test.ts`: "finds a motion whose recording overlaps the window, and says that its time is estimated". `events-read.test.ts`: "says that motion … detected when only its recording is known" | no |
| `b2001ac8` | major | A camera that lists another component before its lens got a photo in the wrong proportions | The first component that is a lens counts. | `still-images`, camera `layered` | no |
| `6b469a84` | major | One unpaired camera that failed discarded what the others returned | Each camera is read on its own and keeps the pages already read. The read fails only when no camera gave anything. | `ring-api-adapter.test.ts`: "keeps what the other cameras gave when one fails, and names that one" and "keeps the pages it read before a camera failed". `ingest.test.ts` checks that the failed camera is read again: "tries again when one camera could not be read, …" | yes |
| `460be75e` | major | An empty page with a next page counted as the end, for unpaired cameras | The read goes on through empty pages. Three in a row, or a page that names itself, are the end. | `ring-api-adapter.test.ts`: "finds a press behind an empty page" | yes |
| `a740074d` | minor | A service that shared a small photo with itself also got it inline | A service always gets only the link. | `still-images`: "reaches a service that shares with itself by link only, however small it is" | no |
| `52ea1db4` | minor | The upgrade test started from schema 5 instead of the deployed 18 | A second test starts from schema 18 with a row in every table. It found no defect. | `migrations-contract.ts`: "upgrade the last release's schema, and keep a row in every table as it was" | yes |
| `27d82355` | incomplete | Reading still stopped at the second page if that one was old | Reading never stops early. It ends with the last page or after 20 pages. | `recording-history.test.ts`: "finds a press on a third page, after two pages that ran from new to old" | no |
| `3d44b0c6` | incomplete | The event ID named the time of the account link but not the account | The ID includes both. IDs of links that an earlier release made stay as they are. | `links.test.ts`: "gives two accounts with the same link time and Ring id different events" | no |
| `b11ccc47` | incomplete | A recording with equal start and end gave a request one millisecond too long | Such a recording is one moment for a photo and has no clip. | `ring-pilot.test.ts` | no |

**An unclear recording is now reported more often.** Suppose a callback fits recording A, and Ring lists A and B only later, one after the other. Before, B was published. Now the home reports that an event may be missing, as it does when Ring lists both at once. Publishing B would store some presses twice.

**An assumption about Ring.** Ring does not say how the history of an unpaired camera ends. The limit of three empty pages is the Implementer's choice. A press behind three empty pages in a row would be missed without a report.

**A last check before the review found two more gaps**, both fixed in `14d01cb`. The first correction of `8e26348b` missed events without a batch ID. The search in `get_motion` had no lower limit that an index could use.

**Full matrix at `14d01cb`, 28 December 2026.** All 157 test files passed: 2356 tests passed, 17 were skipped and the two known defects of H01 failed as expected. No test timed out. Coverage is 95.63% of lines and 88.81% of branches. SQL Server kept its data in memory, and the run was split into three parallel parts whose coverage was merged. The 156 browser checks passed before these last two fixes, which do not touch the pages. Types, lint, format, module boundaries, schemas and the secret scan pass.

**With the released version.** The released home with the new core passed all 21 tests. The new home with the released core passed 37 and showed only the two intended differences listed under H01. A first run beside many other tests also had one timeout, and that test passed alone four times. `still-images` with the released home fails the same seven tests as before, and also for the new camera `layered`, because that home always asks for 1280 by 720.

## Fourth review of 28 December

Codex reviewed `dbcc3a0` in run `run-20261228-212818921-f4a1e1a2`. Its seven commands passed. It ran no tests itself, and it notes that the records it saw do not confirm the SQL Server runs. The verdict is `findings`: 11 new ones, two earlier ones still open, and the five deferred defects. The Implementer disputes none of the 11 new findings. On 28 December 2026 the owner chose seven to fix now, moved four to the next iteration and accepted the last two as limits.

"Reproduced" means that a temporary test showed it before the fix. "Read" means that the Implementer found it in the code first.

| Finding | Severity | Defect | Checked | In `77cf043` too |
| --- | --- | --- | --- | --- |
| `c1e4b50b` | blocking | A press known only from Ring's list is held for up to 3 minutes, but not written down. If Ring leaves it out of the next reads, it is lost without a report. | Reproduced | Recovery is new |
| `632de64b` | blocking | If the first read of an account link fails, a press that is almost 24 hours old can pass the limit before the next try. It is lost without a report. | Reproduced | Recovery is new |
| `ad0cb43f` | major | If one read lists the same recording twice, first with a longer and then with a shorter interval, a press can be sent twice. In the other order it is sent once. | Reproduced | no |
| `34957115` | major | While one household's unpaired camera keeps failing, a second household is not told about its own missing history. | Reproduced | The notice is new |
| `b5de4b7a` | major | A recording that ends far in the future holds the recovery summaries of all households. | Reproduced | no |
| `9bd56a78` | major | An owner's choice to hide people from a camera is ignored for an event that arrives while its household is unknown. | Read | yes |
| `af674cdb` | major | A recovery summary counts as delivered after the database failed on every try to look up the subscription. | Read | no |
| `fe5e7be2` | major | A household that becomes known after two batches gets one summary for both. | Read | no |
| `6e29a6ab` | major | A live press that arrives before its household is known is stored but not pushed. | Read | yes |
| `73c5df88` | major | An unpaired camera's event with an ID of more than 126 characters is skipped without a report. | Read | yes |
| `809c0789` | minor | `get_motion` leaves out a recording that began more than an hour before the window. | Read | no |
| `27d82355` | still open | After 20 pages the read trusts Ring's documented order. A newer recording on a later page would be missed without a report. | Read | no |
| `460be75e` | still open | Three empty pages in a row count as the end. A press behind them would be missed without a report. | Read | A stricter form, yes |

**The seven corrections.** Each has a test that fails on the code before it. The tests are in `ad998d8` and the corrections in `3686008`. The whole of `ad998d8` was run again afterwards in a separate checkout, and the tests below failed there. A last check before the review then found an error in the correction of `632de64b`: after a failed try, a read left out the 15 minutes that it normally repeats, so a press that Ring listed late was lost without a report. `74bb2e4` has the failing tests and `7c75b37` the correction.

| Finding | Correction | Tests that failed first |
| --- | --- | --- |
| `c1e4b50b` | A held recording is written down at once, and its private reference goes into the sealed file. Later reads decide about it even if Ring no longer lists it, under the rules of that moment. | `recovery.test.ts`: "sends a held press that Ring stops listing", also after a restart, and "still knows a person in a held motion that Ring stops listing, and still applies the rules". `recording-journal-orders-more.test.ts`: "random recordings that later reads leave out" |
| `632de64b` | The home notes from when it wants the history before its first request. A read starts 15 minutes before the end of the last complete one, up to 25 hours ago. A longer gap is reported. When a later page fails, the pages before it are used. | `recovery.test.ts`: "loses no press that passes out of the 24 hours while … fails at first, and reports it after an hour" and "finds a press that Ring listed only after the last read, …". `recording-history.test.ts`: "keeps what it read before a page failed, …" |
| `ad0cb43f` | One recording listed twice counts once, with its widest interval. | `recording-journal.test.ts`: "takes one recording listed twice as its widest interval, the longer one first". The other order passed before. "judges and publishes a held recording by its widest interval, and keeps its subtype" |
| `34957115` | Each unpaired camera has its own 15 minutes and its own notice. | `recovery.test.ts`: "tells each household of its own cameras, also while another one keeps failing" |
| `b5de4b7a` | A recording that ends more than a minute in the future is not used, and its read counts as incomplete. | `recovery.test.ts`: "takes no recording from the future, and does not let it hold the batch" |
| `9bd56a78` | An owner's choice to drop or only store people applies before the household is known. A choice to push them waits until it is. | `event-path.test.ts`: "applies the owner's … for people before the inventory names the household, …", for drop and store only. The case for push passed before. |
| `af674cdb` | A kept push is finished only when every subscription was looked up. The next try leaves out those already reached. | `delivery.test.ts`: "stays kept for the subscription that could not be looked up, and then arrives once everywhere" |

**Three limits remain in these corrections.** If the core restarts between two tries of a kept push, it can send that push again to a subscription it had reached. The push keeps its event ID, and FR-010 allows more than one delivery. If the account is linked again while a press is held, the press is not sent, because evidence of an old link is never used. If the account cannot be looked up at all and the home restarts before the first answer, the home counts the 24 hours from the restart.

**Two older tests changed with the rules.** One now expects a read to start where the last complete one ended, up to 25 hours ago. The other now also expects a notice when the account could not be read for the first two hours, because that part of the 24 hours was lost.

**Full matrix at `7c75b37`, 28 December 2026.** All 157 test files passed: 2376 tests passed, 17 were skipped and the two known defects of H01 failed as expected. No test timed out. Coverage is 95.66% of lines and 88.83% of branches. SQL Server kept its data in memory, and the run was split into three parallel parts whose coverage was merged. The 156 browser checks passed at `3686008`. The change after it is only in the home connector. No SQL of the core changed, so the run on a normal disk was not repeated. Types, lint, format and module boundaries pass. The mechanical scan reports the same 96 fields.

**With the released version.** The released home with the new core passed all 21 tests. The new home with the released core showed the two intended differences listed under H01. One more test, a home back from away, timed out when other test files ran beside it. Alone it takes 2.7 of its 5 seconds. With a limit of 20 seconds it passed in the same combination, and only the two intended differences remained.

## Fifth review of 28 December

Codex reviewed `da24808` in run `run-20261228-232148283-a07cb1bc`. Its seven commands passed. It ran no tests itself, and it notes that the records it saw do not confirm the test counts or the SQL Server runs. It confirmed all seven corrections of the fourth review. The verdict is `findings`: seven new ones, while the ten deferred defects and accepted limits stay open. On 29 December 2026 the owner chose the first six to fix now and moved the seventh to the next iteration.

The Implementer disputes none of them. Temporary tests, since removed, reproduced six. For `cf614525` a test showed that a push offered again after it finished is sent again. The timing that causes it was read in the code and not run. The last column applies the owner's rule: only a problem that loses or duplicates an alert, or exposes private data, blocks sign-off.

| Finding | Severity | Defect | In `77cf043` too | Blocks by the owner's rule |
| --- | --- | --- | --- | --- |
| `af87ac36` | blocking | A press is held, and the camera gets a new pairing in the bridge before it is decided. The press from before the pairing is then stored under the new household. | no | Yes, exposes |
| `2ecbe1a6` | blocking | The home stops between writing a recording's reference to the sealed file and writing its event. If Ring no longer lists the recording after the restart, the press is lost without a report. | Recovery is new | Yes, loses |
| `59a5b8cf` | blocking | A recording is held without a lens, and Ring names the lens later. The home still decides without it, so a callback from another lens can explain it, and the event is lost. | no | Yes, loses |
| `8ab0299b` | blocking | An unpaired camera's page lists an old event before a newer one. Reading stops at the old one, so the newer one is lost without a report. | yes | Yes, loses |
| `cf614525` | major | Regular maintenance reads a waiting recovery summary while it is being delivered. The summary can be sent twice, with the same event ID. | no | Yes, duplicates |
| `6b5f8541` | major | A held motion of a person loses that label when Ring lists it again without its subtype. Its summary is still pushed, with a lower priority. | no | No |
| `de275657` | major | An unpaired camera fails for 15 minutes before the inventory names its household. That household is then never told, even if the camera keeps failing. | The notice is new | No |

**The six corrections.** The tests are in `49c6db5` and the corrections in `675f45f`. All 13 new tests failed on `49c6db5` in a separate checkout. A last check before the review found that two corrections were incomplete. `74f1bf1` has three more tests that failed first, and `c3a06fa` closes both gaps.

| Finding | Correction | Tests that failed first |
| --- | --- | --- |
| `af87ac36` | A held recording from before the current pairing or account link is dropped before anything is decided. A recording that began before the pairing is also left alone when Ring lists it again with a later start. | `recovery.test.ts`: "never sends a press from before a new pairing, although it was held". `recording-journal.test.ts`: "never uses a held recording from before the pairing, …", in three forms, and "decides nothing again about … recording from before the pairing", in two |
| `2ecbe1a6` | Each read also takes the references saved around its time, so a crash between the two files loses nothing. | `recovery.test.ts`: "sends a press whose reference was saved before a crash, when Ring no longer lists it". `links.test.ts`: "gives back the history references since a time, …" |
| `59a5b8cf` | The journal keeps the lens that Ring names last. An explanation that no longer fits is looked for again. If a callback's event may be missing, the household is told. | `recording-journal.test.ts`: "decides again when Ring names the lens …" and "says that an event may be missing when a published recording turns out to be another lens's". `recording-journal-orders-more.test.ts`: "random recordings whose lens Ring names later" |
| `8ab0299b` | Every event of a page is read. When a page does not run from new to old, or is newer than the page before it, the next page is read too. | `ring-api-adapter.test.ts`: "finds a press after an older event, on the same page and on the next one" and "reads on when a page is newer than the one before it" |
| `cf614525` | The core remembers a finished push for an hour, so an older offer is ignored. | `delivery.test.ts`: "is not sent again when an offer read before it finished arrives afterwards" |
| `6b5f8541` | The subtype known before counts when Ring leaves it out. | `recovery.test.ts`: "still knows a person in a held motion that Ring lists again without its subtype". `recording-journal.test.ts`: "remembers a held recording's subtype …" |

**A wider search.** Beside the committed cases, 2400 other random orders ran once on the corrections: 600 where Ring leaves recordings out, 600 where it names lenses late and 1200 with both. In five of the cases with only late lenses the test's judge reported a lost press although the home had sent its notice. The judge counted a notice only for a recording, and with a late lens it can stand for a callback. It was extended for that mode only. A run of 2400 new cases with late lenses then found nothing.

**Two limits remain.** For an unpaired camera, reading stops at the page that reaches events already read, when all pages so far ran from new to old. A newer event on a later page would be missed without a report. Ring does not document this order. The accepted limit `27d82355` is similar and covers only the official history of paired cameras. The other limit: if a camera gets a new pairing while a press is held, the press from before it is not sent and not reported. The new pairing can belong to another household, which must not learn of it.

**Full matrix at `c3a06fa`, 29 December 2026.** All 157 test files passed: 2393 tests passed, 17 were skipped and the two known defects of H01 failed as expected. No test timed out. Coverage is 95.66% of lines and 88.83% of branches. SQL Server kept its data in memory, and the run was split into three parallel parts whose coverage was merged. The 156 browser checks passed on the same commit. No SQL of the core changed, so the run on a normal disk was not repeated.

**An earlier run had three timeouts.** At `675f45f`, with 15 workers, 2387 tests passed and three timed out: an order test, "keeps ten places for live events while a hundred recovered ones wait (K14)" and "refuses a connector on mode A's folder before it opens its home". The order test needs about 44 seconds alone, before the corrections and after them. The other two passed when their files ran without the rest. The limit of the order tests was raised from 120 to 300 seconds, and the run above used 9 workers.

**With the released version, at `c3a06fa`.** The released home with the new core passed all 21 tests. The new home with the released core passed 40 and showed only the two intended differences listed under H01, with a limit of 20 seconds for each test. The three rollback checks are among the 40.

## Sixth review of 29 December

Codex reviewed `2b013eb` in run `run-20261229-073514730-ffcd7e53`. Its seven commands passed. It ran no tests itself, and it notes that the records it saw do not confirm the test counts, the SQL Server runs or the rollback runs. It confirmed all six corrections of the fifth review. The verdict is `findings`: seven new ones, while the eleven deferred defects and accepted limits stay open. On the same day the owner chose the first six to fix now and moved the seventh to the next iteration.

The Implementer disputes none of them. Temporary tests, since removed, reproduced the first six. For `28ccc1c5` the test ran the catch-up directly, and the wait of one minute before its first run was read in the code. `9eb04040` was confirmed by reading the code. The last column applies the owner's rule.

| Finding | Severity | Defect | In `77cf043` too | Blocks by the owner's rule |
| --- | --- | --- | --- | --- |
| `d5123b45` | blocking | Ring lists a recording twice, once with a start before a new pairing and once after it. The home drops the first row and publishes the second under the new household. The same happens when a later read lists only the later start. | Recovery is new | Yes, exposes |
| `9603ceb0` | blocking | The home stops between saving a signed press and writing its event, and its first good read comes more than 24 hours after the press. The history read still reaches back far enough, but the look at saved callbacks does not. The press is lost without a report. | Recovery is new | Yes, loses |
| `72b4bd2b` | blocking | For an unpaired camera, one page is out of order and the next one reaches old events. The home forgets the disorder and stops, so a newer event on a third page is lost without a report. | yes, for any order | Yes, loses |
| `b9eb07c4` | major | The owner chose to drop or only store a camera's person events. A signed motion callback that names no subtype is still kept and handled as plain motion, although it may show a person. | yes | Yes, exposes |
| `28ccc1c5` | major | A new installation stops within its first minute. Presses at unpaired cameras until it is back are never looked for. | yes | Yes, loses |
| `79c53491` | major | An inventory leaves out a household for a while, and a recovery batch ends meanwhile. The household never gets its summary. The events stay in the log. | yes | Yes, loses |
| `9eb04040` | major | Ring names the lens after the event was published. The private reference does not learn it, so the photo of a camera with two lenses cannot be fetched. | no | No |

`72b4bd2b` was left by the correction of `8ab0299b`. `d5123b45` and `9603ceb0` are cases that the corrections of `af87ac36` and `2ecbe1a6` do not cover.

**The six corrections.** The tests are in `bba8bc0` and `00271b9`, and the corrections in `78bd70f`. On `00271b9`, in a separate checkout, 18 tests failed: 16 of the new ones, and two older ones that expect the reader's new field. Two more new tests passed there. They check that a push setting changes nothing, and that a household that comes back as shared gets no summary.

| Finding | Correction | Tests that failed first |
| --- | --- | --- |
| `d5123b45` | The reader gives each recording its earliest start, also from a row that still runs or ended before the time asked. The journal keeps a recording from before the pairing as dropped, before anything else is written. | `recording-history.test.ts`: "gives a recording listed twice its earliest start, …", in two forms. `paired-history.test.ts`. `recording-journal.test.ts`: "remembers that a recording began before the pairing, …" and "remembers it also when the rest of the read could not be kept". `recovery.test.ts`: "never sends a recording from before the pairing that Ring lists with a later start, …", in three forms |
| `9603ceb0` | The look at saved callbacks reaches as far back as any history read can. | `recovery.test.ts`: "sends a press saved before a crash when the first good read comes more than 24 hours after it" |
| `72b4bd2b` | Once an event is out of order, the camera's history is read to its end, or counts as not read. | `ring-api-adapter.test.ts`: "reads on to the end once a page was out of order" and "does not call a camera complete when the pages after a disorder do not end" |
| `b9eb07c4` | The home marks a signed motion without a subtype. The core then applies the owner's choice for people, if that is to drop or only store them. | `paired-event.test.ts`. `event-path.test.ts`: "gives a signed motion that does not say whether it was a person the owner's … for people, …", for drop and store |
| `28ccc1c5` | The home notes from when it tracks as it starts. | `ingest.test.ts`: "finds a press from an outage that began before the first catch-up" |
| `79c53491` | The late events of a missing household wait, with their batch and ownership, until an inventory names it again. | `recovery-batches.test.ts`: "keeps the late events of a household that is missing when their marker comes, …" |

**A search around the pairing.** Beside the tests, 3602 random cases ran once on `78bd70f`. Recordings began up to 20 seconds before or after a pairing. Ring listed them twice, running, with other intervals or not at all, and the home stopped in the middle of a write more than 4000 times. Nothing that began before the pairing was sent, nothing was sent twice, and every recording that a completed read had listed was sent. An earlier run with crashes had found two early recordings sent, because a crash also undid the note that they were early. That is why this note is now written first.

### What the corrections change

- **Motion without a subtype.** If the owner drops or only stores a camera's person events, a signed motion for which Ring names no subtype is now dropped or only stored too. `77cf043` delivers it as plain motion. This is deliberate: the [contract](../../../contracts/connector-link.md) asks for it, and `b9eb07c4` reports its absence. No field record says how often Ring leaves the subtype out. It works only when both the home and the core are updated.
- **Community history out of order.** One event out of order now makes each read of that camera go on to the end, at most 20 pages. If that does not reach it, the household can be told again that history may be incomplete.
- **A limit remains.** If the home stops while a read's result is not written down at all, and Ring leaves the recording out of every later read, the home cannot know of it.

**Two older tests changed with the corrections.** A new home's first pass now reads community history too, so "that comes just after a history scan is one live press, with no late copy (K2)" presses 10 seconds later. The simulated Ring cloud now ends a cancelled request at once, as a real request does. Without that, its test waited for the answer while the home stopped.

**Full matrix at `78bd70f`, 29 December 2026.** All 159 test files passed: 2411 tests passed, 17 were skipped and the two known defects of H01 failed as expected. No test timed out. Coverage is 95.66% of lines and 88.85% of branches. SQL Server kept its data in memory, and the run was split into three parallel parts whose coverage was merged. The 156 browser checks passed on the same commit.

**The changed statements on SQL Server.** The new statements for a missing household had run only on SQLite in that matrix. `f94a9bd` adds a test that runs them on both databases and changes no product code. It passed in memory and on disk.

**With the released version, at `78bd70f`.** The released home with the new core passed all 21 tests. The new home with the released core passed 40 and showed only the two intended differences listed under H01, with a limit of 20 seconds for each test. The three rollback checks are among the 40. The signed motion test of `paired-camera.test.ts` also passed in both directions without a subtype, in a temporary copy.

## Seventh review of 29 December

Codex reviewed `f4f55a1` in run `run-20261229-100215510-ff3a6c97`. Its seven commands passed. It ran no tests itself, and it notes that the records it saw do not confirm the test counts, the SQL Server runs or the rollback runs. It confirmed all six corrections of the sixth review. The verdict is `findings`: ten new ones, while the twelve deferred defects and accepted limits stay open. On the same day the owner chose `0d9f74ca`, `383d31ec` and `b13938b0` to fix now and moved the other seven to the next iteration.

The Implementer disputes none of the defects. Each was compared with `77cf043`, because the owner's rule depends on it. Temporary tests in separate copies reproduced `0d9f74ca`, `bbe80d39`, `a4b778bf`, `564273a4` and the community half of `b13938b0` on both versions. They reproduced `383d31ec`, `35d4cb71`, `b77d7459` and the paired half of `b13938b0` on the new code only, since `77cf043` has no such recovery. `60284823` and `37ff66b6` were confirmed by reading the code of both. The last column applies the owner's narrower rule.

| Finding | Severity | Defect | `77cf043` | Blocks by the owner's rule |
| --- | --- | --- | --- | --- |
| `0d9f74ca` | blocking | The owner removes a doorbell's pairing, or lets it start later. A recent press, already sent under its callback, is found again in the community history under another ID. | Repeats every press since its last scan. The new code reads 15 minutes further back, so it also repeats a press from the 15 minutes before that scan. | Yes, duplicates. Only a change of the pairing causes it, not the update itself. |
| `383d31ec` | blocking | Ring first names a held motion a person, and later gives an empty subtype. The empty value wins. The motion is kept as plain motion although the owner drops person events. No record shows that Ring sends an empty subtype. | Does not recover a paired camera's motion | Yes, exposes |
| `bbe80d39` | blocking | A camera moves to another household while the home runs. Its history still counts for the former household, with that household's rules. | The same | No |
| `35d4cb71` | major | Only the running copy of a recording names its lens. The lens is lost, so another lens's callback can explain the recording and hide a press. | Recovers no paired press | No |
| `60284823` | major | The home notes a callback's arrival after the household check, which may take 4 seconds. A callback that arrives just under 3 minutes after the press can count as late, and is told in the summary instead of live. | Pushes it live | No, as a judgement: the alert changes its form but is still told |
| `37ff66b6` | major | A push that failed is tried again while an inventory leaves out its household. The saved push is then cleared. | Saves no push, so the failure alone loses it | No |
| `a4b778bf` | major | The owner turns on push for a camera that was off when the home started. Its live events do not arrive until the home restarts. | The same | No |
| `b77d7459` | major | A pairing starts at a later time. Until then, community history that cannot be read brings no warning. | Never warns | No |
| `b13938b0` | major | Ring lists a press more than about 15 minutes after it happened, and the scans have moved on. It is lost without a report. | For an unpaired camera, finds it at some times when the new code does not, and the reverse, see below. Recovers no paired press. | By its words yes at those times, for unpaired cameras only. The owner chose to fix it. |
| `564273a4` | major | A live motion push names a person, and the history row for it does not. The two get different IDs, so the motion is told twice. | The same | No |

**How late Ring may list a press.** The community half of `b13938b0` ran on both versions with a press at an unpaired doorbell in a 15-minute outage, at 12 places within the hour. The table counts how many of the 12 were found.

| Listed after the press | Session opens again: `77cf043` | Session opens again: new | Session stays open: `77cf043` | Session stays open: new |
| --- | --- | --- | --- | --- |
| 5 minutes | 12 | 12 | 12 | 12 |
| 12 minutes | 0 | 12 | 11 | 12 |
| 20 minutes | 0 | 0 | 10 | 10 |
| 30 minutes | 0 | 0 | 8 | 8 |
| 45 minutes | 0 | 0 | 5 | 5 |

The totals are equal while the session stays open, but the places are not. From 20 minutes on, `77cf043` found the press at two or three of the 12 places where the new code did not, and the new code at as many others. How late Ring really lists an event is not known.

**A first trial.** Three small corrections were tried in a separate copy. Two of them did not enter the product in this form, see below. Reading an unpaired camera's history back for 60 minutes instead of 15 found the press in all 120 cases of the table. Noting a press that the scan leaves to the pairing removed the extra repeat of `0d9f74ca`. The repeat that `77cf043` has too remains. Reading an empty subtype as absent keeps the earlier "person", which settles `383d31ec`. The 226 existing tests of the changed parts passed with all three.

### The three corrections after the seventh review

This section describes `a5de08d`. The eighth review found faults in that form, and the comparison below was too narrow to show them. The [corrected form](#the-four-corrections-after-the-eighth-review) replaces it.

The tests are in `f1ae996`, `6d69f5b` and `950fe9b`, and the corrections in `66b978c`, `e61b1b3` and `a5de08d`. On `f1ae996` eight tests failed, on `6d69f5b` six, and on `950fe9b` two. One expectation of `f1ae996` about a history motion was wrong and was corrected with `66b978c`. A test that passed from the start guards a press whose history could not be read while its camera was paired.

| Finding | Correction | Tests that failed first |
| --- | --- | --- |
| `b13938b0`, unpaired cameras | The community history is read 60 minutes back instead of 15. The official history keeps its 15 minutes. | `ingest.test.ts`: "finds a press that Ring lists almost an hour late" |
| `0d9f74ca` | A camera's community history is read back only while its household, pairing and rules stay as they were. After a change the next read starts where the last one ended, and later reads go back no further than the end of that next read. A press that the callback told is therefore not found again, also when Ring lists it late. | `ingest.test.ts`: "does not tell a press again that its callback told, …", for a pairing removed and one set to start later, and "keeps silent about what a rule dropped, also after the rule is gone" |
| `383d31ec` | An empty subtype in Ring's history counts as none. | `recording-history.test.ts`: "takes the subtype and the only lens, …". `recovery.test.ts`: "still drops a person when Ring lists the held motion again with an empty subtype" and "takes a motion whose only subtype is empty as one without a subtype" |
| Found by the Implementer | Ring can name a motion a person in one read and not in the next, and the event ID holds that label. In the part that is read again, the home now knows an event by Ring's own ID. | `ingest.test.ts`: "tells it once from two reads: …" and "tells it once from a read of the last release and one of this: …", each in both orders, and "does not add a row that Ring lists late to the live event" |
| Found by the Implementer | A camera can move to another household, or its household can change between shared and owned. The wider read of `e61b1b3` would have told the new household a press from before the move, if Ring listed it late. The household now counts as one of the settings. | `ingest.test.ts`: "does not tell a household about the time before it had a camera that …", for a move and for a household that was shared |

The rule is in `community-reread.ts`. The place, the settings' hash and Ring's IDs are saved in one transaction. When the outbox has no such record, as after an update, the first read also starts where the last one ended.

**Three earlier forms were not enough.** The first trial never entered the product. `66b978c` and `e61b1b3` did, but were never pushed on their own. Each was corrected after a comparison with `77cf043`. The table leaves out `e61b1b3`, which differs from `a5de08d` only in its last row, where it told 1. The same temporary scenarios ran on these forms, except where the table says so. The table counts what was told from the community history.

| Scenario | `77cf043` | First trial | `66b978c` | `a5de08d` |
| --- | --- | --- | --- | --- |
| Pairing removed or moved, press listed at once | 0 | 0 | 0 | 0 |
| Pairing removed or moved, press listed 20 or 40 minutes late, a read in between | 0 | **1** | 0 | 0 |
| Pairing removed or moved, history not fully read while paired | 1 | **0** | 1 | 1 |
| A rule that dropped a press is removed after a read | 0 | **1** | 0 | 0 |
| The same, with the press listed 20 or 40 minutes late | 0 | not run | **1** | 0 |
| Ring changes a motion's label between two reads | 1 | not run | **2** | 1 |
| A live motion, and its row listed 20 minutes late with another label | 1 | not run | **2** | 1 |
| A camera moved, and a press from before the move listed 30 or 50 minutes late | 0 | not run | not run | 0 |

**A random comparison.** 240 random histories ran on both versions. Each had five presses or motions, up to 58 minutes late, some also live and some with a label that changed, beside two outages and sometimes 70 minutes of incomplete reads. They ran once with three changes of pairing or rules and a restart at each, and once without changes. `77cf043` also ran with exactly the read times of `a5de08d`, to tell the rule from its timing. The table counts events out of 1200.

| Compared with `77cf043` | Lost | Repeated | Found only by `a5de08d` |
| --- | --- | --- | --- |
| Same read times, with changes | 0 | 0 | 68 |
| Same read times, without changes | 0 | 0 | 221 |
| Own read times, with changes | **14** | 4 | 68 |
| Own read times, without changes | 0 | 2 | 197 |

As a control, the same histories, read every hour, found 39 repeats in `66b978c`. The comparison is not in the repository, because it needs both versions.

**Why the read times matter.** After an outage `a5de08d` reads again sooner, so its place in the history is newer. If Ring lists an event only after that read, and the settings change before the next one, `a5de08d` does not go back to it. `77cf043` still had an older place and found it. Of the 14 lost events, a rule dropped 2 when they happened and a pairing covered 3, whose callbacks tell them. **The other 9 are losses that `77cf043` does not have.** Each needs an outage or an incomplete read, and a change of settings close to it. In 7 of them Ring also listed the event 20 to 58 minutes late. In the other 2, a pairing set to begin before the event was in force at the first read after the outage. The owner accepted this limit on 29 December 2026. It no longer applies, because the corrected form does not have this loss.

The repeats come from a label that Ring changes on an event newer than the last complete read. `77cf043` has the same defect: it repeated 1 and 7 events in the same two runs that `a5de08d` told once. It is the deferred `564273a4`.

**Late listings again.** The scenario of the table above ran with delays of 5, 20, 45, 55, and each minute from 57 to 62, at 12 places within the hour, with and without a new session. `a5de08d` found the press in all 240 cases. `77cf043` found it in 52 of them. Delays of 70, 80, 90 and 120 minutes ran after outages of 15 minutes and 2 hours, at 6 places. In none of these 96 cases did only `77cf043` find it.

**The update itself.** `recovery-completeness.test.ts` now starts from an outbox of the released version with a fresh place in the history. The press at an unpaired camera brings no second event and no summary.

**Limits that remain.** A press at an unpaired camera that Ring lists more than about an hour late can still be missed without a report. So can one that Ring lists only after the last read before a change of the camera's settings or an update. `77cf043` has this limit too, but after an outage it meets it less often, see above. A press between the last read and a change of the pairing can come twice, as in `77cf043`. The paired half of `b13938b0` keeps its 15 minutes, because `77cf043` recovers no paired press at all.

**Full matrix at `a5de08d`, 29 December 2026.** All 159 test files passed, with 2430 tests. 17 were skipped, and the two known defects of H01 failed as expected. Nothing timed out. In the run before, on `e61b1b3`, one test of the home's outbox went over its limit of 5 seconds beside the other suites: "keeps ten places for live events while a hundred recovered ones wait (K14)". It makes 101 separate writes to the disk and takes about 2.4 seconds alone, the same as at `f36f880`. `39c22b0` gives it 30 seconds and changes nothing else. Coverage is 95.67% of lines and 88.88% of branches. SQL Server kept its data in memory, and the run was split into three parallel parts whose coverage was merged. The 156 browser checks passed on the same commit.

**SQL Server on a normal disk.** Not repeated. Since `f94a9bd`, whose runs passed on disk, nothing under `bridge/src/core` changed. The home's outbox uses SQLite only.

**With the released version, at `a5de08d`.** The released home with the new core passed all 21 tests. The new home with the released core passed 41 and showed only the two intended differences listed under H01, with a limit of 20 seconds for each test. The new update test is among the 41. A first run failed because the simulated Ring cloud in that folder was older and named no household. The real adapter always names it.

## Eighth review of 29 December

Codex reviewed `9a36352` in run `run-20261229-200926618-e92947b8`. Its seven commands passed. The verdict is `findings`: six new ones. It confirmed `383d31ec`. It keeps `0d9f74ca` and `b13938b0` open, for limits that this file already names and that `77cf043` has as well. The deferred defects and accepted limits stay open.

The Implementer disputes none of them. Temporary tests reproduced the first five rows on `9a36352`. The first four do not happen in `77cf043`. The last row was checked by reading the code only.

| Finding | Severity | Defect | `77cf043` | Decision |
| --- | --- | --- | --- | --- |
| `ebb41b03` | blocking | Ring keeps one ID for a whole visit. A person alert marked that ID as seen, so the press that followed under it was dropped when only the history had it. | Tells the press | Fixed |
| `86bc21f8` | blocking | An extra read moved the camera's place. If Ring listed a press after it and a rule then changed, the press was lost, without any outage. | Finds it at the next hourly read | Fixed |
| `8b592c58` | blocking | A pairing was added, or restored with its earlier start. A press that the community history had told was told again from the official history. | Reads no official history | Fixed |
| `99f4d458` | major | Ring's history gave an empty lens name. It did not match the callback's lens, so the same press was told twice. No record shows that Ring sends this. | Reads no official history | Fixed |
| `0baf86ad` | major | After going back to `77cf043` and upgrading again, the event audit chain fails its check and the 30-day deletion later stops. | Has no chain | [Documented](#going-back-to-the-released-version), fix in the next iteration |
| `9fab76a6` | major | A pairing that was set to start later is moved to an earlier time. Its place in the official history stays in the future, so a lost callback is not recovered meanwhile. | Recovers no lost callback | Next iteration |

### The four corrections after the eighth review

This section describes `182d556`. The ninth review found that the correction of `8b592c58` missed short runs. The [later form](#the-three-corrections-after-the-ninth-review) replaces it.

The tests are in `8d14931` and the corrections in `182d556`. On `8d14931` eight tests failed. Two more passed there and guard that recovery still works for a pairing that did not change.

| Finding | Correction | Tests that failed first |
| --- | --- | --- |
| `ebb41b03` | The home knows an event by its camera, its kind and Ring's ID, not by the ID alone. A motion and a person are still one kind. | `ingest.test.ts`: "tells a press that Ring lists late under the ID of a person told from …", live and from the history |
| `86bc21f8` | Only the regular reads move the place: at the start, for each session, and an hour after the last attempt. `77cf043` makes these reads too. Any other read takes only presses. One can finish what a regular read left open: see the gap of more than 24 hours below. | `ingest.test.ts`: "lose no press that Ring lists after them, when a rule then changes" and "find a press, and leave a motion to the regular read, when its label is final" |
| `8b592c58` | The home notes since when it has run with each pairing, and takes nothing from the official history from before that. The rule is in `pairings-in-force.ts`. | `recovery.test.ts`: "leaves a press from before that to the community history: …", for a pairing that is new, restored, and moved back from a later start |
| `99f4d458` | An empty lens name in Ring's history counts as none. | `recording-history.test.ts`: "takes the subtype and the only lens, …" |

**What else changed.**

- One existing test had to change: "tries again when one camera could not be read, …". Its missed event was a motion and is now a press, because an extra read leaves motions to the regular one. So a motion that was missed can come up to an hour later than in `a5de08d`. That is no later than in `77cf043`.
- A gap of more than 24 hours is reported when the camera's household is known. While building this, the Implementer found that a regular read and an extra one after it could both report it. The test "reports a camera's gap of more than 24 hours once" now covers three orders and fails without that correction. When an extra read reports the gap, it sets the place to the time of the regular read that found it, not to its own. `77cf043` moves the place there at once. A temporary test on both versions let Ring list a press from before that read 30 minutes after it: `77cf043` missed it with and without an extra read, and `182d556` missed it only with one.
- The official history is not part of the random comparison below. Its two corrections rest on their tests.

**A harder random comparison.** Each version chose its own read times. The histories add what the first comparison did not have: new sessions, extra reads at random minutes, and visits in which a motion and a press share one Ring ID. The last row also changes rules while the home runs.

| Version, compared with `77cf043` | Histories | Events told by `77cf043` | Lost | Repeated | Found only by the new version |
| --- | --- | --- | --- | --- | --- |
| `a5de08d`, the reviewed form | 160 | 573 | **43** | **2** | 71 |
| A trial of the correction, the same histories | 160 | 573 | 0 | 0 | 74 |
| The trial, more histories | 240 | 877 | 0 | 0 | 108 |
| `182d556`, new histories, rules also changed while running | 240 | 958 | 0 | 0 | 122 |

This is a simulation of how Ring lists events, not a measurement of Ring. It is not in the repository, because it needs both versions.

**Earlier scenarios again.** The scenarios of the seventh review ran on `182d556`. They told the same as on `a5de08d`, except for two of the 240 late listings. `a5de08d` found all 240 and `182d556` found 238. The two were listed 61 and 62 minutes late, and `77cf043` misses them as well. In none of these 240 cases, and in none of the 96 with longer delays, did only `77cf043` find the press.

**Limits that remain.** A press at an unpaired camera that Ring lists more than about an hour late can still be missed without a report. So can one that Ring lists only after the last regular read before a change of the camera's settings or an update. `77cf043` has both limits. A press between the last read and a change of the pairing can come twice, as in `77cf043`. When pairings change in the same step as the update, the home cannot know it, and a press can come twice. A motion that Ring names differently live and in its history can come twice, which is the deferred `564273a4`.

**Full matrix at `182d556`, 29 December 2026.** All 159 test files passed, with 2442 tests. 17 were skipped, and the two known defects of H01 failed as expected. Nothing timed out. Coverage is 95.68% of lines and 88.87% of branches. SQL Server kept its data in memory, and the run was split into three parallel parts whose coverage was merged. The 156 browser checks passed on the same commit.

**SQL Server on a normal disk.** Not repeated. Since `f94a9bd`, whose runs passed on disk, nothing under `bridge/src/core` changed. The home's outbox uses SQLite only.

**With the released version, at `182d556`.** The released home with the new core passed all 21 tests. The new home with the released core passed 41 and showed only the two intended differences listed under H01, with a limit of 20 seconds for each test.

**The home's outbox across a rollback, at `182d556`.** Opened by the new, the released and again the new version. The place of a camera, how far back it may be read, what was seen and since when a pairing was in force were all kept.

## Ninth review of 29 December

Codex reviewed `9b8cf79` in run `run-20261229-222204797-6195938e`. Its seven commands passed. The verdict is `findings`: four new ones. It confirmed `ebb41b03`, `86bc21f8` and `99f4d458`, and keeps `8b592c58` open. The deferred defects and accepted limits stay open.

The Implementer disputes none of them. Temporary tests reproduced the first three rows on the reviewed code. They do not happen in `77cf043`. The last two were checked by reading the code only.

| Finding | Severity | Defect | `77cf043` | Decision |
| --- | --- | --- | --- | --- |
| `65b6e1d5` | blocking | A rule dropped a press. The page with the optional older hour then failed, so the camera counted as not read and its place stayed. When the rule was removed, the press was told. | Does not read that page | Fixed |
| `e5ea7cc4` | major | An extra read found a press seconds before its push came. The press came as a late summary, without its own HIGH alert. | Reads an hour later, so the push comes live | Fixed |
| `8b592c58`, still open | blocking | A run without the pairing that ends within about a minute was not noted. Its press was told again from the official history when the pairing came back. | Reads no official history | Fixed |
| `984ce8b1` | major | The link drops before the core gets the last summary marker, and another outage follows. The second outage gives two summaries instead of one. No event is lost or repeated. | Keeps later events behind the marker | Next iteration |
| `bd546640` | major | A press without push or callback, shortly before a restart with a restored pairing, is in neither history that the home reads. | Misses it too | Next iteration |

### The three corrections after the ninth review

The tests are in `2e5560f`, `965642d` and `e812c3f`, the corrections in `63143fc`, `3fd6db4` and `d4469ce`. Each test failed first.

| Finding | Correction | Tests that failed first |
| --- | --- | --- |
| `65b6e1d5` | The home says how far back it needs a camera's history and how far back it would like to have it. The place moves whenever that of `77cf043` would. The rule is in `history-progress.ts`. | `history-recovery.test.ts`: "never tells a press that a rule dropped, when …", six cases. It runs Ingest over the real Ring Adapter. |
| `e5ea7cc4` | An extra read leaves a press of the last 3 minutes to its push. | `ingest.test.ts`: "leave a press of the last minutes to its push, and find it later when that is lost" |
| `8b592c58` | The home notes its pairings when it starts, before it takes the first event. | `recovery-completeness.test.ts`: "gives a press of that time once, from its push, when …", for a home that has run with the pairing and for one just upgraded |

**One older test corrected.** The first full run, on `3fd6db4`, failed one test in `link-contract.test.ts`. It compared the request for the history with one number, and the request now has two parts. `f9faf39` corrects that test and changes no product code.

**The same fault in four more forms.** The review named one way to keep a camera's place from moving: the older hour fails. The Implementer found four more, all in the newer part. Each let a dropped press come back, and `77cf043` has none of them:

- An entry is damaged. The place then stayed for up to 24 hours.
- An older entry comes before a newer one, and the next page fails.
- Two entries are out of order, and 20 pages do not reach the end of the history. This could repeat at every read.
- An empty page comes, and the next one fails.

Earlier corrections had made these reads incomplete on purpose, so that a press on a missing page is looked for again. The home now keeps two answers apart. The place moves once an entry from before it, or an empty page, came. That is the rule of `77cf043`. Whether something may be missing stays as strict as before, and decides only whether the home reads again. The next read starts at the new place, so a damaged entry is normally not reported (`5248c61c` of the [tenth review](#tenth-review-of-30-december)). On the reviewed code the boundary test fails all six cases of a dropped press, and `77cf043` passes all six. `77cf043` fails only the seventh test, because it never finds a press whose entry Ring repairs.

**What this costs.** After one of these reads the home still tries again, but only an hour back. So a press further back is missed if it is on a page that failed, or if Ring repairs its entry later. `9b8cf79` would have found it at the next full read, up to 24 hours back. `77cf043` misses it as well.

**A second random comparison, over the real Ring Adapter.** 600 histories with 9 reads each, on the three versions. Pages fail, come empty, out of order or without an end, entries are damaged or listed late, and a rule that drops presses comes and goes. "Came back" counts a press that a rule dropped in the read in which `77cf043` moved its place past it, and that was told later.

| Version, compared with `77cf043` | Events told by `77cf043` | Lost | Repeated | Came back | Reads after which the place was behind that of `77cf043` |
| --- | --- | --- | --- | --- | --- |
| `182d556`, the reviewed form | 12487 | 0 | 0 | **818** | **1826** |
| `d4469ce` | 12487 | 0 | 0 | 0 | 0 |

A first run of 160 histories used a looser count and showed 15 for the corrected code. In the four histories looked at, `77cf043` had not moved its place past the press either: its reads had failed. The count was then tied to the place. This comparison has no pushes and no official history, and each read starts a new home process. Like the other one, it is not in the repository.

**The random comparison, made harder again.** It now also has an older hour that Ring does not give, pushes that come a minute late, and a check whether a press came live. The versions choose their own read times.

| Version, compared with `77cf043` | Histories | Events told by `77cf043` | Lost | Repeated | Late instead of live | Found only by the new version |
| --- | --- | --- | --- | --- | --- | --- |
| `182d556`, the reviewed form | 192 | 764 | 0 | **1** | **2** | 66 |
| A trial of the corrections, the same histories | 192 | 764 | 0 | 0 | 0 | 64 |
| `63143fc`, half of them new histories | 184 | 720 | 0 | 0 | 0 | 68 |

The later corrections change only the Ring Adapter, which this comparison replaces with a simulation. The boundary test covers them. The comparison covers the community history only, not the official one. It is a simulation, not a measurement of Ring, and it is not in the repository because it needs both versions.

**Earlier scenarios again.** They ran on `63143fc` with the same results as on `182d556`: 238 of the 240 late listings were found, and in none of the 336 cases did only `77cf043` find the press.

**Limits that remain.** Those of the [eighth review](#the-four-corrections-after-the-eighth-review) stay. Two are new. If Ring does not give the older hour, a press that Ring listed late in it can be missed, as `77cf043` always does. A press whose push is lost can wait for a later read, at most until the next hourly one, which is when `77cf043` finds it.

**Full matrix at `d4469ce`, 30 December 2026.** All 160 test files passed, with 2461 tests. 17 were skipped, and the two known defects of H01 failed as expected. Nothing timed out. Coverage is 95.68% of lines and 88.90% of branches. SQL Server kept its data in memory, and the run was split into three parallel parts whose coverage was merged. The 156 browser checks passed on the same commit.

**SQL Server on a normal disk.** Not repeated. Since `f94a9bd`, whose runs passed on disk, nothing under `bridge/src/core` changed. The home's outbox uses SQLite only.

**With the released version, at `d4469ce`.** The released home with the new core passed all 21 tests. The new home with the released core passed 43 and showed only the two intended differences listed under H01, with a limit of 20 seconds for each test.

**The home's outbox across a rollback, at `d4469ce`.** Opened by the new, the released and again the new version. The place of a camera, how far back it may be read, what was seen and since when a pairing was in force were all kept.

## Tenth review of 30 December

Codex reviewed `f662ab3` in run `run-20261230-021254126-820ae1fd`. Its seven commands passed. The verdict is `findings`: four new ones. It confirmed `65b6e1d5`, and keeps `8b592c58` and `e5ea7cc4` open. The deferred defects and accepted limits stay open.

The Implementer disputes none of them. Temporary tests reproduced the first five rows on the reviewed code. The last one was checked by reading the test.

| Finding | Severity | Defect | `77cf043` | Decision |
| --- | --- | --- | --- | --- |
| `bda3af2c` | blocking | A rule drops a press on an unpaired camera, and Ring lists the press late. If the rule is removed while the home is reading the history, the press is told. | Stays silent | Fixed |
| `d890695c` | blocking | A rule drops the callback of a paired doorbell. If the rule is removed before Ring lists the recording, the official history tells the press as late. | Reads no official history | Fixed |
| `8b592c58`, still open | blocking | Ring's clock is 30 seconds ahead, and a pairing comes back 10 seconds after a press. The press is told twice. | Reads no official history | Fixed |
| `e5ea7cc4`, still open | major | A push comes 3 minutes after its press or later, and an extra read came first. The press is a late event, not a live one. | Tells it live | Fixed for 15 minutes |
| `5248c61c` | major | A damaged entry makes one read incomplete. The next read no longer needs the entry, so the promised report never comes. | Never reports it | Documents corrected, fix in the next iteration |
| `ddae6faf` | minor | Two outage tests compare less than this file said. | – | Text of [V03](#v03--recovery-on-the-integrated-bridge) corrected, tests in the next iteration |

### The four corrections after the tenth review

The failing tests are in `85fc16a` and `2b641c1`, the corrections in `7395103`, `ee69b95` and `bd0f132`. On `85fc16a` nine tests failed, and on `2b641c1` two.

| Finding | Correction | Tests that failed first |
| --- | --- | --- |
| `bda3af2c` | When a camera's own rules change during a read, that read tells nothing from before the camera's place, and the next one goes back no further than its end. | `history-recovery.test.ts`: "does not bring back a press, when Ring listed it late and is just being asked" |
| `d890695c` | The home records a callback that a rule drops, without an event. It explains its recording like any other callback. The home answers Ring only when that is saved. | `recovery-completeness.test.ts`: "stays untold when the rule is removed … Ring lists it, and a later press is told", two cases |
| `8b592c58` | Nothing is taken from the official history until a minute after a pairing came into force. That is the difference between the clocks that the home tolerates elsewhere. | `recovery.test.ts`: "leaves out a press told just before the pairing came back, when Ring's clock is ahead" |
| `e5ea7cc4` | An extra read leaves a press to its push for 15 minutes instead of 3, and books another read for the end of that time. | `ingest.test.ts`: "leave a press to its push for …", 3 and 14 minutes |

**Four more forms that the Implementer found.** `77cf043` has none of them.

- A rule comes and goes between two regular reads, so no read sees it. The change now ends the reread in the same transaction that saves the rules, also across a restart. `history-recovery.test.ts`: "does not bring back a press, when no regular read saw the rule and …", two cases.
- The Ring account is linked again seconds after a press, while Ring's clock is ahead. The same minute now counts from the account link. `recovery.test.ts`: the second case of the test for `8b592c58`.
- A press is dropped, its rule goes, and an extra read finds the press before the next regular one. `77cf043` decides at the regular read, by the rules of that time. The comparison below found this one after the first correction. `ingest.test.ts`: "leave a press that a rule dropped to the regular read, when the rule is gone".
- A press is made at a paired doorbell under a rule, and its callback never reaches the home, so there is nothing to record. When the rule went before the official history was read, the press was told. The home now keeps the earlier rules and judges a recording by those of its own time as well, also across a restart. `recovery-completeness.test.ts`: "stays untold when the rule is removed and …, but one from before the rule is told", two cases. `recovery.test.ts`: "judges a press by the rules of its own time", five cases.

`recording-journal.test.ts` has five more tests for a dropped callback, in the group "a callback that a household rule dropped". They also check that it hides no other press.

**Two older tests changed.** In "tries again when one camera could not be read, …" and "find a press, and leave a motion to the regular read, …" the press now comes 15 minutes after it was made instead of at the first repeated read.

**A random comparison in which settings change over time.** 520 homes with 16 presses each, on a paired and an unpaired doorbell, over 7 hours. Pushes and callbacks come at once, up to 20 minutes late or never. Ring lists presses up to 70 minutes late. Rules come and go, some of them during a read. Homes restart, some without the pairing for a while. Accounts are linked again, reads fail, and Ring's clock is up to 50 seconds ahead or 20 behind. "Came back" counts a press whose push or callback a rule dropped, that `77cf043` never told, and that was told afterwards. Three presses are not counted there: they were told before the rule existed, and only their later push was dropped. The Implementer took them out after looking at each. "No callback" counts a press made under a rule whose callback or push never came.

| Version, compared with `77cf043` | Presses told by `77cf043` | Lost | Came back | No callback, but told | Told twice, but once by `77cf043` | Late instead of live, push less than 15 minutes late, unpaired |
| --- | --- | --- | --- | --- | --- | --- |
| `f662ab3`, the reviewed form | 5276 | 0 | **420** | **86** | **1** | **38** |
| `ee69b95` | 5276 | 0 | 0 | **74** | **1** | 0 |
| `bd0f132` | 5276 | 0 | 0 | 0 | **1** | 0 |

The paired doorbell also has 54 presses that are late instead of live. Their callback came 4 to 14 minutes after the press. That is the [deliberate change](#what-the-corrections-change) of the 3 minutes. This is a simulation, not a measurement of Ring, and it is not in the repository because it needs both versions.

**Limits that remain.** Those of the earlier reviews stay. Four more are known now:

- **The one press told twice, accepted by the owner on 31 December 2026.** Its callback was lost, and the official history told it. The pairing was then removed from the settings within the hour, and the community history told it again. `77cf043` tells it once, because it does not recover it before. For a press whose callback came, `77cf043` repeats it in the same way, 51 times in this comparison. It takes a change of the settings and a restart within about an hour of a recovered press.
- **A press close to a rule change, whose callback is lost.** The home knows when the recording ran, not when the button was pressed. If a rule that dropped presses held at any moment of the recording or in the minute before it, the press stays untold. A rule that is removed while the link is down counts until the home is connected again. `77cf043` does not tell such a press either.
- **Rules in the home's own settings.** The memory of earlier rules covers those that the household sets through the core. If a rule is taken out of the home's settings file, a press under it whose callback was lost can still be told.
- **A push more than 15 minutes late** can find its press already told as a late event.

**Full matrix at `bd0f132`, 30 December 2026.** All 161 test files passed, with 2489 tests. 17 were skipped, and the two known defects of H01 failed as expected. Nothing timed out. Coverage is 95.73% of lines and 88.94% of branches. SQL Server kept its data in memory, and the run was split into three parallel parts whose coverage was merged. The 156 browser checks passed on the same commit.

**SQL Server on a normal disk.** Not repeated. Since `f94a9bd`, whose runs passed on disk, nothing under `bridge/src/core` changed. The home's outbox uses SQLite only.

**With the released version, at `bd0f132`.** The released home with the new core passed all 21 tests. The new home with the released core passed 47 and showed only the two intended differences listed under H01, with a limit of 20 seconds for each test.

**The home's outbox across a rollback, at `bd0f132`.** Opened by the new, the released and again the new version. The place of a camera, how far back it may be read, what was seen and since when a pairing was in force were all kept.

## Eleventh review of 31 December

Codex reviewed `2e890d2` in run `run-20261230-223516287-1d703e8d`. Its seven commands passed. The verdict is `findings`: six new ones. It confirmed `d890695c`. It did not answer for `ddae6faf`, which stays deferred.

The Implementer disputes none of them. Temporary tests reproduced the first two on the reviewed code. The others were checked by reading the code, and that of `77cf043`.

| Finding | Severity | Defect | `77cf043` | Decision |
| --- | --- | --- | --- | --- |
| `b78eca44` | blocking | A rule has dropped everything of an unpaired camera since tracking began. When the rule is gone for a short time, an extra read tells a silenced press. | Reads only once an hour, stays silent | Fixed |
| `0659312b` | major | The report of missing history is lost when the account is linked again before the batch ends. | Has no such report | Next iteration |
| `acff91f5` | major | When no camera's history can be read, a household whose only camera is switched off by a rule gets that report too. | Has no such report | Next iteration |
| `70296b43` | major | `get_history` for one device leaves out light commands. The query for the whole household has them. | Has no commands, and the same query | Next iteration |
| `10b442a3` | minor | Earlier rules are deleted only when a rule changes again, so they can stay for more than two days. | Does not keep them | Text of the contract corrected, fix in the next iteration |
| `4408593e` | minor | When a device moves to another household under the same ID, older events show its new name and room. | Same | Next iteration |

**The correction.** `77cf043` has neither form.

- **An extra read** tells nothing of a camera until a regular read of it finished once. Before, such a camera counted as one whose settings had not changed. `history-recovery.test.ts`: "does not tell a silenced press in an extra read, when the camera was never read and its rule is gone for a moment". It failed on `aff565e`, and `3d3ce5c` fixes it.
- **Later reads** go back no further than that first finished read. Before, they went back to the start of tracking, when the rule may have held. The Implementer found this form with the comparison below. `history-recovery.test.ts`: "does not bring back a silenced press that Ring lists after the first read of the camera". It failed on `a3628d7`, and `1b22f00` fixes it.

**What it costs.** A press whose push was lost before the camera's first finished read is told by the next regular read, up to an hour later. A press from before that read that Ring lists only after it is missed. `77cf043` does the same in both cases.

**Tests changed.** "tries again when one camera could not be read, …" now expects such a press at the next regular read. Eight tests of late listings and changed settings now start with a camera that was read an hour before. Some of them failed otherwise, and others would have passed without testing anything.

**What is left of three earlier findings.**

- `8b592c58`, accepted by the owner on 31 December 2026: a database write must fail just as the home starts without the pairing. The home must then tell a press, stop within a minute and start again with the pairing restored. The press is told twice.
- `e5ea7cc4`, accepted by the owner on the same day: a push that comes more than 15 minutes after its press can find the press already told as a late event.
- `bda3af2c`: when a rule for presses only is removed while a regular read runs, that read tells a press that is newer than the camera's place. `77cf043` does the same.

**The random comparison, with cameras that a rule switches off.** The [comparison after the tenth review](#the-four-corrections-after-the-tenth-review) let Ring give the history of a camera that the real adapter skips. A second one skips it. In about 60% of its homes such a rule holds from the start.

| Version, compared with `77cf043` | Homes | Presses | Told by `77cf043` | Lost | Silenced and came back | Told twice, but once by `77cf043` |
| --- | --- | --- | --- | --- | --- | --- |
| `2e890d2`, the reviewed form | 300 | 4800 | 2897 | 0 | **21** | 0 |
| `1b22f00` | 300 | 4800 | 2897 | 0 | 0 | 0 |
| `1b22f00`, in the earlier comparison | 520 | 8320 | 5276 | 0 | 0 | 1, accepted |

**Runs at `1b22f00`, 31 December 2026.** In the full matrix all 161 test files passed, with 2491 tests. 17 were skipped, and the two known defects of H01 failed as expected. Nothing timed out. Coverage is 95.73% of lines and 88.94% of branches. SQL Server kept its data in memory, in three parallel parts. The 156 browser checks passed. The released home with the new core passed all 21 tests. The new home with the released core passed 47 and showed only the two intended differences. The home's outbox kept its data across the released version and back.

## Evidence still required

The [verification matrix](../plan.md#traceability-summary) defines the required controls, separate reader evidence and field limits. The [004 observations](../../004/quality/quality-evidence.md) include a failed recovery test and incomplete timing evidence. The review timestamp above is the scaffold timestamp, and independent review is outstanding.
