# Quality Evidence: Iteration 006

**Profile Ref**: `quality-profile.custom-composition.v1`
**Preset Refs**: None. Bounded custom composition.
**Findings Ref**: `specs/001-ring-mcp-bridge/iterations/006/quality/mechanical-findings.json`
**Reviewed By**: Reviewer (pending)
**Reviewed At**: 2026-12-31T16:19:17Z

## Gate Matrix

| Gate | Requirement | Evidence Source | Status | Exception |
| --- | --- | --- | --- | --- |
| `dead-field` | mechanical quality bar, unused-state hygiene | `specs/001-ring-mcp-bridge/iterations/006/quality/mechanical-findings.json` | `planned` | `—` |
| `anti-pattern` | mechanical quality bar, deterministic anti-pattern scan | `specs/001-ring-mcp-bridge/iterations/006/quality/mechanical-findings.json` | `planned` | `—` |
| `test-integrity` | mechanical quality bar, assertion-driven tests | `specs/001-ring-mcp-bridge/iterations/006/quality/mechanical-findings.json` | `planned` | `—` |
| `stack-tooling-evidence` | stack tooling evidence | `specs/001-ring-mcp-bridge/iterations/006/quality/quality-evidence.md` | `planned` | `—` |
| `quality-lens-review` | quality-lens review | `specs/001-ring-mcp-bridge/iterations/006/quality/quality-evidence.md` | `planned` | `—` |

## Task Evidence

### P01: check for actual effort

- `scripts/effort-gate.mjs` runs in the `lint` job. Its four tests show that it fails for a finished task without hours, and also when it finds no plan. It leaves out iterations 001 to 005, which are closed without these values.
- `.specrew/verification-plan.json` now also runs the three photo test files.

### D01: `ws` 8.23.4 and `tar` 8.2.3

Checked on `fb71c90`, on Windows with Node 24.13.0:

| Check | Result |
| --- | --- |
| Full tests with SQL Server and Azurite | 162 files: 2495 passed, 2 expected failures, 17 skipped |
| Coverage | 95.73% of lines, 88.94% of branches |
| Browser tests | 156 passed |
| Image build and smoke test (amd64) | passed |
| Audit gate, npm 11.19.1 and 11.21.3 | passed: no high or critical advisory, 15 moderate and 2 low |
| Licence gate, npm 11.19.1 and 11.21.3 | passed |
| `ws` 8.23.1 with 8.23.4, both directions, with and without compression | 56 messages from 0 bytes to 1 MiB unchanged, close code and reason intact |
| Types, ESLint, Prettier, dependency rules, published schemas | passed |

- The lock file contains `tar` 8.2.3. Only `ws` and `tar` changed in it, and `ring-client-api` stays at 15.0.0.
- The two expected failures are known findings: `a81967df`, which A01 fixed afterwards, and `ca9a6025`, which waits for iteration 008.
- The arm64 image has not been built here. The deployment workflow builds it.

### R01: restart of the event audit

- The failing tests came first (`debea93`): after the released version had run, the newer one reported damage and stopped its deletion. The fix is `955b7d8`.
- The tests use the released version's own SQL, copied from `77cf043`, on SQLite and SQL Server.
- On `955b7d8`, the full tests pass with SQL Server and Azurite: 163 files, 2551 passed, 2 expected failures, 18 skipped. Coverage is 95.77% of lines and 89.04% of branches.

| Case | Test in `audit-restart.test.ts` |
| --- | --- |
| The released version adds events, or deletes expired entries | no damage is reported, and the deletion works again |
| A second start, and a chain that only the newer version used | no further restart |
| A stop during the restart or the check | nothing is half done, and each result is recorded once |
| A second time back before the first part is checked, also with no event in between | two parts, both checked |
| A changed, emptied, removed or filled-in entry | damage is reported, also after a new start and with the archive offline, and nothing is deleted |
| A write of the released version that is still open (SQL Server) | the restart waits for it |
| A write of the released version after the restart | damage is reported. This is the known limit. |
| Another retention time, and entries from before the first upgrade | no damage is reported |
| Several restarts in 24 hours | the log line names each of them, five at most |

- `leased-links.test.ts` shows that no link is served before the restart has finished, and that a failure, a lost lease and a stop are handled.
- `recovery-batches.test.ts` shows that damage does not hold back a saved push, and that no push is sent after 24 hours.
- Not covered: a deletion of the released version that is still open during the check. The upgrade steps in the deployment report stop the released version first.

### A01: one alert for each problem

- The query returns one row for each active problem, and the alert rule splits them by `reason`. The test for `a81967df` passes without its known-failure mark.
- The tests cover each problem alone, all 21 pairs, a silent core, no data at all, and one problem that ends while another stays.
- The same query gave the same answers on a local Kusto engine in Docker for 53 cases, among them no data at all. That test runs only when `TEST_KUSTO_URL` is set, so not in the CI.
- `infra/main.bicep` and the example parameters build.
- Not proven here: that Azure opens and closes each alert on its own. V02 needs a real alert for that.
- Cost: $0.15 a month for each further problem that is reported, $1.20 at most, from the Azure price list.

### F01: a saved push waits for its household

- The failing test came first (`cd361ac`): a recovery push failed, its household was missing from one inventory, and the push ended without arriving. The fix is `08833d8`.
- "Not known now" and "may not receive pushes" are now two answers. Only the second ends a saved push.
- The household is now checked directly before every webhook and every stream write, not only before a repeated one. The released version sends the first webhook without that last check.

| Case | Test |
| --- | --- |
| Missing from one inventory, then back | `delivery.test.ts`: the push arrives once |
| Missing before the first try, and a restart in between | `delivery.test.ts`: the push stays saved and arrives once |
| Back as a household that may not receive pushes | `delivery.test.ts`: nothing is sent, and the push ends |
| Missing just before a stream is written | `delivery.test.ts`: nothing is written, and the push stays saved |
| Withdrawn for good | `delivery.test.ts` and `recovery-batches.test.ts`: nothing is sent, and the push ends after 24 hours |
| Owned, shared, and shared since the event | `push-permission.test.ts` |
| A home that is connected but has not sent its inventory yet | `push-permission.test.ts`: a saved push waits, a live event does not |

- The wait for that inventory ends after 5 minutes (DRIFT-006-01). The failing tests are in `a0e1b84`. The code review corrected from when they count, see RW.
- The restart test uses a new Delivery component, not a new process.
- A live event of a household that is not known now is still not pushed, as in the released version. It stays readable in the event log.

### F02: a saved place never moves back

- The failing tests came first (`7f01347`): two overlapping reads on SQL Server moved the place back, also for a client's first read and for a new epoch. The fix is `45b2153`.
- One SQL statement now compares and writes, the epoch first and then the place.
- `cursor-store.test.ts` runs overlapping transactions on SQL Server in both orders. SQLite runs one write at a time, so those five tests are skipped there.

### Full tests at `f0851ce`, 31 December 2026

- All 164 test files passed with SQL Server and Azurite: 2600 tests passed, 25 were skipped, and the known defect `ca9a6025` failed as expected.
- Coverage is 95.78% of lines and 89.03% of branches.
- SQL Server kept its data in memory. The run was split into three parallel parts whose coverage was merged.

### V01: rehearsal of the deployment, on `821c30a`

- The results, steps, stop limits and the way back are in the [deployment report](deployment-report.md). It is brought up to date after RW.
- H3 and H10: going back and upgrading again ran on one filled database, with fast and with slow storage. The handover between two cores, a saved push and an upgrade that stopped at schema 27 ran separately.
- **A limit was missed (DRIFT-006-02).** H10 allows 5 seconds for the first step of the restart on slow storage. It took 0.6 to 0.8 seconds with an empty cache, but 4.9 and 5.4 seconds when SQL Server also had to create its first statistics.
- **Migration 28 can fail once.** At 5 operations per second with an empty cache it passed the 15 seconds for a statement. The second start finished it.
- **One slow press after a cold start** took 28 seconds, in the released version too. It goes to the seed of iteration 007.
- `infra/README.md` now has the steps for upgrading again after going back.
- `alert-query.test.ts` now also checks a sample of the released version, on the real query engine too: 38 tests passed.

### Full tests at `5036194`, 31 December 2026

- All 164 test files passed with SQL Server and Azurite: 2602 tests passed, 25 were skipped, and the known defect `ca9a6025` failed as expected.
- Coverage is 95.78% of lines and 89.03% of branches. The 156 browser tests passed.
- After that only documents and one alert test changed.

### RV: first code review, 1 January 2027

Codex reviewed `2a77010` in run `run-20261231-223428352-3aaa1be6`, tree `48ae06bc6a24bd3c3b3719ec2523823c9f4c9216`, tag `specrew-reviewed/run-20261231-223428352-3aaa1be6`. The run is complete and current. The verdict is `findings`: 1 blocking, 5 major and 5 minor. Codex read code and ran no tests. Specrew's controller ran the seven verification commands, and all passed. An earlier start on `0e97367` ended before Codex, because a drift entry lacked a required line. It used no round.

The Implementer disputes none of the findings. Each was compared with `77cf043` by the owner's rule:

| Finding | Worse than `77cf043`? | Result |
| --- | --- | --- |
| `79ff79a8` A live press is lost when its household is missing at the last check | **Yes**, a lost alert | Fixed in RW |
| `53c44e17` A quick reconnect skips the wait for new permissions | **Yes.** The released version keeps no push for later. The new one could send a saved push about a household that is shared by now | Fixed in RW |
| `d3de856d` An unreachable archive hides damage in the current event audit | No, the released version has no such check | Iteration 007 |
| `41d4d8ee` A long check of the old section delays the restart notice | No, the same reason | Iteration 007 |
| `14113cbd` A restart notice can come twice after an outage of the core | No. It is a notice to the owner, not an alert of an event | Iteration 007 |
| `03b2469e` `/readyz` passes before the core can accept a home | No alert is lost by the wrong answer. The deployment report has a limit that covers it | Iteration 007 |
| `05e5da18` A saved push can go out some seconds after its 24 hours | No | Iteration 007 |
| `795fc24c` An expired push leaves a small entry in memory | No | Iteration 007 |
| `bd967564` The notice of automatic arming has no last household check | No, the released version has the same gap | Iteration 007 |
| `5ef2bae5`, `47ca0b60` Two errors in the steps for upgrading again | Instructions of this iteration | Corrected in `infra/README.md` |

### RW: the two corrections

- **`79ff79a8`**: the failing tests are in `4f08860`, the fix is `13d3fac`. A live event was allowed a moment before and is never offered again. So only a refusal stops its first send, not a household that is unknown or cannot be read. Every later try needs a clear permission, as in the released version. Two more tests keep that. The Implementer then found the same loss at a repeated lookup of the stream's client and of the subscription list. Its failing tests are in `1a60936`, the fix is `27cf72d`.
- **`53c44e17`**: the failing tests are in `ea6fc95`, the fix is `80d332d`. The 5 minutes now count from the first push that waits for that inventory. The tests use the real rules for a session and a heartbeat, also with the Ring session down before the reconnect. While the Ring session stays down, two debts can carry the same time, and the second push would not have waited. The failing test is in `1a60936`. Since `27cf72d` the stored inventory ends the wait.

### Full tests at `27cf72d`, 1 January 2027

- All 164 test files passed with SQL Server and Azurite: 2614 tests passed, 25 were skipped, and the known defect `ca9a6025` failed as expected.
- Coverage is 95.8% of lines and 89.07% of branches. The 156 browser tests passed.
- Mixed versions: new core with the released home, 22 passed and 2 skipped. Released core with the new home, 48 passed, 2 skipped and the 2 intended failures that the deployment report names.
- The rehearsal of the saved push gave the same result as before: refused once, left alone by the released core, sent once by the new core after the second upgrade. No press arrived twice.
- After that only documents changed.

### RV: second and last code review, 1 January 2027

Codex reviewed `31fea84` in run `run-20261231-235042424-b8abfce4`, tree `fffd6ba46035107d766026812afd5fe9da8552d6`, tag `specrew-reviewed/run-20261231-235042424-b8abfce4`. The run is complete and current. The verdict is `findings`. Codex read code and ran no tests. Specrew's controller ran the seven verification commands, and all passed. Both approved rounds are used.

Codex confirms that `79ff79a8` and `53c44e17` are settled. Four findings of the first round are still open, as planned for iteration 007. There are four new ones. The Implementer checked `0a357d40` and `e1b94c2b` by reading the code, and did not reproduce them in a test.

| Finding | Worse than `77cf043`? | Result |
| --- | --- | --- |
| `0a357d40` (blocking) A core that lost the lease and gets it back can reuse an old wait. A saved summary can then go out before the home says that the household is shared now | **Yes**, by the letter of the owner's rule | Corrected in RW, by the owner's decision |
| `e1b94c2b` (major) A core that lost the lease can go on with the retries of a saved summary that the next core has already sent | **Yes**, by the letter of the rule. Both sends carry the same event ID, which FR-010 allows | Corrected in RW, by the owner's decision |
| `de3dbf2a` (major) Damage in the event audit also raises the notice that the copy is late | No, the released version has neither notice | Iteration 007 |
| `53b5ea65` (minor) An escaped pipe in a task title gets past the check of the actual effort | No, it is a tool of this project | Iteration 007 |

Both open cases need two cores that run at the same time, and the first one must lose the lease without being stopped. The template runs one instance, so two cores overlap only while Azure replaces one. `0a357d40` also needs a summary that could not be sent and a household that became shared while its home was offline.

By the owner's rule, work on the code stopped here. On 1 January 2027 the owner chose to correct both, with one more Codex review ("approved for allowance reset").

### RW: the corrections after the second review

- **`0a357d40`**: the failing tests are in `8e49676` and `4b58666`, the fixes are `0fa45fe` and `b0ecbbf`. A wait now belongs to one owed inventory, one lease term and one connection of the home. One test runs core A, then core B, then core A again on shared data. The Implementer also found two ways to the same defect with only one core, and corrected them: a home that was offline, and a health read that ends after the inventory was stored.
- **`e1b94c2b`**: the failing tests are in `8e49676`, the fix is `0fa45fe`. A saved push belongs to the lease term in which it was offered. Before every send the core checks that this term still runs. If not, it sends nothing more and the push stays saved, also when the same core gets the lease back. A live press is not affected, because no other core offers it.
- **Recording the end of a push has no such check, on purpose.** If the receiver accepts the push just after the term ended, the core must still record it. Otherwise the next core would repeat it. The last send begins while the lease is held and ends after 5 seconds at most. Another core can take the lease 15 seconds after the hold ends. A test in `4b58666` covers it.
- **What remains**: a core can end after a receiver has accepted a summary and before that is recorded. This also holds when another receiver of the same summary still has to get it. The next core then sends it again with the same event ID. FR-010 allows that, and K12 of iteration 005 was approved with it. The released version saves no push.

### Full tests at `b0ecbbf`, 1 January 2027

- All 164 test files passed with SQL Server and Azurite: 2623 tests passed, 25 were skipped, and the known defect `ca9a6025` failed as expected.
- Coverage is 95.8% of lines and 89.08% of branches. The 156 browser tests passed.
- Mixed versions and the rehearsal of the saved push gave the same results as at `27cf72d`, with the same 2 intended failures. No press arrived twice.
- After that only documents changed.

### RV: third code review, 1 January 2027, without a result

The owner approved one more Codex review. It started on `138472c` in run `run-20270101-005608313-90e1c9ab`. After 4.5 minutes the reviewer's provider stopped it with the message "This content was flagged for possible cybersecurity risk". The run is `incomplete` and has no findings. It says nothing about the code. So Codex has not reviewed the corrections of `0a357d40` and `e1b94c2b`.

### RV: repeated code review, 1 January 2027

Run `run-20270101-105839402-825e3bd2` by Codex on commit `a7e9360`, tree `1cae73e2`. The code is the same as at `b0ecbbf`. The review is complete and valid, with findings. The tree has the tag `specrew-reviewed/run-20270101-105839402-825e3bd2`.

Codex confirms that `0a357d40` and `e1b94c2b` are settled. `d3de856d`, `41d4d8ee`, `14113cbd`, `03b2469e` and `de3dbf2a` are still open, as planned for iteration 007. There are four new findings:

| Finding | Worse than the released version? | Result |
| --- | --- | --- |
| `8a2e1c82` (blocking) A slow health read can bring back a wait that a stored inventory has ended. The wait for the next inventory is then too short | **Yes**, by the letter of the owner's rule. The released version keeps no push for later | Iteration 007, by the owner's decision |
| `af188887` (major) An event stream stays connected to a core that has lost the lease, and gets no events there | No, the released version has the same gap | Iteration 007 |
| `ec691c6f` (major) A deletion of expired entries during the audit check can report damage that does not exist | No, the released version has no such check | Iteration 007 |
| `4f9b7c53` (minor) Offering many saved summaries again delays the live events behind them | No alert is lost or sent twice. The released version has no saved summaries | Iteration 007 |

The Implementer reproduced `8a2e1c82` in a temporary test, which is not committed: the summary was allowed 301 seconds after the first wait began, and only 241 seconds after the second one should have begun. The other three were checked by reading the code.

`8a2e1c82` needs all of this together: a saved summary that could not be sent, a health read that is still open while the inventory is stored, a reconnect before the next try one minute later, no new inventory from Ring for about four minutes, and a household that became shared in that time. The summary then goes out about one minute too early. After the full 5 minutes it goes out in any case, by the approved rule.

**The owner's decision, 1 January 2027**: all open findings move to iteration 007 and stand in its [seed](../../../iteration-007-seed.md). So RW ends without another correction. The formal record of this decision belongs to the sign-off, which opens after the field evidence (V02).

### V02: field evidence, 1 and 2 January 2027

Commit `80fdfc2` runs in Azure and at home since 1 January 2027. The [deployment report](deployment-report.md) has the results of the deployment.

First day:

- The first real doorbell press went out once. The receiving service accepted it 4.8 seconds after the time that the bridge has for the press. Ring's history shows an earlier time for the same press, by about 5 seconds, and the same difference for the first press of the outage test. A recording can begin before the press, so it is not known which time is right. The bridge's own share does not depend on it. The owner confirmed that one alert arrived.
- Door sensors: opening and closing two doors reached the home's log.
- Time from the event to the accepted alert, first tries, all kinds of events: median 1.5 seconds and 95% within 8.6 seconds for 136 alerts of the new version. The released version had 2.4 and 8.7 seconds for 1982 alerts in the two weeks before.
- Five of the 136 alerts needed more than 10 seconds (3.7%, the released version had 3.2%). In all five, the event reached the home late. The bridge then needed at most 1.5 seconds.
- None of the 136 alerts needed more than 12.8 seconds. So the MEDIUM alerts among them are within the 30 seconds of SC-001.
- Ring's quicker notice came before the signed callback in 27 cases that could be matched: 2.0 seconds earlier in the median and 6.1 seconds at the 95th percentile.
- The bridge's own share, from the event at home to the accepted alert, for 71 camera events: median 0.8 seconds, 1.4 seconds at the 95th percentile, 3.4 seconds at most. These numbers are within the new limits of SC-001. They do not prove SC-001 as a whole, see the table below. The time before it had a median of 4.3 seconds, 8.7 seconds at the 95th percentile and 12.1 seconds at most.

On 2 January 2027 the owner changed SC-001, see DRIFT-006-05.

Outage test, 2 January 2027, approved by the owner:

| Step | Result |
| --- | --- |
| Core stopped for 21 minutes | Azure raised the alert 11 minutes after the stop. The core was ready 72 seconds after the start command, and the home connected at once |
| Press while the core was stopped | Found in Ring's history 2 minutes after the core was ready. An alert went out 46 seconds later |
| Home connector stopped for 4 minutes | It connected 2 seconds after its start |
| Press while the home connector was stopped | Not found by the quicker reads in the first 15 minutes. The regular read found one press without a callback about one hour after the start, and an alert went out 44 seconds later |

- The cause of the hour is not known. Ring's repeated callbacks did not arrive either, although the home was connected again.
- Ring's own history shows both presses of the test, each once. The owner read this. The owner's assistant reported one late event with exactly the time of the second press. So the press that came after an hour is the one of the test.
- After the first part, the assistant reported the recovery, 18 late events and an empty backlog. These were messages in its chat. Nobody checked whether anything was announced aloud.
- The SMS of the alert arrived 5 seconds after Azure had raised it, and a second SMS reported the end of the problem. No email arrived. Azure had run the action group for both, but it sends no alerts to an address that was never verified with its one-time code. The requests for that were in the mailbox, and the codes had expired. Later that day the owner verified the address and sent a test from the action group. The test SMS and the test email both arrived. The email was seen in the mailbox. So the email is shown with a test notification, not with a real alert.

**The owner's decision, 2 January 2027**: the supervised test and its remaining limits are accepted, and iteration 006 is to be closed. The slow recovery is a known limitation and no reason to hold the release, because `77cf043` could not recover such a press at all.

What the evidence does not show, by requirement:

| Requirement | Shown | Not shown |
| --- | --- | --- |
| SC-001 | The bridge's share for 71 camera events, within the new limits. MEDIUM within 30 seconds on the first day. One live doorbell press. The owner accepts this as enough and accepted SC-001 on 2 January 2027 | Ten live presses. Only one of the three test presses was live, the other two came late on purpose |
| SC-002 | Both presses of the outage test were recovered, and an alert went out after each recovery. The owner accepts this as enough and approved SC-002 on 2 January 2027 | That each reader can read each press exactly once. The full list of each reader against the stored events |
| FR-043 | The alert and the SMS within 15 minutes. The email with a test of the action group, after the address was verified | The email of a real alert |
| FR-042 | The catch-up after both gaps | Why the second one took an hour |

### RV: third checkpoint, 2 January 2027

Codex compared the field evidence at `f7b6c35` with its claims. It read files only and ran no tests. Its verdict is "consistent with corrections". It asked for narrower wording in three places, for the numbers behind the 27 cases, for a result on MEDIUM alerts, and for the exact checks of the readers' lists in the seed of iteration 007. All of this is corrected above and in the seed. It found nothing private in the files.
