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

## Evidence still required

The [verification matrix](../plan.md#traceability-summary) defines the required controls, separate reader evidence and field limits. The [004 observations](../../004/quality/quality-evidence.md) include a failed recovery test and incomplete timing evidence. The empty findings inventory is an initial scaffold. The review timestamp above is the scaffold timestamp, and independent review is outstanding.
