# Iteration Plan: 004

**Schema**: v1
**Spec**: [../../spec.md](../../spec.md)
**Status**: reviewing
**Capacity**: 42/42 story_points
**Started**: 2026-12-06
**Completed**:

<!--
  Validator schema (canonical, enforced by validate-governance.ps1):
  - Iteration Status MUST be one of:
      planning | executing | reviewing | retro | complete | abandoned
    (Common mistakes the validator REJECTS: `approved`, `in-progress`, `done`, `ready`.)
  - Capacity format MUST be `<consumed>/<cap> <effort_unit>` with NO trailing prose on that line.
    Append explanatory notes in the Notes section at the bottom instead.
  - Task Status (in the Tasks table) MUST be one of:
      planned | in-progress | done | needs-rework | deferred | blocked
    (Note `in-progress` uses a hyphen, not an underscore. `done` not `completed`.)
-->

## Scope Summary

Deliver the selected [Option B](design-analysis.md#human-decision). The first milestone is a simulated owned-home Arm request traced from an authenticated MCP call through one Ring adapter call to the audit. Then extend the same command path to lights and private-page Disarm. Mixed-version delivery and legacy interactive calls must continue to work. The owner approved the plan before task preparation. The [hardening gate](quality/hardening-gate.md) tracks subsequent review of its controls.

The plan approval covered the [3 December amendment and 4 December clarifications](../../spec.md#clarifications). Only a supported Ring camera's built-in light is controllable. An authenticated connection, including read-only and media-only connections, may explicitly request automatic arming of an owned household. Away to Home always requires individual owner confirmation, including when automatic execution is requested. The agent judges occupancy even with professional monitoring. The bridge attempts notices before and after, proceeds after a notice failure, and adds no delay beyond Ring's. Every Disarm needs explicit same-owner approval after fresh sign-in with the dedicated bridge PIN. The admin page manages the PIN. Protected spoken or typed input on a Dot call needs synthetic evidence. The owner's driving and Alexa examples motivate this investigation. The [design packet](../../gates/design-analysis-004.md) records the selected design and separate release authority.

## Tasks

| Task | Title | Requirement | Story | Effort | Owner | Owner File Globs | Status | Agent | Actual | Verdict |
| --- | --- | --- | --- | ---: | --- | --- | --- | --- | --- | --- |
| D01 | Prove protected fresh sign-in and synthetic PIN input in Dot | FR-027, FR-028 | US5 | 1 | Implementer | bridge/dev/** | done | Codex | — | — |
| D02 | Measure LOW event cost, media destinations and owner playback consumption | FR-008, FR-014, FR-018, FR-026 | US2, US3 | 2 | Implementer | bridge/test/** | done | Codex | — | — |
| C01 | Prepare and confirm owned-home Arm and built-in lights, execute once with capability checks and local timers | FR-022, FR-023, FR-024, FR-025, FR-026, FR-036, FR-046, FR-047 | US4, US8 | 7 | Implementer | bridge/src/**, specs/001-ring-mcp-bridge/contracts/** | done | Codex | — | — |
| C02 | Support explicit automatic Arm and before/after notice outcomes | FR-023, FR-024, FR-030, FR-035 | US4 | 2 | Implementer | bridge/src/core/** | done | Codex | — | — |
| C03 | Protect private Disarm, enforce lockout, cancel on restart | FR-027, FR-028, FR-041, FR-045 | US5 | 5 | Implementer | bridge/src/** | done | Codex | — | — |
| U01 | Extend owner admin, PIN management, revoke, effective rights and audit search | FR-031, FR-036, FR-039, FR-040, FR-041 | US5, US6 | 4 | Implementer | bridge/src/core/** | done | Codex | — | — |
| A01 | Record attributed control and security events, verify chain, ship write-once copy and alert on failure | FR-035, FR-043 | US4, US6 | 6 | Implementer | bridge/src/**, infra/** | done | Codex | — | — |
| V02 | Collect original V02 field evidence | FR-009, FR-042, FR-043, SC-001, SC-003, SC-010, SC-011 | US2, US6 | 2 | Implementer | specs/**/quality/** | in-progress | Codex | — | — |
| V03 | Measure ChatGPT and Claude catch-up independently after an owner-scheduled restart | FR-011, FR-042 | US2 | 1 | Implementer | specs/**/quality/** | in-progress | Codex | — | — |
| V04 | Exercise 64-stream saturation and exact 32 MiB clip acceptance | FR-010, FR-018, FR-020 | US2, US3 | 2 | Implementer | bridge/test/** | done | Codex | — | — |
| V05 | Reproduce three carried advisory cases and record dispositions | FR-010, FR-020, FR-035, FR-039 | US2, US3, US6 | 2 | Implementer | bridge/test/** | done | Codex | — | — |
| RV | Pre-code hardening review and independent review of final changes | FR-024, FR-028, FR-035, FR-046 | cross-cutting | 3 | Reviewer | — | in-progress | Claude | — | — |
| RW | Correct findings, rerun regressions and obtain fresh review where needed | FR-024, FR-028, FR-035, FR-046 | cross-cutting | 5 | Implementer | — | done | Codex | — | — |

## Effort Model

| Setting | Value | Notes |
| ------- | ----- | ----- |
| Effort Unit | story_points | Unit used in task effort, capacity, and retro variance. |
| Capacity per Iteration | 42 | Maximum planned effort before overcommit guidance applies. |
| Iteration Bounding | scope | `scope` keeps requirements fixed; `time` enforces a time ceiling. |
| Time Limit (hours) | n/a | Only applies when iteration bounding is `time`. |
| Overcommit Threshold | 1.0 | Warn planners when total estimated effort exceeds 42 story_points (capacity 42 x threshold 1.0). |
| Defer Strategy | manual | How planning should choose deferrals when the iteration is over capacity. |
| Calibration Enabled | true | When true, retrospectives should suggest future capacity adjustments. |

## Concurrency Rationale

Implement C01 before C02 and C03. Control and Execute share command IDs, rate limits and the authenticated home link. Define their contract first and serialize changes to those surfaces. U01 can use synthetic command rows while A01 builds the audit store. V02 depends on the owner and the billing calendar. Start evidence collection independently. Keep the task IDs above in the task list and ledger. Record actual effort separately from waiting time.

## Phase Baseline

| Phase | Estimated effort | Tasks |
| --- | ---: | --- |
| Planning | Outside cap | Design and owner plan decision |
| Discovery | 3 | D01, D02 |
| Implementation | 24 | C01, C02, C03, U01, A01 |
| Verification and pilot | 7 | V02, V03, V04, V05 |
| Review | 3 | RV |
| Rework | 5 | RW |
| Total | 42 | 42 available |

## Traceability Summary

| Tasks | Required evidence |
| --- | --- |
| D01, C03 | Use fake credentials to prove protected fresh sign-in and PIN isolation from model input, MCP arguments, logs and transcript. A client lacking the protected flow returns action disabled. Keep hands-free Dot pending unless proven. |
| C01 | Exercise Arm Home and Away, supported and unsupported lights, auto-off after connector restart, disabled controls, expired or mismatched confirmation, ownership and lease loss. Publish the additive control tool input/output schemas under FR-047 and validate the legacy interactive request, the owner-confirmation link and automatic execution and notice responses against them. Race two confirmations. Only one device call is permitted. Refuse stale connector capabilities. At 60 seconds report unknown. Append a late correlated result and timestamp subsequent mode reads separately. |
| C02 | Distinguish explicit auto-execution from an ordinary prepare call. Test owned/read, owned/media, unauthenticated and shared-home callers. For read, media and control callers on interactive and automatic paths, verify the bound source and destination at confirmation and at home immediately before dispatch. Test a mode change at each point, stale mode and a token from a different household. Agent-only confirmation is insufficient. Verify the private-page fallback with the same owner and reject a different owner, a GET or a forged POST. Assert zero automatic sends, one send after valid transition-specific confirmation, and zero after refusal or expiry. Keep Disarmed to Home eligible for automatic arming. Apply the control limit at execution. With monitoring on, use only Ring's exit delay. Simulate both notice failures, keep the command count at one, and check distinct results and owner wording. |
| C03, U01 | Default off and unavailable locally. Verify fresh same-owner approval at the named two-minute prompt. Five wrong PINs raise a HIGH event and lock for 15 minutes across restart. After expiry the first failure leaves four tries. A correct PIN clears the counter. Verify salted slow-hash storage and library PIN verification with synthetic values. Reject cross-site confirmation and PIN-change submissions without consuming a request or changing the PIN. Restart cancels pending Disarm. Test revocation between prepare and execution. |
| U01 | Show all households and effective client rights. Test revoke-one/all, typed confirmation, PIN setup/change, dark and light modes, keyboard use, folded/unfolded/desktop layout and preserving form state on unfold. Page and filter audit results server-side. |
| A01 | Verify append-only audit and retention, attribution, chain mismatch alert, write-once copy lag above one hour and lost Ring session alerts. Reconcile copy records after interruption without duplication. Local mode omits cloud shipping and outside alerts. |
| V02 | Use [original thresholds and evidence](../../iteration-004-seed.md#open-field-acceptance-from-v02): ten real triggers, HIGH within 10 s (p95 goal 5 s), MEDIUM within 30 s, bridge p95 measured against 0.5 s. Confirm Azure evaluation and actual email and SMS within the 15-minute target. Corroborate seven days without manual login and connector/core clock comparison. Compare the closed November bill, currency and days in service with the $30 cap. |
| V03 | With the owner's scheduled restart, compare each real client's recovered event IDs against the retained log. Count missing and duplicate IDs independently. Two synthetic readers cannot close this item. |
| D02, V04, V05 | Follow the [seed conditions](../../iteration-004-seed.md) and [003 gap ledger](../003/review.md#gap-ledger). Compare LOW opt-in latency/cost, establish valid download destinations, measure owner seeks and receiver quota. Fill all 64 slots, reject excess and admit after disconnect. Accept exactly 32 MiB including keyframes and refuse excess. Reproduce persistent label failures, a battery-cap-only edit without audit, and valid camera settings exceeding 4 KiB. |
| RV, RW | Reconcile applicable high/critical dependencies against the production graph. Independently review fixes and their negative tests. Freeze plan and task scope before the last round. Return scope changes to the owner if the reserve runs out. |

## Quality and release gates

The pre-plan resolver returned `quality-profile.custom-composition.v1` with security, robustness and test-integrity lenses. The generic Phase 1 resolver did not infer concurrency, resilience or retry risks. This design explicitly makes them mandatory: use fake clocks, duplicate IDs, lost replies, revocations, restart and a previous-version connector. Check TypeScript, lint, test and secret-scan results in CI. Before implementation, record independent hardening sign-off for authorization, protected PIN collection/storage, lockout, replay, audit integrity, lease loss and isolation of the real Ring adapter. Track each finding to evidence in [quality](quality/). A failed control or privacy guard blocks release.

The [rollout checkpoint](workshop/devops-operations.md) requires a separate deployment decision. Verify Azure health, fresh data and actual delivery with the previous connector before upgrading Hyper-V to the same SHA. Automated tests use fakes. Each real alarm or light test requires the owner present and explicit authorization for that test.

## Notes

On 14 December the owner clarified FR-028 for pending lockout notices. [Independent verification of RW](quality/quality-evidence.md#rv--claude-verification-of-fdee58c) passed on the corrected code. On 16 December V03 failed SC-002. V02 has partial evidence and RV needs final reconciliation. The [closeout proposal](closeout-proposal.md) leaves all three tasks in progress pending governance and human review. No approved scope or capacity has changed.

Propose iteration 005 for full public installation and its 15-minute onboarding trial, broad shared-home field verification, remaining delete-now and public-release checks, and any Dot implementation after feasibility. Preserve current shared read behavior and all-in-one restrictions in 004. The three D02 investigations do not commit a production change before evidence. If a field check remains open, identify the missing evidence and obtain a disposition before final review.
