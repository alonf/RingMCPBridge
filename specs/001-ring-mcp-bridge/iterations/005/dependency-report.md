# Dependency Report: Iteration 005

**Schema**: v1
**Reviewed**: 2026-12-31
**Baseline Ref**: 4e7a93a3ee466a0550290e57bf7eec3e11611140

The scaffold warned that 10 completed tasks stand against 168 changed files. Git confirms the 168 files from `4e7a93a` to `aaff365`, and all are committed. They include tests, documents and Specrew's own project files. The task column comes from broad folder patterns and is only a hint.

---

## Dependency Delta

| Ecosystem | Package | Prior Version | New Version | Change Type | License | Owning Task |
| --------- | ------- | ------------- | ----------- | ----------- | ------- | ----------- |
| (none) | (none) | none | none | none | unknown | (none) |

This iteration changed no package. Compared with the version in use, `77cf043`, iteration 004 changed some, and its [report](../004/dependency-report.md) lists them.

## New-to-Project

- none

## Vulnerability Scan

- status: scanned
- tool: npm audit on `package-lock.json`, 31 December 2026
- production: 2 high, 3 low, 0 critical
- all packages: 2 high, 15 moderate, 3 low, 0 critical

The scan of 28 December showed nothing high. These advisories are newer, and the packages did not change.

| Package | Version | Severity | Advisory | Fixed in | How the bridge has it |
| --- | --- | --- | --- | --- | --- |
| `ws` | 8.23.1 | high | [GHSA-rx28-c24h-x234](https://github.com/advisories/GHSA-rx28-c24h-x234), [GHSA-w7p6-25gg-jppr](https://github.com/advisories/GHSA-w7p6-25gg-jppr) | 8.23.2 | Direct, for the link between home and core |
| `tar` | 8.0.5 | high | [GHSA-q6pp-gp3x-fc7h](https://github.com/advisories/GHSA-q6pp-gp3x-fc7h), [GHSA-qxp6-2fh7-hvwj](https://github.com/advisories/GHSA-qxp6-2fh7-hvwj) and lower ones | later than 8.2.0 for all of them | Through `ring-client-api` and `ffmpeg-for-homebridge`. No import of it was found in the bridge's code |
| `ffmpeg-for-homebridge` | 2.2.2 | low | through `tar` | — | Through `ring-client-api` |
| `hono` | 4.13.16 | low | [GHSA-fchq-xxfc-3c5m](https://github.com/advisories/GHSA-fchq-xxfc-3c5m) | 4.13.26 | Direct. The advisory is about AWS Lambda |
| `koa` | 3.2.1 | low | [GHSA-hmmp-q352-cg4j](https://github.com/advisories/GHSA-hmmp-q352-cg4j) | later than 3.3.0 | Not direct |

**What follows.** Nothing is fixed in the reviewed tree. `ws` must be updated and tested before any deployment. The audit gate of the CI fails on a high finding, so a pull request would stop there too.

## Transitive Surface

- Unchanged since the start of the iteration
