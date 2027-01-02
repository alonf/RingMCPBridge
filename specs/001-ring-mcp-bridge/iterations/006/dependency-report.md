# Dependency Report: Iteration 006

**Schema**: v1
**Reviewed**: 2027-01-02
**Baseline Ref**: 408cbf1758016a15c371ccec6147bc47cb5eaac3

The scaffold warned that 10 completed tasks stand against 68 changed files. Git confirms the 68 files since `408cbf1`, and all are committed. They include tests and documents. The task column comes from broad folder patterns and is only a hint.

---

## Dependency Delta

| Ecosystem | Package | Prior Version | New Version | Change Type | License | Owning Task |
| --------- | ------- | ------------- | ----------- | ----------- | ------- | ----------- |
| npm | `ws` | 8.23.1 | 8.23.4 | upgraded | MIT | D01 |
| npm | `tar` | 8.0.5 | 8.2.3 | upgraded, not direct | BlueOak-1.0.0 | D01 |

Nothing else changed in `package-lock.json`. Compared with `77cf043`, the release also has the changes of iteration 004, which its [report](../004/dependency-report.md) lists.

## New-to-Project

- none

## Vulnerability Scan

- status: scanned
- tool: npm audit on `package-lock.json`, 2 January 2027
- production: 2 low, nothing higher
- all packages: 15 moderate, 2 low, nothing higher

The scaffold counted 2 high or critical findings. That is wrong, the scan shows none. The two high reports of iteration 005, for `ws` and `tar`, are gone.

| Package | Version | Severity | Advisory | Fixed in | How the bridge has it |
| --- | --- | --- | --- | --- | --- |
| `hono` | 4.13.16 | low | [GHSA-fchq-xxfc-3c5m](https://github.com/advisories/GHSA-fchq-xxfc-3c5m) | 4.13.26 | Direct. The advisory is about AWS Lambda |
| `koa` | 3.2.1 | low | [GHSA-hmmp-q352-cg4j](https://github.com/advisories/GHSA-hmmp-q352-cg4j) | later than 3.3.0 | Not direct |

The 15 moderate reports are in development tools. All updates are in the [007 seed](../../iteration-007-seed.md#dependency-updates).

## Transitive Surface

- 533 packages, the same number as at the start of the iteration
