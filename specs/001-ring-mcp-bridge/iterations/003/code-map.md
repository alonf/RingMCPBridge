# Code Map: Iteration 003

**Schema**: v1
**Reviewed**: 2026-12-02
**Baseline Ref**: 4ba7755b0ce0005ea6b115bc0e73d1af864760e9
**Test-to-Code Ratio**: 53:124

> **⚠️ Review Evidence Warning** _(Form-vs-Meaning Gap Detected)_
>
> This iteration's task tracking declares **12 completed task(s)**, but the git diff against baseline `4ba7755b0ce0005ea6b115bc0e73d1af864760e9` contains **573 file(s)**.
>
> **Severity**: WARNING
> **Implication**: Review evidence may be incomplete or misleading.
>
> **Possible causes**:
>
> - Implementation work was not committed before scaffolding review artifacts
> - Task status markers in plan.md or review.md do not match actual progress
> - Baseline reference in state.md is stale or incorrect
>
> **Remediation**:
>
> 1. Verify implementation is committed: `git diff 4ba7755b0ce0005ea6b115bc0e73d1af864760e9...HEAD --stat`
> 2. If uncommitted work exists: `git add . && git commit -m "Implementation complete"`
> 3. Re-run scaffolder with `-Force` flag to regenerate review artifacts after commit
> 4. Re-run `validate-governance.ps1` to clear pre-review commit gate error
>
> _See Proposal 073 (Review Evidence Integrity) for background on this validation._

---

## Files Touched

| Path | Lines Added | Lines Removed | Owning Task ID(s) | Owning Role |
| ---- | ----------- | ------------- | ----------------- | ----------- |
| .github/workflows/ci.yml | 5 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .github/workflows/deploy.yml | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .markdownlintignore | 13 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/handoff-evidence.json | 21 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i002/runs/run-20261119-173047606-1ebf52a1/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/budget-resets/reset-1995b2daf74db7c804da.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/budget-resets/reset-438ec2ac463b79b9131f.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/budget-resets/reset-f6d65d9cc4996486e309.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/budget-resets/reset-fac9e37e0760e11e0de4.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/budget-resets/reset-fc6a384168dbd0a5da3c.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000001-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000001-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000002-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000002-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000003-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000003-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000004-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000004-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000005-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000005-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000006-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000006-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000007-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000007-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000008-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000008-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000009-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000009-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000010-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000010-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000011-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000011-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000012-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000012-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000013-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000013-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000014-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000014-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000015-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000015-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000016-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000016-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000017-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000017-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000018-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000018-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000019-held.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/claims/lin-001-ring-mcp-bridge/00000019-released.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/dispositions/run-20261123-024603234-c8d0446d/disposition-99cc0273677e372eb56c.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/dispositions/run-20261123-185559094-4f35122d/disposition-d0163eee66242b81e042.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/dispositions/run-20261125-192853023-ba3cf02f/disposition-56bae229ea8c645688c3.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-09150aa42c4fe6ebbb06.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-0c2d5d165f6ee6804940.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-0e2bf33c13e77557c653.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-10a2bcc27e1976ec801d.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-156e51e57a6c15936349.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-1b1720cc8197c9971867.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-49ce429594531516e663.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-49e8676db6321d30eaa0.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-5d92a4f2dfb7f5f07b73.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-8c944506a428071c9804.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-ab4d9ca20177aa9d0ede.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-ad2932fe3e96c56d83a5.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-bde1cf18e7b581d16704.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-c39786c217ecb669877b.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-c8474cbf2b8e10d35747.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-d591c9b1848f629186cb.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-e1977fd03abab076c78c.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-e89c069f748a9980b2bd.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/grants/grant-f20d7a86f0417d2b20ac.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/releases/res-6c6b16ecbba0abf0f47f.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-09150aa42c4fe6ebbb06/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-0c2d5d165f6ee6804940/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-0e2bf33c13e77557c653/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-0e2bf33c13e77557c653/slot-001/generation-002.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-10a2bcc27e1976ec801d/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-156e51e57a6c15936349/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-1b1720cc8197c9971867/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-49ce429594531516e663/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-49e8676db6321d30eaa0/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-5d92a4f2dfb7f5f07b73/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-8c944506a428071c9804/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-ab4d9ca20177aa9d0ede/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-ad2932fe3e96c56d83a5/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-bde1cf18e7b581d16704/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-c39786c217ecb669877b/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-c8474cbf2b8e10d35747/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-d591c9b1848f629186cb/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-e1977fd03abab076c78c/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-e89c069f748a9980b2bd/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/reservations/grant-f20d7a86f0417d2b20ac/slot-001/generation-001.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-022821309-18200d00/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-022821309-18200d00/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-022821309-18200d00/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-022821309-18200d00/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-022821309-18200d00/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-022821309-18200d00/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-022821309-18200d00/report.md | 32 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-022821309-18200d00/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-022821309-18200d00/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-022821309-18200d00/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-024603234-c8d0446d/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-024603234-c8d0446d/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-024603234-c8d0446d/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-024603234-c8d0446d/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-024603234-c8d0446d/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-024603234-c8d0446d/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-024603234-c8d0446d/report.md | 31 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-024603234-c8d0446d/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-024603234-c8d0446d/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-024603234-c8d0446d/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-115103557-6e2f7b10/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-124435201-36972ceb/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-124435201-36972ceb/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-124435201-36972ceb/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-124435201-36972ceb/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-124435201-36972ceb/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-124435201-36972ceb/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-124435201-36972ceb/report.md | 28 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-124435201-36972ceb/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-124435201-36972ceb/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-124435201-36972ceb/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-145328299-4e80f666/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-145328299-4e80f666/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-145328299-4e80f666/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-145328299-4e80f666/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-145328299-4e80f666/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-145328299-4e80f666/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-145328299-4e80f666/report.md | 24 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-145328299-4e80f666/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-145328299-4e80f666/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-145328299-4e80f666/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-183216070-c0dd3a35/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-183216070-c0dd3a35/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-183216070-c0dd3a35/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-183216070-c0dd3a35/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-183216070-c0dd3a35/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-183216070-c0dd3a35/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-183216070-c0dd3a35/report.md | 24 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-183216070-c0dd3a35/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-183216070-c0dd3a35/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-183216070-c0dd3a35/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-185559094-4f35122d/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-185559094-4f35122d/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-185559094-4f35122d/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-185559094-4f35122d/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-185559094-4f35122d/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-185559094-4f35122d/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-185559094-4f35122d/report.md | 25 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-185559094-4f35122d/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-185559094-4f35122d/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-185559094-4f35122d/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-215302685-4f296ee9/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-215302685-4f296ee9/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-215302685-4f296ee9/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-215302685-4f296ee9/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-215302685-4f296ee9/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-215302685-4f296ee9/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-215302685-4f296ee9/report.md | 30 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-215302685-4f296ee9/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-215302685-4f296ee9/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-215302685-4f296ee9/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-223121263-f8c5c930/report.md | 23 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-223121263-f8c5c930/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-223121263-f8c5c930/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-223121263-f8c5c930/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-224613197-e6abc53a/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-224613197-e6abc53a/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-224613197-e6abc53a/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-224613197-e6abc53a/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-224613197-e6abc53a/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-224613197-e6abc53a/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-224613197-e6abc53a/report.md | 28 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-224613197-e6abc53a/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-224613197-e6abc53a/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-224613197-e6abc53a/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-234505006-50304c7e/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-234505006-50304c7e/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-234505006-50304c7e/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-234505006-50304c7e/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-234505006-50304c7e/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-234505006-50304c7e/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-234505006-50304c7e/report.md | 27 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-234505006-50304c7e/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-234505006-50304c7e/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261123-234505006-50304c7e/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261124-001137618-ea22d80c/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261124-001137618-ea22d80c/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261124-001137618-ea22d80c/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261124-001137618-ea22d80c/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261124-001137618-ea22d80c/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261124-001137618-ea22d80c/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261124-001137618-ea22d80c/report.md | 26 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261124-001137618-ea22d80c/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261124-001137618-ea22d80c/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261124-001137618-ea22d80c/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-073101615-61e8cd95/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-073101615-61e8cd95/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-073101615-61e8cd95/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-073101615-61e8cd95/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-073101615-61e8cd95/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-073101615-61e8cd95/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-073101615-61e8cd95/report.md | 24 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-073101615-61e8cd95/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-073101615-61e8cd95/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-073101615-61e8cd95/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-085020702-ad2f35ff/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-085020702-ad2f35ff/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-085020702-ad2f35ff/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-085020702-ad2f35ff/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-085020702-ad2f35ff/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-085020702-ad2f35ff/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-085020702-ad2f35ff/report.md | 23 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-085020702-ad2f35ff/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-085020702-ad2f35ff/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-085020702-ad2f35ff/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-123445742-4962a72a/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-123445742-4962a72a/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-123445742-4962a72a/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-123445742-4962a72a/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-123445742-4962a72a/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-123445742-4962a72a/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-123445742-4962a72a/report.md | 25 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-123445742-4962a72a/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-123445742-4962a72a/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-123445742-4962a72a/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-125638133-0fad3578/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-125638133-0fad3578/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-125638133-0fad3578/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-125638133-0fad3578/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-125638133-0fad3578/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-125638133-0fad3578/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-125638133-0fad3578/report.md | 24 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-125638133-0fad3578/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-125638133-0fad3578/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-125638133-0fad3578/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-131646860-df093d99/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-131646860-df093d99/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-131646860-df093d99/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-131646860-df093d99/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-131646860-df093d99/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-131646860-df093d99/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-131646860-df093d99/report.md | 23 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-131646860-df093d99/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-131646860-df093d99/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-131646860-df093d99/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-141732783-c691cfed/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-141732783-c691cfed/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-141732783-c691cfed/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-141732783-c691cfed/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-141732783-c691cfed/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-141732783-c691cfed/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-141732783-c691cfed/report.md | 25 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-141732783-c691cfed/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-141732783-c691cfed/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-141732783-c691cfed/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-144103072-708c35c0/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-144103072-708c35c0/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-144103072-708c35c0/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-144103072-708c35c0/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-144103072-708c35c0/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-144103072-708c35c0/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-144103072-708c35c0/report.md | 24 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-144103072-708c35c0/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-144103072-708c35c0/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-144103072-708c35c0/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-192853023-ba3cf02f/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-192853023-ba3cf02f/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-192853023-ba3cf02f/pause-decision.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-192853023-ba3cf02f/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-192853023-ba3cf02f/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-192853023-ba3cf02f/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-192853023-ba3cf02f/report.md | 24 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-192853023-ba3cf02f/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-192853023-ba3cf02f/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261125-192853023-ba3cf02f/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261129-215545829-f2733da9/claimed.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261129-215545829-f2733da9/invoked.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261129-215545829-f2733da9/pending-pause.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261129-215545829-f2733da9/preflighted.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261129-215545829-f2733da9/recovery.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261129-215545829-f2733da9/report.md | 31 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261129-215545829-f2733da9/requested.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261129-215545829-f2733da9/reserved.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261129-215545829-f2733da9/result.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-15e74d6b50076e7b4fb8.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-212d966400c8920f7025.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-29b180bbcf0010bd7adb.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-4056ed99171ab5272e1c.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-5ef2fc5d017b072095a1.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-72461dac0f487c431f92.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-7a591e1828da559997d1.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-7af74d2cc165b3ceab39.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-7d5cc1866d04ad43f37b.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-8dbe4f673fb25ee182cf.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-966858ea6ab0389f9bf0.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-a6c5c0733f8950504dc4.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-b9f6c1a5f6bf37a4d64e.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-c2390e5db5d700662dfa.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-d370df56d0001b414c9d.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-de3f001283a73091c7fc.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-e7373fbdff56a8a7b55c.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-f8f7ad663a708d30e044.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/spend/res-fcfb2c457cb9aa73c964.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261102T223950Z-9a5e9ed5.json | 36 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261102T224323Z-2972aefd.json | 36 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261102T234133Z-75914824.json | 27 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261103T224601Z-015af4ee.json | 36 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261103T224943Z-583f1994.json | 36 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261104T152814Z-660f2f43.json | 27 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261105T163239Z-f9b5a8be.json | 27 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261106T114449Z-b35e5398.json | 27 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261107T010111Z-b00337dc.json | 27 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261107T174617Z-f80b7731.json | 27 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261108T210931Z-9b5d6857.json | 27 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261109T192633Z-717ebbe7.json | 27 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261110T015212Z-cedaa3ad.json | 27 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261110T181617Z-2052f208.json | 27 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261111T003802Z-172e8937.json | 27 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261115T005556Z-cb5981d0.json | 36 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261115T005944Z-609dfc42.json | 36 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261115T011459Z-bff21d82.json | 33 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261116T011706Z-6375266e.json | 36 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261116T012734Z-9e4e1d24.json | 33 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261118T215917Z-512c5098.json | 36 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261122T191936Z-9c0e70f9.json | 36 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261123T032424Z-ca3ca610.json | 27 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261123T193055Z-69d05b95.json | 27 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/history/20261125T212928Z-6eea171e.json | 27 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/override-authorizations/override-2431da7731c64528f3df87b1.json | 17 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/review/signoff-gate/override-authorizations/override-7381a1cf4380fd12160bbfed.json | 17 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .specrew/reviewer-hosts.json | 1 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .squad/decisions.md | 84 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .squad/events/lifecycle-events.jsonl | 3 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| .squad/identity/now.md | 5 | 5 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| README.md | 30 | 11 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/Dockerfile | 3 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/dev/admin-pages.ts | 3 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/dev/media-settings-scenario.ts | 113 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/dev/ring-pilot/client.ts | 0 | 136 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/dev/ring-pilot/links.ts | 0 | 133 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/dev/ring-pilot/main.ts | 35 | 5 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/dev/ring-pilot/probe-command.ts | 195 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/package.json | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/outbox-store/outbox-migrations.ts | 9 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/outbox-store/outbox-store.test.ts | 14 | 0 | M05, V01, RV, RW | Implementer |
| bridge/src/connector/access/outbox-store/outbox-store.ts | 20 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/ring-adapter/direct-capture.test.ts | 307 | 0 | M05, V01, RV, RW | Implementer |
| bridge/src/connector/access/ring-adapter/direct-capture.ts | 418 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/ring-adapter/direct-history.test.ts | 96 | 0 | M05, V01, RV, RW | Implementer |
| bridge/src/connector/access/ring-adapter/direct-history.ts | 152 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/ring-adapter/ring-adapter-error.ts | 3 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/ring-adapter/ring-api-adapter.test.ts | 14 | 0 | M05, V01, RV, RW | Implementer |
| bridge/src/connector/access/ring-adapter/ring-api-adapter.ts | 51 | 2 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/ring-adapter/ring-client.ts | 26 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/ring-adapter/ring-failure.ts | 3 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/ring-adapter/ring-port.ts | 2 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/{dev/ring-pilot => src/connector/access/ring-partner}/app.ts | 89 | 3 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/ring-partner/camera-callback.ts | 39 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/ring-partner/client.ts | 289 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/ring-partner/clip-timing.ts | 76 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/ring-partner/event-media.ts | 318 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/ring-partner/index.ts | 3 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/ring-partner/links.ts | 285 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/ring-partner/media-location.ts | 22 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/access/ring-partner/pairings.ts | 37 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/{dev/ring-pilot => src/connector/access/ring-partner}/snapshot.ts | 5 | 8 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/clients/core-link/core-link.ts | 9 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/clients/core-link/home-media.ts | 178 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/clients/core-link/home-partner.ts | 41 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/clients/core-link/home-session.ts | 46 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/clients/core-link/index.ts | 2 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/clients/core-link/messages/index.ts | 14 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/clients/core-link/messages/media-request.ts | 60 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/clients/core-link/messages/partner-request.ts | 28 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/engines/normalize/index.ts | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/engines/normalize/recording-id.test.ts | 17 | 0 | M05, V01, RV, RW | Implementer |
| bridge/src/connector/engines/normalize/recording-id.ts | 15 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/connector/managers/ingest/ingest.test.ts | 65 | 2 | M05, V01, RV, RW | Implementer |
| bridge/src/connector/managers/ingest/ingest.ts | 90 | 3 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/contract/capture-tools.ts | 70 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/contract/envelopes.test.ts | 2 | 2 | M05, V01, RV, RW | Implementer |
| bridge/src/contract/envelopes.ts | 4 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/contract/index.ts | 9 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/contract/inquiry-tools.test.ts | 3 | 0 | M05, V01, RV, RW | Implementer |
| bridge/src/contract/inquiry-tools.ts | 86 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/contract/json-schema.ts | 13 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/contract/share-event-media.ts | 77 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/access/audit/audit.ts | 22 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/access/audit/index.ts | 2 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/access/audit/owner-media-change.ts | 54 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/access/event-log/event-log.ts | 66 | 4 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/access/media/blob-media-objects.live.ts | 77 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/access/media/event-media.ts | 477 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/access/media/file-media-objects.ts | 60 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/access/media/index.ts | 9 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/access/media/media-objects.ts | 21 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/access/media/media-tickets.ts | 124 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/access/settings/household-rules.ts | 66 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/access/settings/index.ts | 14 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/access/settings/media-permissions.ts | 333 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/access/settings/push-preferences.ts | 104 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/access/settings/settings-store.ts | 29 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/connector-link/connector-link.ts | 5 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/connector-link/core-session.ts | 118 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/connector-link/media-transfer.test.ts | 54 | 0 | M05, V01, RV, RW | Implementer |
| bridge/src/core/clients/connector-link/media-transfer.ts | 164 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/connector-link/messages/index.ts | 17 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/connector-link/messages/media-reply.ts | 96 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/connector-link/messages/partner-reply.ts | 21 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/connector-link/partner-calls.ts | 57 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/delivery/delivery.test.ts | 335 | 7 | M05, V01, RV, RW | Implementer |
| bridge/src/core/clients/delivery/delivery.ts | 201 | 48 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/issuer/issuer.ts | 77 | 8 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/issuer/listed-agents.ts | 2 | 2 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/issuer/provider-configuration.ts | 5 | 2 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/mcp-endpoint/events-handler.ts | 4 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/mcp-endpoint/listen-stream.test.ts | 24 | 0 | M05, V01, RV, RW | Implementer |
| bridge/src/core/clients/mcp-endpoint/listen-stream.ts | 11 | 4 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/mcp-endpoint/mcp-endpoint.ts | 173 | 32 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/mcp-endpoint/read-limit.test.ts | 16 | 0 | M05, V01, RV, RW | Implementer |
| bridge/src/core/clients/mcp-endpoint/read-limit.ts | 20 | 6 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/mcp-endpoint/read-tools.ts | 72 | 3 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/mcp-endpoint/share-event-media.ts | 430 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/web/admin-sign-ins.ts | 2 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/web/browser-playback.ts | 54 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/web/download-lifetime.test.ts | 38 | 0 | M05, V01, RV, RW | Implementer |
| bridge/src/core/clients/web/download-lifetime.ts | 26 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/web/index.ts | 3 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/web/media-download.test.ts | 351 | 0 | M05, V01, RV, RW | Implementer |
| bridge/src/core/clients/web/media-download.ts | 254 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/web/media-settings.ts | 279 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/web/owner-sessions.ts | 11 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/web/pages.ts | 85 | 3 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/web/styles.ts | 16 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/clients/web/web.ts | 258 | 4 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/engines/summary/summary-engine.ts | 8 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/managers/admin/admin-error.ts | 1 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/managers/admin/admin-manager.ts | 32 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/managers/event/battery-monitor.test.ts | 64 | 0 | M05, V01, RV, RW | Implementer |
| bridge/src/core/managers/event/battery-monitor.ts | 143 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/managers/event/event-manager.ts | 95 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/managers/event/event-path.test.ts | 80 | 0 | M05, V01, RV, RW | Implementer |
| bridge/src/core/managers/event/event-writer.ts | 34 | 3 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/managers/inquiry/events-read.test.ts | 153 | 1 | M05, V01, RV, RW | Implementer |
| bridge/src/core/managers/inquiry/history.ts | 168 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/managers/inquiry/inquiry-error.ts | 8 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/managers/inquiry/inquiry-manager.ts | 136 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/managers/media/delivery-test.jpg | - | - | M05, V01, RV, RW | Implementer |
| bridge/src/core/managers/media/index.ts | 8 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/core/managers/media/media-handoff.ts | 798 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/host/all-in-one.ts | 4 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/host/connector.ts | 89 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/host/core-assembly.ts | 51 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/host/core-service.ts | 129 | 3 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/host/core.ts | 4 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/host/home-assembly.ts | 16 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/host/leased-links.ts | 10 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/host/partner-operations.ts | 44 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/host/partner-webhook.ts | 164 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/host/ring-home.live.ts | 30 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/host/ring-ingress.ts | 166 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/utilities/config/event-rules.ts | 19 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/utilities/config/index.ts | 7 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/utilities/config/mode-settings.ts | 9 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/utilities/config/settings.test.ts | 9 | 0 | M05, V01, RV, RW | Implementer |
| bridge/src/utilities/config/settings.ts | 23 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/utilities/query-layer/index.ts | 1 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0011-event-media.ts | 26 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0012-media-handoff.ts | 23 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0013-media-audit-context.ts | 20 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0014-camera-person-events.ts | 11 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0015-owner-media-changes.ts | 18 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0016-camera-approval-identity.ts | 18 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0017-camera-approval-revision.ts | 15 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/0018-media-denial-reason.ts | 11 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/src/utilities/query-layer/migrations/core-migrations.ts | 16 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| bridge/test/contract/public-contract.test.ts | 1 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/core-access/event-media.test.ts | 578 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/core-access/media-handoff.test.ts | 306 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/core-access/settings-store.test.ts | 70 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/host/admin-page.test.ts | 247 | 5 | M05, V01, RV, RW | Implementer |
| bridge/test/host/assembly.test.ts | 43 | 1 | M05, V01, RV, RW | Implementer |
| bridge/test/host/browser-playback-check.ts | 83 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/host/core-fixture.ts | 25 | 3 | M05, V01, RV, RW | Implementer |
| bridge/test/host/cursor-restart.test.ts | 130 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/host/event-path.test.ts | 146 | 10 | M05, V01, RV, RW | Implementer |
| bridge/test/host/hybrid-end-to-end.test.ts | 4 | 137 | M05, V01, RV, RW | Implementer |
| bridge/test/host/link-agent.ts | 76 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/host/link-test-home.ts | 107 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/host/media-shutdown.test.ts | 87 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/host/paired-camera.test.ts | 804 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/host/recorded-capture.test.ts | 189 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/host/restart-core-fixture.ts | 38 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/infra/core-deployment.test.ts | 14 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/issuer/issuer.test.ts | 41 | 3 | M05, V01, RV, RW | Implementer |
| bridge/test/link/direct-media-size.test.ts | 101 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/link/link-contract.test.ts | 14 | 1 | M05, V01, RV, RW | Implementer |
| bridge/test/mcp-endpoint/core-fixture.ts | 19 | 4 | M05, V01, RV, RW | Implementer |
| bridge/test/mcp-endpoint/events.test.ts | 151 | 1 | M05, V01, RV, RW | Implementer |
| bridge/test/mcp-endpoint/mcp-endpoint.test.ts | 23 | 5 | M05, V01, RV, RW | Implementer |
| bridge/test/pages/admin-page.spec.ts | 98 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/query-layer/migrations-contract.ts | 64 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/ring-pilot.test.ts | 760 | 10 | M05, V01, RV, RW | Implementer |
| bridge/test/scenarios/event-handoff-scenario.ts | 709 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/scenarios/event-handoff.test.ts | 24 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/scenarios/fetch-as-receiver.ts | 34 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/scenarios/media-receiver.mjs | 21 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/scenarios/recorded-event-connector.ts | 77 | 0 | M05, V01, RV, RW | Implementer |
| bridge/test/support/owner-browser.ts | 18 | 1 | M05, V01, RV, RW | Implementer |
| docker-compose.yml | 2 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| infra/README.md | 135 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| infra/bootstrap/entra-app-registration.md | 2 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| infra/home/new-connector-vm.ps1 | 6 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| infra/home/new-ring-partner-config.ps1 | 52 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| infra/home/start-ring-pilot.ps1 | 16 | 2 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| infra/home/update-home-connector.ps1 | 73 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| infra/main.bicep | 5 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| infra/modules/app-service.bicep | 8 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| infra/modules/storage.bicep | 12 | 3 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| package-lock.json | 238 | 0 | RV | Reviewer |
| research_notes/Ring MCP bridge architecture options/azure_foundry_mcp_options.md | 31 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| research_notes/Ring MCP bridge architecture options/azure_hosting_and_ring_egress.md | 38 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| research_notes/Ring MCP bridge architecture options/dotnet_mcp_sdk_and_client_transports.md | 87 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| research_notes/Ring MCP bridge architecture options/live_video_and_frame_capture.md | 51 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| research_notes/Ring MCP bridge architecture options/official_ring_api_recheck.md | 60 | 4 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| research_notes/Ring MCP bridge architecture options/ring_access_from_dotnet.md | 48 | 11 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| research_notes/Ring MCP bridge research/alarm_and_device_control.md | 79 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| research_notes/Ring MCP bridge research/existing_bridges_and_mcp_servers.md | 63 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| research_notes/Ring MCP bridge research/legal_tos_privacy_risk.md | 43 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| research_notes/Ring MCP bridge research/mcp_design_patterns.md | 60 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| research_notes/Ring MCP bridge research/official_ring_developer_platform.md | 83 | 22 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| research_notes/Ring MCP bridge research/realtime_events_and_video.md | 80 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| research_notes/Ring MCP bridge research/unofficial_api_auth_rest.md | 46 | 3 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| schemas/tool-error.schema.json | 3 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| schemas/tool-inputs.schema.json | 215 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| schemas/tool-replies.schema.json | 755 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| scripts/deploy-parameters.mjs | 6 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/contracts/connector-link.md | 3 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/contracts/errors.md | 4 | 2 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/contracts/mcp-tools.md | 17 | 10 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/contracts/web-endpoints.md | 7 | 6 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/data-model.md | 5 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/gates/design-analysis-003.md | 33 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/iteration-004-seed.md | 22 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/003/design-analysis.md | 192 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/003/design-diagrams.md | 29 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/003/drift-log.md | 91 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/003/lens-applicability.json | 15 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/003/media-evidence.md | 52 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/003/plan.md | 96 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/003/quality/hardening-gate.md | 48 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/003/quality/mechanical-findings.json | 11 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/003/quality/quality-evidence.md | 146 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/003/quality/rework-review-scope.md | 18 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/003/review.md | 62 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/003/state.md | 43 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/003/tasks-progress.yml | 83 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/iterations/003/workshop/integration-api.md | 23 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/plan.md | 4 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/quickstart.md | 51 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/research.md | 5 | 1 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/spec.md | 3 | 3 | M05, V01, RV, RW | Implementer |
| specs/001-ring-mcp-bridge/tasks-iteration-002.md | 451 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/tasks.md | 68 | 426 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/workshop/architecture-core.md | 7 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/workshop/component-design.md | 43 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/workshop/data-storage.md | 5 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/workshop/devops-operations.md | 6 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/workshop/integration-api.md | 10 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/workshop/observability-resilience.md | 2 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/workshop/security-compliance.md | 48 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |
| specs/001-ring-mcp-bridge/workshop/ui-ux.md | 3 | 0 | M01, M02, M03, M04, M05, M06, F01, Q01, Q02, V01, RW | Implementer |

## Public-API Delta

### Added

- mediaSettingsScenario (bridge/dev/media-settings-scenario.ts)
- access (bridge/dev/ring-pilot/probe-command.ts)
- runEventProbe (bridge/dev/ring-pilot/probe-command.ts)
- clipFrames (bridge/src/connector/access/ring-adapter/direct-capture.ts)
- inScratch (bridge/src/connector/access/ring-adapter/direct-capture.ts)
- DirectCapture (bridge/src/connector/access/ring-adapter/direct-capture.ts)
- string (bridge/src/connector/access/ring-adapter/direct-history.ts)
- instant (bridge/src/connector/access/ring-adapter/direct-history.ts)
- entry (bridge/src/connector/access/ring-adapter/direct-history.ts)
- entriesFrom (bridge/src/connector/access/ring-adapter/direct-history.ts)
- directHistory (bridge/src/connector/access/ring-adapter/direct-history.ts)
- RecordingWatchError (bridge/src/connector/access/ring-partner/camera-callback.ts)
- recordingCallback (bridge/src/connector/access/ring-partner/camera-callback.ts)
- ringClient (bridge/src/connector/access/ring-partner/client.ts)
- ringRequest (bridge/src/connector/access/ring-partner/client.ts)
- InvalidRingGrant (bridge/src/connector/access/ring-partner/client.ts)
- clipDurationMs (bridge/src/connector/access/ring-partner/clip-timing.ts)
- EventProbeError (bridge/src/connector/access/ring-partner/event-media.ts)
- PROBE_MS (bridge/src/connector/access/ring-partner/event-media.ts)
- mediaStatus (bridge/src/connector/access/ring-partner/event-media.ts)
- probeEventMedia (bridge/src/connector/access/ring-partner/event-media.ts)
- CALLBACK_MEDIA_DELAY_MS (bridge/src/connector/access/ring-partner/event-media.ts)
- downloadEventWindow (bridge/src/connector/access/ring-partner/event-media.ts)
- PilotLinks (bridge/src/connector/access/ring-partner/links.ts)
- mediaLocation (bridge/src/connector/access/ring-partner/media-location.ts)
- partnerConfig (bridge/src/connector/access/ring-partner/pairings.ts)
- HomeMedia (bridge/src/connector/clients/core-link/home-media.ts)
- HomePartner (bridge/src/connector/clients/core-link/home-partner.ts)
- mediaRequest (bridge/src/connector/clients/core-link/messages/media-request.ts)
- directRead (bridge/src/connector/clients/core-link/messages/media-request.ts)
- directRequest (bridge/src/connector/clients/core-link/messages/media-request.ts)
- mediaCancel (bridge/src/connector/clients/core-link/messages/media-request.ts)
- partnerNonce (bridge/src/connector/clients/core-link/messages/partner-request.ts)
- partnerTime (bridge/src/connector/clients/core-link/messages/partner-request.ts)
- partnerOperation (bridge/src/connector/clients/core-link/messages/partner-request.ts)
- partnerRequest (bridge/src/connector/clients/core-link/messages/partner-request.ts)
- recordingEventId (bridge/src/connector/engines/normalize/recording-id.ts)
- frameTool (bridge/src/contract/capture-tools.ts)
- burstTool (bridge/src/contract/capture-tools.ts)
- clipTool (bridge/src/contract/capture-tools.ts)
- pushFilterTool (bridge/src/contract/inquiry-tools.ts)
- getHistoryTool (bridge/src/contract/inquiry-tools.ts)
- getMotionTool (bridge/src/contract/inquiry-tools.ts)
- shareEventMediaTool (bridge/src/contract/share-event-media.ts)
- testMediaImageTool (bridge/src/contract/share-event-media.ts)
- recordOwnerMediaChange (bridge/src/core/access/audit/owner-media-change.ts)
- BlobMediaObjects (bridge/src/core/access/media/blob-media-objects.live.ts)
- item (bridge/src/core/access/media/event-media.ts)
- cacheKey (bridge/src/core/access/media/event-media.ts)
- MediaCleanupPending (bridge/src/core/access/media/event-media.ts)
- MediaRepresentationUnavailable (bridge/src/core/access/media/event-media.ts)
- EventMedia (bridge/src/core/access/media/event-media.ts)
- FileMediaObjects (bridge/src/core/access/media/file-media-objects.ts)
- hash (bridge/src/core/access/media/media-tickets.ts)
- MediaTickets (bridge/src/core/access/media/media-tickets.ts)
- householdRules (bridge/src/core/access/settings/household-rules.ts)
- rulesRevision (bridge/src/core/access/settings/household-rules.ts)
- changeHouseholdRule (bridge/src/core/access/settings/household-rules.ts)
- key (bridge/src/core/access/settings/media-permissions.ts)
- personAction (bridge/src/core/access/settings/media-permissions.ts)
- cameraPersonActionIn (bridge/src/core/access/settings/media-permissions.ts)
- withdrawReceiverIn (bridge/src/core/access/settings/media-permissions.ts)
- MediaPermissions (bridge/src/core/access/settings/media-permissions.ts)
- same (bridge/src/core/access/settings/push-preferences.ts)
- savePushRule (bridge/src/core/access/settings/push-preferences.ts)
- clientWantsEvent (bridge/src/core/access/settings/push-preferences.ts)
- MediaTransfer (bridge/src/core/clients/connector-link/media-transfer.ts)
- MAX_MEDIA_TRANSFER_BYTES (bridge/src/core/clients/connector-link/messages/media-reply.ts)
- MEDIA_CHUNK_BYTES (bridge/src/core/clients/connector-link/messages/media-reply.ts)
- historyEntry (bridge/src/core/clients/connector-link/messages/media-reply.ts)
- capturedFromCamera (bridge/src/core/clients/connector-link/messages/media-reply.ts)
- fitsDirectMediaReply (bridge/src/core/clients/connector-link/messages/media-reply.ts)
- directResult (bridge/src/core/clients/connector-link/messages/media-reply.ts)
- mediaCapable (bridge/src/core/clients/connector-link/messages/media-reply.ts)
- mediaHeader (bridge/src/core/clients/connector-link/messages/media-reply.ts)
- mediaReply (bridge/src/core/clients/connector-link/messages/media-reply.ts)
- partnerResult (bridge/src/core/clients/connector-link/messages/partner-reply.ts)
- partnerReply (bridge/src/core/clients/connector-link/messages/partner-reply.ts)
- PartnerCalls (bridge/src/core/clients/connector-link/partner-calls.ts)
- connectorBusy (bridge/src/core/clients/mcp-endpoint/read-tools.ts)
- registerMediaTool (bridge/src/core/clients/mcp-endpoint/share-event-media.ts)
- BrowserPlayback (bridge/src/core/clients/web/browser-playback.ts)
- DownloadLifetime (bridge/src/core/clients/web/download-lifetime.ts)
- byteRange (bridge/src/core/clients/web/media-download.ts)
- mediaDownload (bridge/src/core/clients/web/media-download.ts)
- MEDIA_SETTINGS (bridge/src/core/clients/web/media-settings.ts)
- cameraSettingsUnavailable (bridge/src/core/clients/web/media-settings.ts)
- cameraAnchor (bridge/src/core/clients/web/media-settings.ts)
- cameraSettings (bridge/src/core/clients/web/media-settings.ts)
- MEDIA_DELETE_CONFIRMATION (bridge/src/core/clients/web/pages.ts)
- marker (bridge/src/core/managers/event/battery-monitor.ts)
- saveMarker (bridge/src/core/managers/event/battery-monitor.ts)
- BatteryMonitor (bridge/src/core/managers/event/battery-monitor.ts)
- continued (bridge/src/core/managers/inquiry/history.ts)
- historyPage (bridge/src/core/managers/inquiry/history.ts)
- ConnectorBusy (bridge/src/core/managers/media/media-handoff.ts)
- MediaDenied (bridge/src/core/managers/media/media-handoff.ts)
- denied (bridge/src/core/managers/media/media-handoff.ts)
- receiverReason (bridge/src/core/managers/media/media-handoff.ts)
- cameraReason (bridge/src/core/managers/media/media-handoff.ts)
- MediaSettingsUnavailable (bridge/src/core/managers/media/media-handoff.ts)
- isCamera (bridge/src/core/managers/media/media-handoff.ts)
- effectiveReceiverAccess (bridge/src/core/managers/media/media-handoff.ts)
- MediaHandoff (bridge/src/core/managers/media/media-handoff.ts)
- sweepMedia (bridge/src/host/core-assembly.ts)
- partnerOperations (bridge/src/host/partner-operations.ts)
- readPartnerConfig (bridge/src/host/partner-webhook.ts)
- startPartnerWebhook (bridge/src/host/partner-webhook.ts)
- ringIngress (bridge/src/host/ring-ingress.ts)
- mergeEventRules (bridge/src/utilities/config/event-rules.ts)
- statements (bridge/src/utilities/query-layer/migrations/0011-event-media.ts)
- EVENT_MEDIA (bridge/src/utilities/query-layer/migrations/0011-event-media.ts)
- statements (bridge/src/utilities/query-layer/migrations/0012-media-handoff.ts)
- MEDIA_HANDOFF (bridge/src/utilities/query-layer/migrations/0012-media-handoff.ts)
- statements (bridge/src/utilities/query-layer/migrations/0013-media-audit-context.ts)
- MEDIA_AUDIT_CONTEXT (bridge/src/utilities/query-layer/migrations/0013-media-audit-context.ts)
- CAMERA_PERSON_EVENTS (bridge/src/utilities/query-layer/migrations/0014-camera-person-events.ts)
- statements (bridge/src/utilities/query-layer/migrations/0015-owner-media-changes.ts)
- OWNER_MEDIA_CHANGES (bridge/src/utilities/query-layer/migrations/0015-owner-media-changes.ts)
- statements (bridge/src/utilities/query-layer/migrations/0016-camera-approval-identity.ts)
- CAMERA_APPROVAL_IDENTITY (bridge/src/utilities/query-layer/migrations/0016-camera-approval-identity.ts)
- CAMERA_APPROVAL_REVISION (bridge/src/utilities/query-layer/migrations/0017-camera-approval-revision.ts)
- MEDIA_DENIAL_REASON (bridge/src/utilities/query-layer/migrations/0018-media-denial-reason.ts)
- browserOwnerSession (bridge/test/host/browser-playback-check.ts)
- checkClipBytes (bridge/test/host/browser-playback-check.ts)
- playInChromium (bridge/test/host/browser-playback-check.ts)
- linkAgent (bridge/test/host/link-agent.ts)
- never (bridge/test/host/link-test-home.ts)
- linkTestHome (bridge/test/host/link-test-home.ts)
- clipAtLimit (bridge/test/link/direct-media-size.test.ts)
- syntheticClip (bridge/test/ring-pilot.test.ts)
- verifyEventHandoff (bridge/test/scenarios/event-handoff-scenario.ts)
- fetchAs (bridge/test/scenarios/fetch-as-receiver.ts)
- replayRecordedEvent (bridge/test/scenarios/recorded-event-connector.ts)
- Read-Field (infra/home/new-ring-partner-config.ps1)

### Removed

- ringClient (bridge/dev/ring-pilot/client.ts)
- ringRequest (bridge/dev/ring-pilot/client.ts)
- InvalidRingGrant (bridge/dev/ring-pilot/client.ts)
- PilotLinks (bridge/dev/ring-pilot/links.ts)

## Module Hotspots

- Threshold: 250 changed lines per file
- bridge/src/connector/access/ring-adapter/direct-capture.test.ts (307 changed lines)
- bridge/src/connector/access/ring-adapter/direct-capture.ts (418 changed lines)
- bridge/src/connector/access/ring-partner/client.ts (289 changed lines)
- bridge/src/connector/access/ring-partner/event-media.ts (318 changed lines)
- bridge/src/connector/access/ring-partner/links.ts (285 changed lines)
- bridge/src/core/access/media/event-media.ts (477 changed lines)
- bridge/src/core/access/settings/media-permissions.ts (333 changed lines)
- bridge/src/core/clients/delivery/delivery.test.ts (342 changed lines)
- bridge/src/core/clients/mcp-endpoint/share-event-media.ts (430 changed lines)
- bridge/src/core/clients/web/media-download.test.ts (351 changed lines)
- bridge/src/core/clients/web/media-download.ts (254 changed lines)
- bridge/src/core/clients/web/media-settings.ts (279 changed lines)
- bridge/src/core/clients/web/web.ts (262 changed lines)
- bridge/src/core/managers/media/media-handoff.ts (798 changed lines)
- bridge/test/core-access/event-media.test.ts (578 changed lines)
- bridge/test/core-access/media-handoff.test.ts (306 changed lines)
- bridge/test/host/admin-page.test.ts (252 changed lines)
- bridge/test/host/paired-camera.test.ts (804 changed lines)
- bridge/test/ring-pilot.test.ts (770 changed lines)
- bridge/test/scenarios/event-handoff-scenario.ts (709 changed lines)
- schemas/tool-replies.schema.json (755 changed lines)
- specs/001-ring-mcp-bridge/tasks-iteration-002.md (451 changed lines)
- specs/001-ring-mcp-bridge/tasks.md (494 changed lines)
