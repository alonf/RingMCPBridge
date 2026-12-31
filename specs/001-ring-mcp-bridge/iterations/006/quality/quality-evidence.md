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
