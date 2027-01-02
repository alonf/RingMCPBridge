# Squad Decisions

## Active Decisions

### 2026-12-20 — Iteration 004 field deferrals

- **Decision ID**: rmb-i004-field-deferrals
- **Type**: defer
- **Affected Requirement**: FR-008, FR-009, FR-011, FR-013, FR-042, FR-043, SC-001, SC-002, SC-003, SC-010, SC-011
- **Affected Iteration**: specs\001-ring-mcp-bridge\iterations\004
- **Approving Human**: Alon Fliess (maintainer)
- **Recorded At**: 2026-12-20T15:24:34Z
- **Next Action**: Codex owns the [005 backlog items](../specs/001-ring-mcp-bridge/iteration-005-seed.md). Claude reviews independently. Prioritize DRIFT-004-11. Preserve original V02 thresholds and unknown historical observations.
- **Disposition**: The [004 decision packet](../specs/001-ring-mcp-bridge/iterations/004/closeout-proposal.md) records missing field evidence and failed recovery. No acceptance criteria were relaxed.

> Defer V02 and V03 to the 005 backlog on the terms in closeout-proposal.md: V02's missing timing, email and clock evidence moves to 005; V03 stays failed and unaccepted, with DRIFT-004-11 as 005's first priority. This does not approve review, close 004 or start 005.

### 2026-12-02 — Verdict: iteration 003 gap ledger deferrals

- **Decision ID**: rmb-i003-field-and-review-deferred
- **Type**: defer
- **Affected Requirement**: FR-010, FR-016, FR-018, FR-030, FR-034, FR-039, FR-042, FR-043, SC-001, SC-003, SC-010, SC-011
- **Affected Iteration**: specs\001-ring-mcp-bridge\iterations\003
- **Approving Human**: Alon
- **Recorded At**: 2026-12-02T11:05:11Z
- **Next Action**: Collect V02's original field evidence in iteration 004. Retain the two test gaps and three advisory notes individually in the [003 gap ledger](../specs/001-ring-mcp-bridge/iterations/003/review.md#gap-ledger).
- **Disposition**: On 30 November Alon carried V02 to 004 as open field acceptance. On 2 December (Israel time) he chose "stop the review here" after the complete review of `63910a4`, accepting `finding-400cf087ac8a15d7` and `finding-bbe1fbe2f8434a2b` as follow-ups. His subsequent review-record instruction also defers the three earlier advisory notes on label failure, battery-cap audit and form size. [November decision](#iteration-003-release-rework-decision) · [Field criteria](../specs/001-ring-mcp-bridge/iteration-004-seed.md#open-field-acceptance-from-v02)

### 2026-11-22 — Defer: Iteration 002 pilot checks carried to 003

- **Decision ID**: rmb-i002-pilot-checks-deferred
- **Type**: defer
- **Affected Requirement**: FR-043, SC-001, SC-003, SC-011
- **Affected Iteration**: specs\001-ring-mcp-bridge\iterations\002
- **Approving Human**: the owner
- **Recorded At**: 2026-11-22
- **Next Action**: Measure user-visible latency, verify alert email receipt, check the soak and clocks, and compare the month-end bill with $30 in iteration 003.

- **Rationale**: The owner chose on November 20 to run the physical doorbell test and carry the remaining pilot checks into iteration 003. Keep T049's user-visible timing separate from webhook acceptance, T056 open until the health alert email arrives, and T061 open until the seven-day soak, clock comparison and month-end bill have been checked. The bill criterion remains $30. [Iteration evidence](../specs/001-ring-mcp-bridge/iterations/002/state.md#notes)

### 2026-11-22 — Defer: Iteration 002 round-eleven subscription test follow-ups

- **Decision ID**: rmb-i002-subscription-tests-deferred
- **Type**: defer
- **Affected Requirement**: FR-010, FR-030
- **Affected Iteration**: specs\001-ring-mcp-bridge\iterations\002
- **Approving Human**: the owner
- **Recorded At**: 2026-11-22
- **Next Action**: Add the two endpoint regression tests recorded in the signed review.

- **Rationale**: On November 22 the owner accepted two minor endpoint test gaps on the reviewed snapshot. Test a subscription without read scope in both protocol eras. Verify that an event produces a signed callback after subscription and that callbacks cease after unsubscribe. [Owner disposition](../.specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i002/dispositions/run-20261121-213350389-0f2fa4c7/disposition-f1b487d364e8d928e773.json)

### DEC-001-01: SC-003, SC-011 and the clock check carried into iteration 002 (2026-11-15)

- **Feature**: 001-ring-mcp-bridge, iteration 001
- **Decision**: CP-21a (T033) closes with its agent trials, the stale check and the Docker health check done.
  - SC-003's 7-day Ring-session soak (running since 2026-11-14) is carried into iteration 002 and checked around 2026-11-21.
  - So are SC-011's bill for the month and the clock check.
  - If the soak fails, its fix is iteration 002's first item.
- **Approved by**: the owner, typed reply "1. a" to the choice put in the conversation on 2026-11-15
- **Record**: DRIFT-001-85

### DEC-001-02: FR-007 reads "at or below" the battery threshold (2026-11-15)

- **Feature**: 001-ring-mcp-bridge
- **Decision**: the spec's FR-007 and US1's fifth scenario count a battery at or below the threshold (default 20%) as low, as the bridge does (DRIFT-001-33). They no longer say "below".
- **Approved by**: the owner, typed reply "2. a" to the choice put in the conversation on 2026-11-15
- **Record**: DRIFT-001-85

### 2026-11-15 — Defer: SC-003's 7-day Ring-session soak past iteration 001

- **Decision ID**: rmb-i001-sc003-soak-deferred
- **Type**: defer
- **Affected Requirement**: SC-003
- **Affected Iteration**: specs\001-ring-mcp-bridge\iterations\001
- **Approving Human**: the owner
- **Recorded At**: 2026-11-15T15:26:37Z
- **Next Action**: Iteration 002 checks the soak around 2026-11-21: 7 days on the owner's home without a Ring re-login, running since 2026-11-14. If it fails, its fix is iteration 002's first item.
- **Rationale**: The owner, 2026-11-15: "1. a", typed in reply to the choice of carrying T033's soak and the month's checks into iteration 002 (DEC-001-01, DRIFT-001-85). The soak cannot finish before the review stop. Recorded in `specs\001-ring-mcp-bridge\iterations\001\review.md` (Gap Ledger).

### 2026-11-15 — Defer: SC-011's bill for the month past iteration 001

- **Decision ID**: rmb-i001-sc011-bill-deferred
- **Type**: defer
- **Affected Requirement**: SC-011
- **Affected Iteration**: specs\001-ring-mcp-bridge\iterations\001
- **Approving Human**: the owner
- **Recorded At**: 2026-11-15T15:26:37Z
- **Next Action**: Iteration 002 reads the bill for the pilot's first month against the $30 ceiling (about $0.47 for the first day, estimate).
- **Rationale**: The owner, 2026-11-15: "1. a" (DEC-001-01, DRIFT-001-85). A month's bill cannot be read before the month ends. Recorded in `specs\001-ring-mcp-bridge\iterations\001\review.md` (Gap Ledger).

### 2026-11-15 — Defer: the clock check on the VM and the core past iteration 001

- **Decision ID**: rmb-i001-clock-check-deferred
- **Type**: defer
- **Affected Requirement**: the spec's edge case "Clocks drift between the home part and the cloud part" (T033 step 6)
- **Affected Iteration**: specs\001-ring-mcp-bridge\iterations\001
- **Approving Human**: the owner
- **Recorded At**: 2026-11-15T15:26:37Z
- **Next Action**: Iteration 002 compares the VM's and the core's clocks at the soak's end.
- **Rationale**: The owner, 2026-11-15: "1. a" (DEC-001-01, DRIFT-001-85). The check belongs with the soak's end. Recorded in `specs\001-ring-mcp-bridge\iterations\001\review.md` (Gap Ledger).

## Governance

- All meaningful changes require team consensus
- Document architectural decisions here
- Keep history focused on work, decisions focused on direction

## 2026-11-01T18:11:46Z — Boundary enforcement: specify

- **Feature**: (none)
- **Boundary Type**: specify
- **Current Boundary**: specify
- **Requested Boundary**: specify
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched specify -> specify.

## 2026-11-01T18:11:53Z — Boundary enforcement: specify

- **Feature**: (none)
- **Boundary Type**: specify
- **Current Boundary**: specify
- **Requested Boundary**: specify
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched specify -> specify.

## 2026-11-01T19:23:08Z — Boundary enforcement: specify

- **Feature**: (none)
- **Boundary Type**: specify
- **Current Boundary**: intake
- **Requested Boundary**: specify
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched intake -> specify.

## 2026-11-01T19:35:09Z — Boundary enforcement: specify

- **Feature**: (none)
- **Boundary Type**: specify
- **Current Boundary**: intake
- **Requested Boundary**: specify
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched intake -> specify.

## 2026-11-01T19:46:49Z — Boundary sync: specify

- **Boundary Type**: specify
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: (none)
- **Task ID**: (none)
- **Auth Commit Hash**: a847e72db8343481a9a622ca73e2ece91d7e7483
- **Recorded At**: 2026-11-01T19:46:47Z

## 2026-11-01T20:15:44Z — Boundary enforcement: clarify

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: clarify
- **Current Boundary**: specify
- **Requested Boundary**: clarify
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched specify -> clarify.

## 2026-11-01T20:18:17Z — Boundary sync: clarify

- **Boundary Type**: clarify
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: (none)
- **Task ID**: (none)
- **Auth Commit Hash**: ae40fa10981259acab40787c0b60e38366a1cdde
- **Recorded At**: 2026-11-01T20:18:15Z

## 2026-11-02T01:40:08Z — Boundary enforcement: plan

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: plan
- **Current Boundary**: clarify
- **Requested Boundary**: plan
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched clarify -> plan.

## 2026-11-02T17:28:30Z — Constraint change detected: capacity_per_iteration

- **Change Key**: constraint-627ebe92ff603ee9807b
- **Boundary Attempt**: plan
- **Artifact**: .specrew/iteration-config.yml
- **Previous Value**: 20
- **Current Value**: 42
- **Previous Auth Commit**: ae40fa10981259acab40787c0b60e38366a1cdde
- **Current Auth Commit**: f212103fee178c774931444d196300dbb2457eb3
- **Authority**: This record makes the edit visible; it does not authorize the change.

## 2026-11-02T17:28:31Z — Boundary sync: plan

- **Boundary Type**: plan
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 001
- **Task ID**: (none)
- **Auth Commit Hash**: f212103fee178c774931444d196300dbb2457eb3
- **Recorded At**: 2026-11-02T17:28:30Z

## 2026-11-02T18:59:18Z — Boundary sync warning: plan

- **Boundary Type**: plan
- **Latest Recorded Boundary**: plan
- **Recorded At**: 2026-11-02T18:59:18Z
- **Warning**: Expected next boundary 'tasks' but received 'plan'.

## 2026-11-02T18:59:19Z — Boundary sync: plan

- **Boundary Type**: plan
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 001
- **Task ID**: (none)
- **Auth Commit Hash**: 7176fc828eecc4ce489c57ca17a3263ebe704581
- **Recorded At**: 2026-11-02T18:59:18Z

## 2026-11-02T19:20:50Z — Boundary enforcement: tasks

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: tasks
- **Current Boundary**: plan
- **Requested Boundary**: tasks
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched plan -> tasks.

## 2026-11-02T19:28:21Z — Boundary enforcement: plan

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: plan
- **Current Boundary**: clarify
- **Requested Boundary**: plan
- **Enforcement Action**: authorized
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: Persisted authorization matched the requested boundary.

## 2026-11-02T21:01:39Z — Boundary sync: tasks

- **Boundary Type**: tasks
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 001
- **Task ID**: (none)
- **Auth Commit Hash**: ca6734d7d94fab99de218fc6473a5069211a6d94
- **Recorded At**: 2026-11-02T21:01:38Z

## 2026-11-02T21:21:02Z — Boundary enforcement: tasks

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: tasks
- **Current Boundary**: plan
- **Requested Boundary**: tasks
- **Enforcement Action**: authorized
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: Persisted authorization matched the requested boundary.

## 2026-11-02T23:56:47Z — Boundary sync: before-implement

- **Boundary Type**: before-implement
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 001
- **Task ID**: (none)
- **Auth Commit Hash**: 5d509013e45423209d7b52d3a5b99e970fe080da
- **Recorded At**: 2026-11-02T23:56:37Z

## 2026-11-03T00:04:17Z — Boundary enforcement: before-implement

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: before-implement
- **Current Boundary**: tasks
- **Requested Boundary**: before-implement
- **Enforcement Action**: authorized
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: Persisted authorization matched the requested boundary.

## 2026-11-15T22:25:31Z — Boundary enforcement: review-signoff

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: review-signoff
- **Current Boundary**: before-implement
- **Requested Boundary**: review-signoff
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched before-implement -> review-signoff.

## 2026-11-16T00:08:14Z — Boundary enforcement: review-signoff

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: review-signoff
- **Current Boundary**: before-implement
- **Requested Boundary**: review-signoff
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched before-implement -> review-signoff.

## 2026-11-16T01:27:46Z — Boundary sync: review-signoff

- **Boundary Type**: review-signoff
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 001
- **Task ID**: (none)
- **Auth Commit Hash**: 36e501c43a9b2b87b7a2f3d7d0e6734e03607c28
- **Recorded At**: 2026-11-16T01:27:35Z

## 2026-11-16T17:31:41Z — Boundary sync: retro

- **Boundary Type**: retro
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 001
- **Task ID**: (none)
- **Auth Commit Hash**: 171ba0224106d096e7c2ba63c03f12262f638e81
- **Recorded At**: 2026-11-16T17:31:23Z

## 2026-11-16T17:32:18Z — Boundary sync warning: retro

- **Boundary Type**: retro
- **Latest Recorded Boundary**: retro
- **Recorded At**: 2026-11-16T17:32:18Z
- **Warning**: Expected next boundary 'iteration-closeout' but received 'retro'.

## 2026-11-16T17:32:32Z — Boundary sync: retro

- **Boundary Type**: retro
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 001
- **Task ID**: (none)
- **Auth Commit Hash**: 171ba0224106d096e7c2ba63c03f12262f638e81
- **Recorded At**: 2026-11-16T17:32:18Z

## 2026-11-16T19:15:31Z — Boundary enforcement: iteration-closeout

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: iteration-closeout
- **Current Boundary**: retro
- **Requested Boundary**: iteration-closeout
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched retro -> iteration-closeout.

## 2026-11-16T22:07:54Z — Boundary sync: iteration-closeout

- **Boundary Type**: iteration-closeout
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 001
- **Task ID**: (none)
- **Auth Commit Hash**: 1dacf0563cdeb2c3339534ee05c6e5e4f24dfb10
- **Recorded At**: 2026-11-16T22:07:38Z

## 2026-11-17T08:44:58Z — Boundary enforcement: plan

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: plan
- **Current Boundary**: clarify
- **Requested Boundary**: plan
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched clarify -> plan.

## 2026-11-17T10:54:15Z — Boundary sync warning: plan

- **Boundary Type**: plan
- **Latest Recorded Boundary**: iteration-closeout
- **Recorded At**: 2026-11-17T10:54:15Z
- **Warning**: Expected next boundary 'feature-closeout' but received 'plan'.

## 2026-11-17T10:54:30Z — Boundary sync: plan

- **Boundary Type**: plan
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 002
- **Task ID**: (none)
- **Auth Commit Hash**: 40286f716d31f052a576c9c2d4f461d5319eac2e
- **Recorded At**: 2026-11-17T10:54:15Z

## 2026-11-17T16:14:53Z — Boundary sync: tasks

- **Boundary Type**: tasks
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 002
- **Task ID**: (none)
- **Auth Commit Hash**: 14418a8abfd8e814566a7450db5766084125727f
- **Recorded At**: 2026-11-17T16:14:33Z

## 2026-11-17T19:50:57Z — Boundary sync: before-implement

- **Boundary Type**: before-implement
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 002
- **Task ID**: (none)
- **Auth Commit Hash**: bd3020d181bedca6e41ed79eee9b6062688c7b84
- **Recorded At**: 2026-11-17T19:50:41Z

## 2026-11-21T23:48:32Z — Boundary enforcement: review-signoff

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: review-signoff
- **Current Boundary**: before-implement
- **Requested Boundary**: review-signoff
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched before-implement -> review-signoff.

## 2026-11-22T20:22:38Z — Boundary sync: review-signoff

- **Boundary Type**: review-signoff
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 002
- **Task ID**: (none)
- **Auth Commit Hash**: b4f1ed19081052e7b146940dd8c0ea1d3b57f82c
- **Recorded At**: 2026-11-22T20:22:20Z

## 2026-11-22T20:40:08Z — Boundary sync: retro

- **Boundary Type**: retro
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 002
- **Task ID**: (none)
- **Auth Commit Hash**: 791ef7ed2992952bf9890eec9cadef7c662060ec
- **Recorded At**: 2026-11-22T20:39:50Z

## 2026-11-22T20:51:44Z — Boundary sync: iteration-closeout

- **Boundary Type**: iteration-closeout
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 002
- **Task ID**: (none)
- **Auth Commit Hash**: b77c2c5c49ba3b43fe5ab837a0f150bb444253d6
- **Recorded At**: 2026-11-22T20:51:26Z

## 2026-11-23T01:42:30Z — Boundary sync warning: plan

- **Boundary Type**: plan
- **Latest Recorded Boundary**: iteration-closeout
- **Recorded At**: 2026-11-23T01:42:30Z
- **Warning**: Expected next boundary 'feature-closeout' but received 'plan'.

## 2026-11-23T01:42:48Z — Boundary sync: plan

- **Boundary Type**: plan
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 003
- **Task ID**: (none)
- **Auth Commit Hash**: fa3b36610e35796bad9ab41b602186940e83923d
- **Recorded At**: 2026-11-23T01:42:30Z

## 2026-11-23T01:52:24Z — Boundary sync: tasks

- **Boundary Type**: tasks
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 003
- **Task ID**: (none)
- **Auth Commit Hash**: 471a391d9d32307eaa54906a389ecaba74956bff
- **Recorded At**: 2026-11-23T01:52:06Z

## 2026-11-23T03:27:40Z — Boundary sync: before-implement

- **Boundary Type**: before-implement
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 003
- **Task ID**: (none)
- **Auth Commit Hash**: 502377778d78aa99c3b31571df552782a480a223
- **Recorded At**: 2026-11-23T03:27:21Z

## 2026-11-23T03:28:06Z — Boundary enforcement: before-implement

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: before-implement
- **Current Boundary**: tasks
- **Requested Boundary**: before-implement
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched tasks -> before-implement.

## Iteration 003 release rework decision

Alon, 2026-11-30T21:27:22.086Z

> From the Specrew reviewer session, pasted by Alon. These are my decisions.
>
> 1. Findings. Fix in iteration 003: 1 (clip staging race), 2 (event-rule form limit and errors), 3 (wrong
>    denial, missing audit entry, quota charge), 4 (silently discarded delivery on a failed lookup), 5 (per-
>    client stream bound), 6 (by the policy in item 2), and the attribution half of 9 (owner playback told
>    apart from a receiver download). Defer to iteration 004: 7 (measure first), 8 (establish the valid
>    destinations first), and the quota-separation half of 9. Write each deferral into the 004 seed with its
>    condition.
>
> 2. T067 policy: the middle option. The requester needs read access to the household; the receiver needs my
>    approval for that camera. Test both refusals: a requester without household read access is refused and
>    learns nothing about the item, neither that it exists nor its capture time; a receiver without camera
>    approval cannot download.
>
> 3. V02 field checks move to iteration 004 as open field acceptance, each with its original pass condition.
>    V02 stays blocked in 003 with that destination recorded. Start now what only needs time: record the start
>    of the seven-day soak, and record November's actual Azure charges when the invoice closes, with the days
>    in service.
>
> 4. V01: write the four tests as you listed them, and rerun and cite the signature tests.
>
> 5. Before you start, tell me the size of this rework in hours.
>
> 6. Order: record these decisions with my words and the time. Then each fix test-first, the failing test
>    committed before its fix. Full test run, secret scan, then push the feature branch; I allow pushes of
>    001-ring-mcp-bridge for this rework until the sign-off. No push to main, no pull request, and NO
>    deployment to production without my word.
>
> 7. Then a fresh review round on the changed code. If its preflight fails, stop and send me the full output.
>    Only after a review that covers the fixes does the sign-off sync resume.
>
> 8. Correct any record that still says the bridge is ready for normal use. Until the fixes are deployed it is
>    in monitored use, and the catch-up test with the real ChatGPT and Claude clients stays open for me to
>    schedule.

## 2026-12-02T09:38:53Z — Boundary sync: review-signoff

- **Boundary Type**: review-signoff
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 003
- **Task ID**: (none)
- **Auth Commit Hash**: 15ea65acdbd1a44251f57c78fc2367dfc4fa568e
- **Recorded At**: 2026-12-02T09:38:35Z

## 2026-12-02T11:17:12Z — Boundary sync: retro

- **Boundary Type**: retro
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 003
- **Task ID**: (none)
- **Auth Commit Hash**: 5d4b40ac934684f6550bf8df7168ed4e514ad460
- **Recorded At**: 2026-12-02T11:16:53Z

## 2026-12-02T15:46:24Z — Boundary sync: iteration-closeout

- **Boundary Type**: iteration-closeout
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 003
- **Task ID**: (none)
- **Auth Commit Hash**: 05dbccced5d14d0e362a17ee2eda85aea74a1eff
- **Recorded At**: 2026-12-02T15:46:02Z

## 2026-12-03T23:07:01Z — Boundary sync warning: specify

- **Boundary Type**: specify
- **Latest Recorded Boundary**: iteration-closeout
- **Recorded At**: 2026-12-03T23:07:01Z
- **Warning**: Expected next boundary 'feature-closeout' but received 'specify'.

## 2026-12-03T23:07:02Z — Boundary sync: specify

- **Boundary Type**: specify
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 004
- **Task ID**: (none)
- **Auth Commit Hash**: c4ccf1ae67e7263786c312bf4b338286cf2e66d0
- **Recorded At**: 2026-12-03T23:07:01Z

## 2026-12-06T17:24:26Z — Boundary sync warning: plan

- **Boundary Type**: plan
- **Latest Recorded Boundary**: specify
- **Recorded At**: 2026-12-06T17:24:26Z
- **Warning**: Expected next boundary 'clarify' but received 'plan'.

## 2026-12-06T17:24:45Z — Boundary sync: plan

- **Boundary Type**: plan
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 004
- **Task ID**: (none)
- **Auth Commit Hash**: db58f5a82efd5e34660a39343471667547bd329d
- **Recorded At**: 2026-12-06T17:24:26Z

## 2026-12-06T22:00:46Z — Boundary sync: tasks

- **Boundary Type**: tasks
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 004
- **Task ID**: (none)
- **Auth Commit Hash**: 98fd5349aa89d5ed9834d2f26de5ffb3df3ff8bd
- **Recorded At**: 2026-12-06T22:00:26Z

## 2026-12-07T15:34:29Z — Boundary sync: before-implement

- **Boundary Type**: before-implement
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 004
- **Task ID**: (none)
- **Auth Commit Hash**: f17dc5926c146e1d6d54b9b0660854832177b72a
- **Recorded At**: 2026-12-07T15:34:09Z

## 2026-12-22T01:12:07Z — Boundary sync: review-signoff

- **Boundary Type**: review-signoff
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 004
- **Task ID**: (none)
- **Auth Commit Hash**: 088e1df9d871f2a96b1827578d01a602af9335bc
- **Recorded At**: 2026-12-22T01:11:47Z

## 2026-12-26T00:27:45Z — Boundary sync: retro

- **Boundary Type**: retro
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 004
- **Task ID**: (none)
- **Auth Commit Hash**: 23c3f2fbbae9d59b3c237e71acae98a8832b389c
- **Recorded At**: 2026-12-26T00:27:25Z

## 2026-12-26T00:34:59Z — Boundary sync: iteration-closeout

- **Boundary Type**: iteration-closeout
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 004
- **Task ID**: (none)
- **Auth Commit Hash**: 51db0bd112a5916354b8ba3eea5c741b8c05638e
- **Recorded At**: 2026-12-26T00:34:58Z

## 2026-12-26T11:58:36Z — Deferred hardening operational-resilience-concerns to iteration 005 (typed by the human)

- **Decision ID**: defer-hardening-operational-resilience-concerns-6002fd90
- **Type**: defer
- **Affected Requirement**: (none)
- **Affected Iteration**: specs\001-ring-mcp-bridge\iterations\004
- **Approving Human**: the human, by typed line
- **Recorded At**: 2026-12-26T11:58:36Z
- **Next Action**: deferred to iteration 005
- **Rationale**: the human typed this deferral; Specrew wrote this entry from the captured line.
- **Deferred Item**: hardening operational-resilience-concerns
- **Destination**: iteration 005
- **Authorization Ref**: typed-item-deferral:6002fd909e29e6eb170b2caead9eabe9
- **Authorization Fact**: .specrew/authority/item-deferrals/6002fd909e29e6eb.json
- **Authorization Text**:
> defer hardening operational-resilience-concerns to iteration 005

## 2026-12-26T12:23:15Z — Boundary sync warning: iteration-closeout

- **Boundary Type**: iteration-closeout
- **Latest Recorded Boundary**: iteration-closeout
- **Recorded At**: 2026-12-26T12:23:15Z
- **Warning**: Expected next boundary 'feature-closeout' but received 'iteration-closeout'.

## 2026-12-26T12:23:37Z — Boundary sync: iteration-closeout

- **Boundary Type**: iteration-closeout
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 004
- **Task ID**: (none)
- **Auth Commit Hash**: 37237bf595429b716ff4a52899aa9ac3ef4499e7
- **Recorded At**: 2026-12-26T12:23:15Z

## 2026-12-26T20:02:00Z — Boundary sync warning: iteration-closeout

- **Boundary Type**: iteration-closeout
- **Latest Recorded Boundary**: iteration-closeout
- **Recorded At**: 2026-12-26T20:02:00Z
- **Warning**: Expected next boundary 'feature-closeout' but received 'iteration-closeout'.

## 2026-12-26T20:02:20Z — Boundary sync: iteration-closeout

- **Boundary Type**: iteration-closeout
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 004
- **Task ID**: (none)
- **Auth Commit Hash**: 94fdd13721243bec0da6d133a267213435f1f6da
- **Recorded At**: 2026-12-26T20:02:00Z

## 2026-12-26T20:20:11Z — Boundary enforcement: feature-closeout

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: feature-closeout
- **Current Boundary**: iteration-closeout
- **Requested Boundary**: feature-closeout
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched iteration-closeout -> feature-closeout.

## Iteration 005 roles and scope decision

Alon, 2026-12-28, in the Claude session. The questions were numbered 1 to 5 and the owner answered each one.

1. Push `001-ring-mcp-bridge`, without a PR, merge or deployment: "yes".
2. Move the 15 uncommitted specification files to the owner's local backup folder: "yes".
3. Claude implements iteration 005 and Codex reviews it: "yes".
4. Add the paired-camera case to the 005 plan: "yes".
5. The six image-quality points, proposed only if recovery passes first:

> I'd like to have it, since it will solve the KnownFaces issue, so if we can; I ratther have it done

The answers approve no lifecycle boundary.

## 2026-12-27T23:55:20Z — Boundary enforcement: plan

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: plan
- **Current Boundary**: clarify
- **Requested Boundary**: plan
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched clarify -> plan.

## 2026-12-27T23:55:20Z — Boundary enforcement: plan

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: plan
- **Current Boundary**: iteration-closeout
- **Requested Boundary**: plan
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched iteration-closeout -> plan.

## 2026-12-27T23:56:25Z — Boundary sync warning: plan

- **Boundary Type**: plan
- **Latest Recorded Boundary**: iteration-closeout
- **Recorded At**: 2026-12-27T23:56:25Z
- **Warning**: Expected next boundary 'feature-closeout' but received 'plan'.

## 2026-12-27T23:56:49Z — Boundary sync: plan

- **Boundary Type**: plan
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 005
- **Task ID**: (none)
- **Auth Commit Hash**: e95d2eca41aa261d4b302dc2bff3c6cce837f540
- **Recorded At**: 2026-12-27T23:56:25Z

## Iteration 005 growth decision

Alon, 2026-12-28, in the Claude session, answering whether to move the image work to iteration 006 or extend 005 if recovery needs more than its 22 points:

> extend iteration 005

The new point total goes to the owner before the iteration exceeds 42.

## 2026-12-28T00:11:56Z — Boundary sync: tasks

- **Boundary Type**: tasks
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 005
- **Task ID**: (none)
- **Auth Commit Hash**: 42ac98012b62807e44c1553dd91e17b2ab0618a2
- **Recorded At**: 2026-12-28T00:11:34Z

## Iteration 005 scope and capacity decision

Alon, 2026-12-28, in the Claude session, choosing between A (reduced scope, 53 points) and B (full scope, 65 points):

> A

A leaves out two parts: sending an exact press time after a press was recovered with an estimated one, and live alerts and saved reader positions in all-in-one mode. The project limit changes from 42 to 53 points. The six existing defects from Codex run `run-20261228-005145139-fd4c28e4` go to the next iteration.

## 2026-12-28T02:01:10Z — Constraint change detected: capacity_per_iteration

- **Change Key**: constraint-fafe2fc4c3634315821e
- **Boundary Attempt**: before-implement
- **Artifact**: .specrew/iteration-config.yml
- **Previous Value**: 42
- **Current Value**: 53
- **Previous Auth Commit**: 42ac98012b62807e44c1553dd91e17b2ab0618a2
- **Current Auth Commit**: 1655f674d9a91cd9cc75a1ad782f40f7667c0bfd
- **Authority**: This record makes the edit visible; it does not authorize the change.

## 2026-12-28T02:01:35Z — Boundary sync: before-implement

- **Boundary Type**: before-implement
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 005
- **Task ID**: (none)
- **Auth Commit Hash**: 1655f674d9a91cd9cc75a1ad782f40f7667c0bfd
- **Recorded At**: 2026-12-28T02:01:12Z

## 2026-12-28T11:28:16Z — Boundary enforcement: before-implement

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: before-implement
- **Current Boundary**: tasks
- **Requested Boundary**: before-implement
- **Enforcement Action**: authorized
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: Persisted authorization matched the requested boundary.

## Iteration 005 capacity raised to 57

Alon, 2026-12-28, in the Claude session:

> approved for before-implement

The packet stated that this approval also raises the total from 53 to 57 points. The extra 4 points are all in R02, from the estimate by Codex. The scope is unchanged.

## Iteration 005 raised to 66 points, with a third review

Alon, 2026-12-28, in the Claude session, sending a prepared answer:

> Approved: 66 points and one additional independent Codex review on the exact final pushed commit.

The answer allows reading the bridge's Azure logs and stored event history to match the receipt rows, without changes or new charges. It treats the rows as evidence of delay, not of complete delivery. It asks for findings before any deployment and authorizes no production change.

## Iteration 005 raised to 77 points, with a fourth review

Alon, 2026-12-28, in the Claude session:

> OK, fix all

The question was: "Do you approve raising iteration 005 to 77 points to fix all 13 open items, followed by one more independent Codex review on the final pushed commit, still with no deployment?" The 13 items are the 10 new findings of the third review and its three incomplete corrections. The five deferred defects stay in the next iteration.

## Iteration 005 raised to 83 points, with a fifth review

Alon, 2026-12-28, in the Claude session:

> OK, fix them

The question was: "Do you approve raising iteration 005 to 83 points to fix the seven problems in the table, moving the other four to the next iteration, accepting the two history limits, and then running one more Codex review on the final pushed commit under that stopping rule, still with no deployment?"

- **Fixed now**: `c1e4b50b`, `632de64b`, `ad0cb43f`, `34957115`, `b5de4b7a`, `af674cdb` and `9bd56a78`.
- **Next iteration**: `fe5e7be2`, `6e29a6ab`, `73c5df88` and `809c0789`, beside the older deferred defects.
- **Accepted limits**: `27d82355` and `460be75e`.
- **Stopping rule**: after this review, only a problem that loses or duplicates an alert, or exposes private data, blocks sign-off. The rest goes to the next iteration.

## Iteration 005 raised to 89 points, with a sixth review

Alon, 2026-12-29, in the Claude session:

> Yes, fix

The question was: "Do you approve raising iteration 005 to 89 points to fix problems 1 to 6, moving problem 7 to the next iteration, and then running one more Codex review on the final pushed commit under the same stopping rule, still with no deployment?"

- **Fixed now**: `af87ac36`, `2ecbe1a6`, `59a5b8cf`, `8ab0299b`, `cf614525` and `6b5f8541`.
- **Next iteration**: `de275657`, beside the other deferred defects.

## Iteration 005 raised to 95 points, with a seventh review and a narrower stopping rule

Alon, 2026-12-29, in the Claude session:

> yes

The question was: "Do you approve raising iteration 005 to 95 points to fix problems 1 to 6, moving problem 7 to the next iteration, and running one more Codex review on the final pushed commit under this narrower rule, still with no deployment?"

- **Fixed now**: `d5123b45`, `9603ceb0`, `72b4bd2b`, `b9eb07c4`, `28ccc1c5` and `79c53491`.
- **Next iteration**: `9eb04040`, beside the other deferred defects.
- **Stopping rule**: after this review, a new problem blocks sign-off only if it makes things worse than the version in use: it exposes private data, duplicates an alert, or loses one that the version in use would deliver. The rest goes to the next iteration.

## Iteration 005 raised to 98 points, with an eighth review under the same rule

Alon, 2026-12-29, in the Claude session:

> yes

The question was: "Do you approve raising iteration 005 to 98 points to fix problems 1 to 3, moving the other seven to the next iteration, and running one more Codex review on the final pushed commit under the same narrower rule, still with no deployment?"

- **Fixed now**: `0d9f74ca`, `383d31ec` and `b13938b0`.
- **Next iteration**: `60284823`, `bbe80d39`, `a4b778bf`, `564273a4`, `37ff66b6`, `b77d7459` and `35d4cb71`, beside the other deferred defects.
- **Still needed**: both rounds of the review allowance are used, so the eighth review waits for the owner's typed reset.

## A rare loss after an outage and a change of settings is accepted

Alon, 2026-12-29, in the Claude session:

> 1. Yes, no warrty about this rare case

The question was: "Do you accept that the new version can miss an event in this rare case, as a known limit of iteration 005?"

- **The case**: after an outage or an incomplete read, the pairing or the rules of an unpaired camera change before the home has picked up an event. The version in use can still find that event, and the new one does not go back for it.
- **Measured**: 9 of 1200 simulated events, with far more outages and changes than in normal use. The new version found 68 events that the version in use missed. Without a change of settings it lost none.
- **Still needed**: the owner's typed reset for the eighth review.

## Iteration 005 raised to 104 points, with a ninth review under the same rule

Alon, 2026-12-29, in the Claude session:

> yes

The question was: "Do you approve raising iteration 005 to 104 points to fix these four problems and document the upgrade limit, moving `9fab76a6` and the `0baf86ad` fix to iteration 006, and running one more Codex review on the final pushed commit under the same rule, still with no deployment?"

- **Fixed now**: `ebb41b03`, `86bc21f8`, `8b592c58` and `99f4d458`.
- **Documented now**: after going back to the version in use, do not upgrade again with this build (`0baf86ad`). Its fix goes to the next iteration, and so does `9fab76a6`.
- **The accepted rare loss**: the figure of 9 in 1200 came from a simulation that was too narrow. A harder one found 43 losses in 573 events with the version that was reviewed. The corrected version lost none of 958, so it no longer needs that acceptance.

## Iteration 005 raised to 108 points, with a tenth review under the same rule

Alon, 2026-12-30, in the Claude session:

> yes

The question was: "Do you approve raising iteration 005 to 108 points to fix `8b592c58`, `65b6e1d5` and `e5ea7cc4`, moving `984ce8b1` and `bd546640` to iteration 006, and running one more Codex review on the final pushed commit under the same rule, still with no deployment?"

- **Fixed now**: `8b592c58`, `65b6e1d5` and `e5ea7cc4`.
- **Next iteration**: `984ce8b1`, two summaries instead of one after outages close together, and `bd546640`, a gap between Ring's two histories that the version in use has as well.
- **Separate approval for the review**: the owner then wrote "approved for allowance reset". Specrew needs it, because its two review rounds were used.

## Iteration 005 raised to 112 points, with an eleventh review under the same rule

Alon, 2026-12-30, in the Claude session:

> OK, fix

The question was: "Do you approve raising iteration 005 to 112 points to fix `8b592c58`, `d890695c`, `bda3af2c` and `e5ea7cc4`, moving `5248c61c` and `ddae6faf` to iteration 006, and running one more Codex review on the final pushed commit under the same rule, still with no deployment?"

- **Fixed now**: `8b592c58`, `d890695c`, `bda3af2c` and `e5ea7cc4`. The question counted a silenced press that comes back as blocking, although the rule does not name it.
- **Next iteration**: `5248c61c`, no report for a damaged history entry, and `ddae6faf`, an outage test that checks less than the evidence claimed. The documents that claimed more are corrected now.
- **Still needed for the review**: the owner's separate approval to reset the review allowance.

## A rare double announcement is accepted for iteration 005

Alon, 2026-12-31, in the Claude session:

> yes

The question was: "Do you accept this rare double announcement as a known limit for iteration 005?"

- **The limit**: the callback of a press at a paired doorbell is lost, and the official history tells the press late. Within about an hour the pairing is removed from the home's settings and the home is restarted. The community history then tells the press again. `77cf043` tells it once.
- **How often**: once in 8,320 simulated presses.
- **Why it is accepted**: the owner's rule counts a new duplicate as blocking, so it needed this decision. It takes a change of the settings by the owner. The two histories share no ID, and matching by time could hide a real second press.

## Iteration 005 raised to 113 points, with a twelfth review of the known defects only

Alon, 2026-12-31, in the Claude session:

> 1. yes
> 2. Yes
> 3. Yes
> 4. Yes, but ask the reviewer just to review the known bugs and fixes, not to look for new issues, unless something is totaly broken

The four points were: fix `b78eca44` now, 113 points in total; accept what remains of `8b592c58` and `e5ea7cc4` as known limits; move the other five findings to iteration 006 and correct the two-day statement in the documents now; run one more Codex review on the final commit. The question ended with "still with no deployment".

- **Fixed now**: `b78eca44`.
- **Accepted limit `8b592c58`**: one press can be told twice when a database write fails just as the home starts without a pairing, the home stops within a minute after it told a press, and the pairing is then restored.
- **Accepted limit `e5ea7cc4`**: a push that comes more than 15 minutes after its press can find the press already told as a late event.
- **Next iteration**: `0659312b`, `acff91f5`, `70296b43`, `10b442a3` and `4408593e`.
- **Scope of the review**: the known defects and their corrections. A new problem counts only if something is completely broken.

## 2026-12-31T12:54:27Z — Deferred requirement SC-002 to iteration 006 (typed by the human)

- **Decision ID**: defer-requirement-sc-002-aac626ab
- **Type**: defer
- **Affected Requirement**: SC-002
- **Affected Iteration**: specs\001-ring-mcp-bridge\iterations\005
- **Approving Human**: the human, by typed line
- **Recorded At**: 2026-12-31T12:54:27Z
- **Next Action**: deferred to iteration 006
- **Rationale**: the human typed this deferral; Specrew wrote this entry from the captured line.
- **Deferred Item**: requirement SC-002
- **Destination**: iteration 006
- **Authorization Ref**: typed-item-deferral:aac626abe8c119d72d08b0fcbb0a7473
- **Authorization Fact**: .specrew/authority/item-deferrals/aac626abe8c119d7.json
- **Authorization Text**:
> defer requirement SC-002 to iteration 006

## 2026-12-31T12:57:26Z — Deferred requirement SC-001 to iteration 006 (typed by the human)

- **Decision ID**: defer-requirement-sc-001-d39f0b75
- **Type**: defer
- **Affected Requirement**: SC-001
- **Affected Iteration**: specs\001-ring-mcp-bridge\iterations\005
- **Approving Human**: the human, by typed line
- **Recorded At**: 2026-12-31T12:57:26Z
- **Next Action**: deferred to iteration 006
- **Rationale**: the human typed this deferral when every task that traces SC-001 was done, so what is deferred is a gap in the requirement and not open work; Specrew wrote this entry from the captured line.
- **Deferred Item**: requirement SC-001
- **Destination**: iteration 006
- **Authorization Ref**: typed-item-deferral:d39f0b75ecc752e6bfb402e1ca40f6cc
- **Authorization Fact**: .specrew/authority/item-deferrals/d39f0b75ecc752e6.json
- **Authorization Text**:
> defer requirement SC-001 to iteration 006

## 2026-12-31T13:01:13Z — Boundary enforcement: review-signoff

- **Feature**: 001-ring-mcp-bridge
- **Boundary Type**: review-signoff
- **Current Boundary**: before-implement
- **Requested Boundary**: review-signoff
- **Enforcement Action**: blocked
- **Launch Mode**: (none)
- **Agent Response Snippet**: (none)
- **Reason**: No persisted authorization matched before-implement -> review-signoff.

## 2026-12-31T13:02:57Z — Deferred requirement FR-043 to iteration 006 (typed by the human)

- **Decision ID**: defer-requirement-fr-043-4f15e45d
- **Type**: defer
- **Affected Requirement**: FR-043
- **Affected Iteration**: specs\001-ring-mcp-bridge\iterations\005
- **Approving Human**: the human, by typed line
- **Recorded At**: 2026-12-31T13:02:57Z
- **Next Action**: deferred to iteration 006
- **Rationale**: the human typed this deferral when every task that traces FR-043 was done, so what is deferred is a gap in the requirement and not open work; Specrew wrote this entry from the captured line.
- **Deferred Item**: requirement FR-043
- **Destination**: iteration 006
- **Authorization Ref**: typed-item-deferral:4f15e45dcc16c98999aaa22b19f07fb7
- **Authorization Fact**: .specrew/authority/item-deferrals/4f15e45dcc16c989.json
- **Authorization Text**:
> defer requirement FR-043 to iteration 006

## 2026-12-31T13:07:46Z — Constraint change detected: capacity_per_iteration

- **Change Key**: constraint-a7690b61decb7b76f20f
- **Boundary Attempt**: review-signoff
- **Artifact**: .specrew/iteration-config.yml
- **Previous Value**: 53
- **Current Value**: 113
- **Previous Auth Commit**: 1655f674d9a91cd9cc75a1ad782f40f7667c0bfd
- **Current Auth Commit**: 3b77fe333b716ec6fc7921136342004fe6d6118e
- **Authority**: This record makes the edit visible; it does not authorize the change.

## 2026-12-31T13:08:36Z — Boundary sync: review-signoff

- **Boundary Type**: review-signoff
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 005
- **Task ID**: (none)
- **Auth Commit Hash**: 3b77fe333b716ec6fc7921136342004fe6d6118e
- **Recorded At**: 2026-12-31T13:08:14Z

## 2026-12-31T13:31:20Z — Boundary sync: retro

- **Boundary Type**: retro
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 005
- **Task ID**: (none)
- **Auth Commit Hash**: 1bea22ed8945eae449c226300afd6b6a2bea08b7
- **Recorded At**: 2026-12-31T13:30:57Z

## 2026-12-31T15:11:19Z — Boundary sync: iteration-closeout

- **Boundary Type**: iteration-closeout
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 005
- **Task ID**: (none)
- **Auth Commit Hash**: 0aca2cd013bd70e9bd8e91bb48551a5dd7280ae4
- **Recorded At**: 2026-12-31T15:10:57Z

## 2026-12-31T16:35:51Z — Constraint change detected: capacity_per_iteration

- **Change Key**: constraint-db959998e271e56c9290
- **Boundary Attempt**: plan
- **Artifact**: .specrew/iteration-config.yml
- **Previous Value**: 113
- **Current Value**: 42
- **Previous Auth Commit**: 0aca2cd013bd70e9bd8e91bb48551a5dd7280ae4
- **Current Auth Commit**: 61dd08c341f8826d2fa0a5cd49e18fb5bd1d1723
- **Authority**: This record makes the edit visible; it does not authorize the change.

## 2026-12-31T16:35:52Z — Boundary sync warning: plan

- **Boundary Type**: plan
- **Latest Recorded Boundary**: iteration-closeout
- **Recorded At**: 2026-12-31T16:35:52Z
- **Warning**: Expected next boundary 'feature-closeout' but received 'plan'.

## 2026-12-31T16:36:15Z — Boundary sync: plan

- **Boundary Type**: plan
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 006
- **Task ID**: (none)
- **Auth Commit Hash**: 61dd08c341f8826d2fa0a5cd49e18fb5bd1d1723
- **Recorded At**: 2026-12-31T16:35:52Z

## 2026-12-31T17:21:57Z — Boundary sync: tasks

- **Boundary Type**: tasks
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 006
- **Task ID**: (none)
- **Auth Commit Hash**: f0430f665215bdbc68d3672fd65656c04bff78f9
- **Recorded At**: 2026-12-31T17:21:24Z

## 2026-12-31T18:49:52Z — Constraint change detected: capacity_per_iteration

- **Change Key**: constraint-187c62f14f62c7d0fa88
- **Boundary Attempt**: before-implement
- **Artifact**: .specrew/iteration-config.yml
- **Previous Value**: 42
- **Current Value**: 46
- **Previous Auth Commit**: f0430f665215bdbc68d3672fd65656c04bff78f9
- **Current Auth Commit**: c2c440460f9a6e2d62efc606dc2e6c31042f58ed
- **Authority**: This record makes the edit visible; it does not authorize the change.

## 2026-12-31T18:50:18Z — Boundary sync: before-implement

- **Boundary Type**: before-implement
- **Feature Ref**: 001-ring-mcp-bridge
- **Iteration Number**: 006
- **Task ID**: (none)
- **Auth Commit Hash**: c2c440460f9a6e2d62efc606dc2e6c31042f58ed
- **Recorded At**: 2026-12-31T18:49:53Z

## 2027-01-02T20:10:41Z — Deferred finding finding-8a2e1c82f7a5a4fb to iteration 007 (typed at the review stop)

- **Decision ID**: defer-finding-finding-8a2e1c82f7a5a4fb-a87d3ffc
- **Type**: defer
- **Affected Requirement**: (none)
- **Affected Iteration**: specs\001-ring-mcp-bridge\iterations\006
- **Approving Human**: the human, by typed line
- **Recorded At**: 2027-01-02T20:10:41Z
- **Next Action**: deferred to iteration 007
- **Rationale**: the human typed this deferral at the review stop; Specrew wrote this entry from the captured line.
- **Deferred Item**: finding finding-8a2e1c82f7a5a4fb
- **Destination**: iteration 007
- **Authorization Ref**: typed-stop-answer:a87d3ffc2b933af2e97d785848bec92b
- **Authorization Fact**: .specrew/review/stop-answer/run-crew-6dccffdc1d1b9890f6d9/defer-a87d3ffc2b933af2.json
- **Authorization Text**:
> defer finding finding-8a2e1c82f7a5a4fb to iteration 007

## 2027-01-02T20:10:41Z — Deferred finding finding-d3de856d494637dd to iteration 007 (typed at the review stop)

- **Decision ID**: defer-finding-finding-d3de856d494637dd-c05bdc9b
- **Type**: defer
- **Affected Requirement**: (none)
- **Affected Iteration**: specs\001-ring-mcp-bridge\iterations\006
- **Approving Human**: the human, by typed line
- **Recorded At**: 2027-01-02T20:10:41Z
- **Next Action**: deferred to iteration 007
- **Rationale**: the human typed this deferral at the review stop; Specrew wrote this entry from the captured line.
- **Deferred Item**: finding finding-d3de856d494637dd
- **Destination**: iteration 007
- **Authorization Ref**: typed-stop-answer:c05bdc9be6537c0c86aa55216e21611f
- **Authorization Fact**: .specrew/review/stop-answer/run-crew-6dccffdc1d1b9890f6d9/defer-c05bdc9be6537c0c.json
- **Authorization Text**:
> defer finding finding-d3de856d494637dd to iteration 007

## 2027-01-02T20:10:41Z — Deferred finding finding-41d4d8ee0e439446 to iteration 007 (typed at the review stop)

- **Decision ID**: defer-finding-finding-41d4d8ee0e439446-8d71c5ff
- **Type**: defer
- **Affected Requirement**: (none)
- **Affected Iteration**: specs\001-ring-mcp-bridge\iterations\006
- **Approving Human**: the human, by typed line
- **Recorded At**: 2027-01-02T20:10:41Z
- **Next Action**: deferred to iteration 007
- **Rationale**: the human typed this deferral at the review stop; Specrew wrote this entry from the captured line.
- **Deferred Item**: finding finding-41d4d8ee0e439446
- **Destination**: iteration 007
- **Authorization Ref**: typed-stop-answer:8d71c5ff94e936a9bfed4269cc4304dc
- **Authorization Fact**: .specrew/review/stop-answer/run-crew-6dccffdc1d1b9890f6d9/defer-8d71c5ff94e936a9.json
- **Authorization Text**:
> defer finding finding-41d4d8ee0e439446 to iteration 007
