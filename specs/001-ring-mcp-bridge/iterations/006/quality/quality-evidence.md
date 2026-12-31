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
- The two expected failures are known findings: `a81967df`, which A01 fixes, and `ca9a6025`, which waits for iteration 008.
- The arm64 image has not been built here. The deployment workflow builds it.
