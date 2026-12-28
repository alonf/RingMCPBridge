# Quality Evidence: Iteration 005

**Profile Ref**: `quality-profile.custom-composition.v1`
**Preset Refs**: None. Bounded custom composition.
**Findings Ref**: `specs/001-ring-mcp-bridge/iterations/005/quality/mechanical-findings.json`
**Reviewed By**: Reviewer (pending)
**Reviewed At**: 2026-12-27T13:18:49Z

## Gate Matrix

| Gate | Requirement | Evidence Source | Status | Exception |
| --- | --- | --- | --- | --- |
| `dead-field` | mechanical quality bar, unused-state hygiene | `specs/001-ring-mcp-bridge/iterations/005/quality/mechanical-findings.json` | `planned` | `—` |
| `anti-pattern` | mechanical quality bar, deterministic anti-pattern scan | `specs/001-ring-mcp-bridge/iterations/005/quality/mechanical-findings.json` | `planned` | `—` |
| `test-integrity` | mechanical quality bar, assertion-driven tests | `specs/001-ring-mcp-bridge/iterations/005/quality/mechanical-findings.json` | `planned` | `—` |
| `stack-tooling-evidence` | stack tooling evidence | `specs/001-ring-mcp-bridge/iterations/005/quality/quality-evidence.md` | `planned` | `—` |
| `quality-lens-review` | quality-lens review | `specs/001-ring-mcp-bridge/iterations/005/quality/quality-evidence.md` | `planned` | `—` |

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

Run on 28 December 2026 with simulated Ring interfaces, one fake clock and SQLite files. The hybrid scenarios use the real core, home and partner webhook. Two readers keep their own cursors, and every scenario below requires them to agree event by event. This is a local result. It does not accept the failed field test of 16 December.

Files: [`paired-doorbell-recovery`](../../../../../bridge/test/scenarios/paired-doorbell-recovery.test.ts) (D01, 10 tests), [`recovery-completeness`](../../../../../bridge/test/scenarios/recovery-completeness.test.ts) (14), [`paired-callbacks`](../../../../../bridge/test/scenarios/paired-callbacks.test.ts) (6) and [`all-in-one-recovery`](../../../../../bridge/test/scenarios/all-in-one-recovery.test.ts) (1). All 31 pass.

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

Each summary is also compared with the late events between its bounds: count, first and last sequence, oldest and newest time, and highest priority.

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

Run on 28 December 2026 with a simulated Ring that draws a circle and one-pixel lines at the requested size. The receiver decodes each photo it downloads. The scenario is [`still-images.test.ts`](../../../../../bridge/test/scenarios/still-images.test.ts), with 11 tests. It uses the real core, home and link.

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

## Evidence still required

The [verification matrix](../plan.md#traceability-summary) defines the required controls, separate reader evidence and field limits. The [004 observations](../../004/quality/quality-evidence.md) include a failed recovery test and incomplete timing evidence. The empty findings inventory is an initial scaffold. The review timestamp above is the scaffold timestamp, and independent review is outstanding.
