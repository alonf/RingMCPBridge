# Design Analysis — Ring MCP Bridge / Iteration 004

**Feature**: 001-ring-mcp-bridge
**Iteration**: 004
**Date**: 2026-12-04
**Spec**: [3 December amendment and 4 December clarifications](../../spec.md#clarifications)

<!--
  This artifact is the durable pre-plan design decision record. Plan generation is
  blocked until this file is valid AND the Human Decision section records a chosen
  option and commit hash. Replace every <placeholder> with real content.

  Validator contract (scripts/internal/design-analysis-gate.ps1):
  - Required sections: Problem Framing, Key Design Decision Points, Alternatives,
    Crew Recommendation, Human Decision.
  - Alternatives MUST include at least the Simplest and Reasonable options; the
    By-the-book option is conditional (include when meaningfully distinct, or state
    why it is not distinct enough).
  - Each option MUST include: Approach, Architectural pattern, Quality features
    considered, Effort estimate, Reversibility cost, Trade-offs, and a Mermaid
    diagram or a diagram link.
  - Crew Recommendation MUST name exactly one option.
  - Human Decision MUST record the chosen option, reason/modifications, and the
    commit hash, recorded after the human verdict.
-->

## Problem Framing

The owner already receives events and retrieves media. An agent should now be able to arm an owned household after judging that the family has left. It can act through any signed-in connection. The bridge attempts an advance notice, sends the command once, uses Ring’s exit delay, and attempts an outcome notice even if the advance notice failed. When a sensor triggers the alarm while the owner is driving, the owner wants to identify the cause and approve Disarm with a dedicated bridge PIN using voice. Private typed entry is also required. Whether Dot can collect the PIN without exposing it to the agent or transcript is unverified.

The feature roadmap also covers built-in Ring camera lights, owner administration, the audit history, shared-household verification and self-hosted setup. The [004 seed](../../iteration-004-seed.md), [003 review](../003/review.md#gap-ledger) and [retrospective](../003/retro.md#improvement-actions) retain the field checks, review follow-ups and real-client recovery test. Scope must account for these within the provisional 42-point cap. The owner ranks self-hosting below home controls.

## Key Design Decision Points

1. Locate ownership, capability and configuration checks for Arm, light and Disarm requests. Walk the prepare, confirm where required, execute-once and unknown-outcome paths across the core and connector.
2. Establish how protected PIN collection could work during a Dot call and what evidence proves the digits stay private. The [agreed Disarm flow](#agreed-disarm-flow) records the retry rule after a PIN lock expires.
3. Co-design the admin page for PIN management, revocation and audit inspection. Decide how command and notification outcomes appear to the owner.
4. Compare the delivery options, including their verification and rework cost. Name the work that fits in 004 and the destination or condition for anything carried forward.

## Alternatives

All options use the agreed command flow, keep shared households read-only and run automated control tests against fakes. Effort estimates measure project work. Owner availability, invoice closure and elapsed soak time are recorded separately. The [iteration configuration](../../../../.specrew/iteration-config.yml) sets a hard cap of 42 points. Iteration 003 did not record final actuals, so these are planning estimates.

### Option A: Simplest — Arm and camera lights first

**Approach**: Implement interactive and automatic Arm, built-in camera lights with confirmation, control history and owner administration for these actions. Carry private-page Disarm and its owner setup to a proposed iteration 005. Retain the field evidence work and the independent review.
**Architectural pattern**: Extend the existing Control manager and Execute manager across the versioned home link.
**Quality features considered**: Deduplicate at home, distinguish command failure from notice failure, reject shared-home controls and exercise the mixed-version rollout.
**Effort estimate**: 35 points. Subtract five points for Disarm and two for Disarm-specific admin from B.
**Reversibility cost**: Low. Disarm uses the same command and audit records later.
**Trade-offs**: Seven points of headroom, but a known troublesome sensor can still require the owner to use Ring directly. The accepted private-page design stays open.

```mermaid
flowchart LR
    Agent --> Control --> Execute --> Ring
    Control --> Audit
```

### Option B: Reasonable — Enable private-page Disarm after testing

**Approach**: Add protected, per-request Disarm and the approved controls page to A. Any signed-in agent may explicitly request automatic Arm of an owned household. Disarm remains disabled by default, with fresh sign-in, a single-use request and dedicated bridge PIN. Investigate protected Dot input with synthetic credentials.
**Architectural pattern**: Both MCP and the protected Web page use the existing core managers. The home connector alone claims the command ID and calls Ring.
**Quality features considered**: Count wrong PIN attempts durably, cancel pending Disarm on restart, and audit late replies separately from later mode observations. The owner page shows effective rights and notice outcomes. A previous-version connector must keep delivering events before the rollout advances.
**Effort estimate**: 42 points including independent review and five points of rework. See the breakdown below.
**Reversibility cost**: Low to medium. Disarm can be switched off independently. Rolling back the deployment requires a schema-compatible image.
**Trade-offs**: The owner can approve a Disarm when safely able to use the page. Hands-free use in the car still depends on a client proving it can protect PIN entry and refresh owner identity. A late invoice or unavailable client session leaves its acceptance check open.

```mermaid
flowchart LR
    Agent --> Control
    Owner --> Web[Private confirmation] --> Control
    Control --> Execute --> Ring
    Control --> Audit
```

### Option C: By-the-book — Complete the wider roadmap across two iterations

**Approach**: Deliver B first, then verify public hybrid and all-in-one setup, broaden shared-household acceptance and finish the remaining incident administration and public release checks. Add a protected Dot adapter only if the synthetic feasibility test passes.
**Architectural pattern**: One command implementation, with separate protected client entry points and deployment-mode acceptance suites.
**Quality features considered**: Exercise localhost-only administration, local Disarm exclusion, clone-to-first-event timing, real shared-home visibility and a protected in-call approval with synthetic credentials.
**Effort estimate**: 53 points for the candidate scope, 11 above the cap. Follow B's 42 with four for owner-independent setup and its timed trial, two for broader shared-home acceptance, two for remaining delete-now/public release work and three provisionally for the Dot adapter.
**Reversibility cost**: Medium. A client-specific input integration needs ongoing compatibility testing.
**Trade-offs**: Broader release evidence and better coverage of the driving scenario if the client supports it. The estimate for a Dot adapter is conditional and must be revisited after the spike. This option requires a second iteration.

```mermaid
flowchart LR
    B[Controls and private page] --> Public[Public installation and shared-home trials]
    B --> Spike{Protected input verified?}
    Spike -->|Yes| Dot[Dot adapter and acceptance]
    Spike -->|No| Pending[Hands-free use stays pending]
```

### Capacity and inherited work

| Phase and owner | Proposed Option B work | Points |
| --- | --- | ---: |
| Planning · Planner and owner | Design, scope verdict and plan, outside the execution cap following 003 | — |
| Discovery · Implementer | Synthetic Dot feasibility (1). Establish evidence for LOW-event cost, Ring download destinations and owner playback quota use (2) | 3 |
| Implementation · Implementer | Confirmed Arm and lights with auto-off, adapter capability checks, once-only dispatch, negative cases and unknown outcomes (the 7-point carry from 003) | 7 |
| Implementation · Implementer | Automatic Arm eligibility and execution, before/after notices and three separately reported results | 2 |
| Implementation · Implementer | Private-page Disarm, protected PIN, single-use approval, durable lockout and restart cancellation | 5 |
| Implementation · Implementer | Owner controls, revocation, PIN management, searchable and paged history, folded-phone layout | 4 |
| Implementation · Implementer | Tamper-evident control and security records, write-once copy, chain verification, outstanding Ring-session and audit alerts | 6 |
| Verification · Implementer and owner | V02's four original field checks (2) and the owner-scheduled ChatGPT and Claude restart test (1) | 3 |
| Verification · Implementer | Two review regressions: all 64 stream slots and recovery, 32 MiB inclusive with clip keyframes | 2 |
| Verification · Implementer | Reproduce the three advisory cases: persistent device-label failure, unaudited battery-cap-only edit, valid permission form above 4 KiB. Use rework for verified fixes | 2 |
| Review · Reviewer | Pre-code control/PIN hardening, dependency advisory reconciliation, independent release review and regression evidence | 3 |
| Rework · Implementer | Corrections, reruns and review follow-up | 5 |

Total: 3 discovery + 24 implementation + 7 verification + 3 review + 5 rework = **42/42 points**. Track actual effort per task and field wait separately. If the reserve is insufficient, return to the owner for a scope change.

The [003 seed](../../iteration-004-seed.md) preserves each field pass condition: ten real HIGH/MEDIUM notification timings, actual alert email and SMS receipt, seven days without manual Ring re-login and the clock comparison, and the closed November bill including days in service. The [003 retrospective](../003/retro.md#improvement-actions) requires a separate restart trial for ChatGPT and Claude, comparing event IDs, gaps and duplicates per client. Outcomes remain open until observed.

For the three 30 November deferrals, measure LOW opt-in latency and cost before optimizing, establish valid upstream destinations before narrowing the media allowlist, and measure owner views/seeks against receiver quota before splitting limits. Option B budgets investigation. Bring justified implementation to the proposed 005 backlog for estimation. The [003 review](../003/review.md#gap-ledger) supplies the exact two test gaps and three advisory cases. A failed control or privacy guard blocks release.

Under B the full public setup and 15-minute local onboarding trial, extended shared-home field verification, remaining delete-now and public-release checks, and any verified Dot adapter are proposed for 005. Baseline ownership checks, locally disabled Disarm and existing shared-home read behavior are still tested in 004. Production remains subject to a separate owner release decision.

## Applicable Lenses

The owner confirmed the [iteration questionnaire](lens-applicability.json) on 5 December. The following decisions shape the options.

- **architecture-core**
  - Addressed: A and B reuse the core/home boundary. C adds a protected entry point after a feasibility check.
- **component-design**
  - Addressed: In B, Control authorizes and Execute claims the command before the Ring Adapter sends it. See the [component map](workshop/component-design.md).
- **requirements-nfr**
  - Addressed: All options preserve the 60-second unknown outcome, two-minute interactive approval and field acceptance thresholds. The capacity table reserves verification and review.
- **ui-ux**
  - Addressed: B delivers the [approved layout](workshop/ui-ux.md) and private confirmation. A postpones Disarm-specific controls.
- **security-compliance**
  - Addressed: B requires explicit per-request PIN approval, durable lockout and denial tests. C adds a second input surface only after testing its privacy.
- **data-storage**
  - Addressed: B links the action, timeout and late reply by command ID. A later observation cannot establish an earlier command outcome.
- **integration-api**
  - Addressed: A and B check the active connector's advertised capability before dispatch. A previously refused request cannot run after an upgrade.
- **devops-operations**
  - Addressed: Both control releases require the accepted Azure-first checkpoint and separate permission for any live test. C adds a public install and rollback trial.
- **observability-resilience**
  - Addressed: A and B report notice attempts and command outcomes independently. See the [failure trace](workshop/observability-resilience.md).

## Co-Design Record

### Agreed Arm flow

The existing MCP contract allows a caller to prepare an action for the owner to confirm. An agent that elects to arm autonomously must explicitly request automatic execution of Arm Home or Away. Omitting that choice preserves the existing interactive path. This distinguishes an agent asking what would happen from an agent asking the bridge to act.

```text
Agent requests Arm Home or Arm Away for a named household
  -> Bridge checks signed-in access, ownership, enabled control, lease and limits
  -> Prepare the plan with mode, monitoring and Ring exit delay
     Already in the requested mode? Return no_change without a Ring command.
     Away to Home? Verify the owner response for this household and transition.
     If the client cannot prove who answered, use the private owner page.
     Current mode unknown? Withhold automatic Arm Home.
     Interactive request? Obtain confirmation for this plan within two minutes.
     Automatic request? Attempt the advance notice, then proceed even if it fails.
  -> Bind source mode in the Arm Home plan. Recheck at confirm and immediately
     before the connector sends. A mismatch requires a new prepare and approval
     if now Away. With a valid plan, send at most once per command ID.
  -> Report done, not_done or unknown; audit the outcome
     For automatic arming, attempt the outcome notice.
     If the reply is lost, check status; never resend automatically.
```

A successful send or an exit countdown alone does not prove the final armed state. **Human-agreed:** Alon, 5 December 2026 at 23:39:53 Israel time (UTC+02:00), “Accept the Arm flow”. This acceptance covers the original flow. On 7 December 2026 at 01:08:58 Israel time (UTC+02:00), Alon amended it with “Require confirmation for Away to Home”. The owner-verification and mode-recheck steps above address [DRIFT-004-02](drift-log.md#drift-004-02--owner-confirmation-for-away-to-home).

### Agreed Disarm flow

After fresh sign-in by the same owner, the private page names the household and shows the expiry. The owner enters the dedicated bridge PIN and selects “Confirm Disarm”. Submitting the correct PIN at that prompt explicitly approves that one request. A verified protected in-call equivalent would name the household and explain the same consequence. A normal voice or chat turn is ineligible for PIN collection. Dot’s ability to support the protected interaction hands-free, including fresh sign-in, remains unverified.

```text
Agent requests Disarm for a named owned household
  -> Bridge checks owner, client control rights, enabled hybrid Disarm and supported input
  -> Prepare a two-minute, single-use request bound to owner, client and action
  -> Same owner signs in afresh, reviews the request and explicitly approves with PIN
     Wrong PIN, expiry, decline or restart before execution? No Ring command.
  -> Recheck authorization, lock, lease and limits; consume approval once
  -> Home connector sends at most one Disarm for the command ID
  -> Audit and report done, not_done or unknown. Never resend automatically.
```

**Human-agreed:** Alon, “Accept the Disarm flow”. Recorded 5 December 2026 at 23:51 Israel time (UTC+02:00).

After the 15-minute lock expires, the owner has five fresh attempts. The first wrong PIN leaves four tries. A fifth consecutive wrong PIN starts another 15-minute lock and raises a HIGH event. A correct PIN resets the failed-attempt counter to zero. Alon wrote “A cirrect attempt clears” and “Four tries left”, recorded 5 December 2026 at 23:56 and 23:58 Israel time (UTC+02:00), respectively.

The private bridge page may offer Disarm once its tests pass and the owner enables Disarm. Hands-free Disarm in Dot can follow independently once tests verify fresh owner sign-in and protected PIN entry that keeps the digits out of the agent, model, tool arguments and transcript. Both paths require explicit approval and the bridge PIN for each request. **Human-agreed:** Alon, “Yes accept your recomandation”, recorded 6 December 2026 at 00:04 Israel time (UTC+02:00).

Alon closed the [security discussion](workshop/security-compliance.md) with “move on”.

### Agreed component responsibilities

The agent chooses when to request automatic arming. Control prepares and authorizes commands using the Safety rules. Command persists consumed approvals and lock state. Web and Admin handle protected confirmation and owner settings through their respective managers. At home, Execute claims each command ID in the Outbox Store before Ring Adapter sends the command. The [full component map and responsibility table](workshop/component-design.md) identify the remaining participants and dependencies. **Human-agreed:** Alon replied “move on” to the proposed map, recorded 6 December 2026 at 00:16 Israel time.

### Agreed owner admin layout

All households appear on one page. Automatic arm eligibility is visible beside each client's control permission. The [screen notes](workshop/ui-ux.md) describe PIN setup, revocation, the phone layout and audit details. **Human-agreed:** Alon replied “move on” to this sketch, recorded 6 December 2026 at 00:40 Israel time. Displayed values are illustrative.

```text
Household controls                                      [Audit history]

Example home / Owned                           Alarm: Disarmed as of 18:40
  Automatic Arm Home or Away     Any signed-in connection
  Camera lights                  Owner confirms each change
  Disarm                         Off by default         [Enable Disarm]
  Bridge PIN                     Set                    [Change PIN]

  Connection    Automatic arm    Control permission       Access
  Agent A       Allowed          [x] Enabled              [Revoke]
  Agent B       Allowed          [ ] Disabled             [Revoke]

Shared household  /  Read only
  Alarm and light controls unavailable: shared household.

Recent activity                         [All agents v] [All outcomes v]
  18:41  Agent A  Arm Away  Outcome unknown              [View details]
                                                        [Older entries]
```

### Agreed command history

Alon replied “move on” to the [late result and timeout presentation](workshop/data-storage.md), recorded 6 December 2026 at 00:59 Israel time. Retain the timeout and append any matching execution reply. A later mode observation alone leaves the command outcome unknown.

### Agreed connector compatibility

Use the control actions advertised by the active home connector. Preserve mutually supported functions during an upgrade. Refuse an unsupported control before dispatch and show the owner how to upgrade. A later upgrade requires a fresh request. Alon replied “move on” to the [connector proposal](workshop/integration-api.md), recorded 6 December 2026 at 01:02 Israel time.

### Agreed rollout checkpoint

After an authorized Azure deployment, verify readiness, authenticated health, fresh household data and delivery with the previous connector before upgrading Hyper-V. Await an ordinary event if delivery evidence is missing. On a confirmed regression, pause and present a rollback option. Alon replied “move on” to the [rollout checkpoint](workshop/devops-operations.md), recorded 6 December 2026 at 01:04 Israel time.

### Agreed failure reporting

Alon accepted the [failure-reporting proposal](workshop/observability-resilience.md) with “move on”, recorded 6 December 2026 at 01:06 Israel time. A failed advance notice is disclosed in the outcome notice. The requesting agent receives separate results for both notice attempts and the command.

## Crew Recommendation

**Recommended: Option B.** It delivers the requested household controls and a usable private confirmation path within the cap, without depending on Dot voice support. Reserve the five rework points for hardening and review findings. Any spillover, additional client adapter or live rollout returns to the owner for a decision.

## Human Decision

- **Chosen option**: Option B — controls and private-page Disarm, 42 story points.
- **Decision verdict**: Alon wrote “design decision: option B”. Specrew recorded this choice on 6 December 2026 at 13:56 UTC under `i004-control-slice`. [Design decision](../../design-decisions.json)
- **Reason**: Alon chose the crew recommendation and supplied no additional rationale.
- **Modifications or instructions**: Use Option B as presented. Disarm ships off. Protected voice entry in Dot is a synthetic feasibility check. Live control tests and deployment require separate authorization.
- **Decision recorded in commit**: 9093a2955adb78783f1c899a3d4e3f33b035e172
