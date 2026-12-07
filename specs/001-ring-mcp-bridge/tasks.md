# Ring MCP Bridge tasks for iteration 004

The [approved plan](iterations/004/plan.md) assigns 42 points to 13 work items. The checklist uses the plan IDs as the execution ledger keys. The [003 checklist](tasks-iteration-003.md) preserves its task numbers and results. Use the [spec](spec.md), [control contracts](contracts/mcp-tools.md), [data model](data-model.md) and [design decisions](iterations/004/design-analysis.md) when writing tests.

## Hardening and discovery

- [ ] RV [assigned_to: Reviewer] [effort: 3] Before product code, review the actual concern rows in `iterations/004/quality/hardening-gate.md` against the control, PIN, restart and audit risks. Replace planning placeholders with concrete controls and resolve the retry and operations classifications. Capture independent review and the owner's required before-implement verdict. At release review, reconcile high/critical dependencies with the production lockfile, review the final change set and regressions, and cite the exact reviewed tree. Keep RV open between these milestones. (Trace: FR-024, FR-028, FR-035, FR-046)

- [ ] D01 [US5] [assigned_to: Implementer] [effort: 1] Exercise fresh same-owner sign-in, typed and spoken protected input with synthetic credentials in `bridge/dev/`. Inspect the model input, MCP arguments, logs and transcript for exposure. Record supported, unsupported or inconclusive with evidence in `iterations/004/quality/quality-evidence.md`. If the client cannot prove separation, keep the private page as the supported path and hands-free Disarm pending. (Trace: FR-027, FR-028)

- [ ] D02 [US2] [US3] [assigned_to: Implementer] [effort: 2] In `bridge/test/` compare sensor-heavy LOW opt-in latency and cost, inventory valid upstream media destinations from scrubbed evidence, and measure owner playback/seeks versus receiver quota. Record the three findings independently against the conditions in `iteration-004-seed.md`. Bring any proposed policy or implementation change back for estimation. (Trace: FR-008, FR-014, FR-018, FR-026, SC-001, SC-011)

## Household controls and administration

- [ ] C01 [US4] [US8] [assigned_to: Implementer] [effort: 7] Build the authenticated prepare/confirm flow in `bridge/src/core/clients/mcp-endpoint/`, the core Control manager and `bridge/src/connector/clients/core-link/`. Use a fake Ring adapter to exercise Arm Home/Away, capable and incapable lights, optional auto-off surviving restart, and an old connector without the advertised capability. Reject shared-home, revoked, disabled, expired, foreign or reused requests and lease loss. Race confirmations and count adapter calls. Preserve a timeout at 60 seconds and correlate late replies. Publish the additive control input/output schemas in `specs/001-ring-mcp-bridge/contracts/` and validate example requests and responses, including earlier interactive calls, `execution`, the private confirmation link and notice outcomes. The first milestone is one owned-home Arm from MCP to the simulated adapter and audit. (Trace: FR-022, FR-023, FR-024, FR-025, FR-026, FR-036, FR-046, FR-047, SC-004)

- [ ] C02 [US4] [assigned_to: Implementer] [effort: 2] Extend the C01 path and `bridge/src/core/clients/delivery/` for explicit automatic arming. With a fake connector, test signed-in read-only and media-only clients, shared-home and unauthenticated denials, a preview that sends nothing, rate limiting at execution and Ring's exit delay. For read, media and control clients, try interactive and automatic Arm Home. Reject agent-only confirmation and an approval bound to a different household or source mode. Change the mode before confirm and again in a separate case after core approval but before home dispatch. Cover stale state, refusal, expiry, same-owner private-page approval and a verifiable owner response from a supporting client. Count zero automatic sends for Away to Home, one confirmed send, and one automatic send from Disarmed. Fail each notice independently, assert a single command, and report all three results under its ID. Include advance-notice failure in the owner outcome message. (Trace: FR-023, FR-024, FR-030, FR-035, SC-004)

- [ ] C03 [US5] [assigned_to: Implementer] [effort: 5] Use `bridge/src/core/clients/web/`, the core Control manager and the command store to bind a two-minute approval to one owner, client and action. Test off by default, disabled locally, fresh owner sign-in, revocation at execution, correct/wrong PIN, concurrent submissions and restart cancellation. Five failures raise HIGH, lock for 15 minutes across restart, then permit five fresh tries. Use fake time and credentials. Verify that forged private-page submissions cannot approve a request or change the PIN. Confirm that only a salted slow PIN verifier with a recorded work factor persists and that logs and MCP traffic omit the PIN. (Trace: FR-027, FR-028, FR-041, FR-045, SC-004)

- [ ] U01 [US5] [US6] [assigned_to: Implementer] [effort: 4] Extend `bridge/src/core/clients/web/` and `bridge/src/core/managers/admin/` using the agreed household layout. Show effective rights per connection, shared homes as read-only, PIN setup/change and audit search with server paging. Test revoke-one/all and risky edits with fresh sign-in and typed confirmation, keyboard and theme behavior across phone/unfolded/desktop sizes, and preserving in-progress edits on unfold. Disable unavailable Disarm with its reason. (Trace: FR-031, FR-036, FR-039, FR-040, FR-041)

- [ ] A01 [US4] [US6] [assigned_to: Implementer] [effort: 6] Extend `bridge/src/core/access/audit/` and `infra/` to attribute control, confirmation, security and configuration entries and ship the hybrid write-once copy. Test chain and retention by class, duplicates after an interrupted copy, an accepted notice versus actual receipt, late command results, and Ring-session loss, chain mismatch and copy lag over one hour. Verify local-mode audit and its cloud-copy exclusion. Simulate failures before any approved operational test. (Trace: FR-035, FR-043, SC-009)

## Field evidence and carried regressions

- [ ] V02 [US2] [US6] [assigned_to: Implementer] [effort: 2] Enter observations in `iterations/004/quality/quality-evidence.md` using `iteration-004-seed.md`. Capture ten real events, HIGH within 10 seconds (p95 goal 5), MEDIUM within 30 seconds, and bridge p95 against 0.5 seconds. Verify Azure evaluation and actual email and SMS receipt against 15 minutes. Corroborate seven uninterrupted days without manual login and the original clock check. Reconcile the closed November bill with currency, days in service and the $30 ceiling. Report missing evidence separately. (Trace: FR-009, FR-042, FR-043, SC-001, SC-003, SC-010, SC-011)

- [ ] V03 [US2] [assigned_to: Implementer] [effort: 1] At the owner's scheduled restart, compare each real client's recovered IDs with the retained event log. Record each saved cursor, observation window and counts of missing and duplicate IDs in `iterations/004/quality/quality-evidence.md`, using redacted identifiers. Report ChatGPT and Claude separately and leave any unobserved result open. (Trace: FR-011, FR-042, SC-002)

- [ ] V04 [US2] [US3] [assigned_to: Implementer] [effort: 2] Add regression coverage in `bridge/test/`: fill all 64 stream slots across clients, reject the next stream with HTTP 429, disconnect and admit another. Deliver recorded media plus keyframes at exactly 32 MiB, then reject a combined size one byte over. Assert results through the published interfaces. (Trace: FR-010, FR-018, FR-020)

- [ ] V05 [US2] [US3] [US6] [assigned_to: Implementer] [effort: 2] In `bridge/test/`, reproduce persistent device-label lookup failure during delivery, a battery-cap-only edit missing from owner audit, and a valid camera-permission form larger than 4 KiB. For each, record the observed output, affected requirement and disposition in `iterations/004/quality/quality-evidence.md`. Route verified defects to RW. (Trace: FR-010, FR-020, FR-035, FR-039)

## Rework and release review

- [ ] RW [assigned_to: Implementer] [effort: 5] For each accepted finding, commit the failing regression before its fix, rerun affected and full checks and obtain independent review of the changed tree. Link findings and reruns in `iterations/004/quality/quality-evidence.md`. Return work beyond the five-point reserve to the owner before changing scope. (Trace: FR-024, FR-028, FR-035, FR-046)

## Dependencies and acceptance

1. RV has two checkpoints. Complete independent hardening review and cross the before-implement boundary before coding. D01 and D02 collect feasibility and measurement evidence. Protected in-call input may remain unavailable without blocking the private page.
2. C01 establishes the command identity, storage and connector interface used by C02 and C03. Serialize edits to shared control paths. U01 may use synthetic rows while A01 builds the audit copy, provided their file ownership stays disjoint. Connect both to real manager interfaces for integration acceptance.
3. V02 field observations can proceed independently of implementation. V03 requires the owner's restart window. V04 and V05 can use isolated fixtures. Record field waiting time separately from actual effort.
4. RW uses the reserved five points. Bring fixes back through RV. Freeze scope before the final round. The Azure-first rollout checkpoint, a deployment decision, and owner-present authorization for each real alarm or light test remain separate. Automated tests use fakes.

## Bidirectional traceability

Traceability check passed for all 13 plan IDs, 42 points and 60 links to 33 requirements and success criteria. Owners, story labels and estimates match the plan. Each checkbox maps its plan ID to requirements. The table reverses that mapping across the iteration scope.

| Requirement or criterion | Tasks |
| --- | --- |
| FR-008 | D02 |
| FR-009 | V02 |
| FR-010 | V04, V05 |
| FR-011 | V03 |
| FR-014 | D02 |
| FR-018 | D02, V04 |
| FR-020 | V04, V05 |
| FR-022 | C01 |
| FR-023 | C01, C02 |
| FR-024 | RV, C01, C02, RW |
| FR-025 | C01 |
| FR-026 | D02, C01 |
| FR-027 | D01, C03 |
| FR-028 | RV, D01, C03, RW |
| FR-030 | C02 |
| FR-031 | U01 |
| FR-035 | RV, C02, A01, V05, RW |
| FR-036 | C01, U01 |
| FR-039 | U01, V05 |
| FR-040 | U01 |
| FR-041 | C03, U01 |
| FR-042 | V02, V03 |
| FR-043 | A01, V02 |
| FR-045 | C03 |
| FR-046 | RV, C01, RW |
| FR-047 | C01 |
| SC-001 | D02, V02 |
| SC-002 | V03 |
| SC-003 | V02 |
| SC-004 | C01, C02, C03 |
| SC-009 | A01 |
| SC-010 | V02 |
| SC-011 | D02, V02 |

Coverage here means planned verification. FR-045 covers local Disarm exclusion and gated controls. Full self-hosted onboarding and the broader shared-home field trial are proposed for 005. D02 measures the three inherited review questions before any production change. A field check remains open until its original pass condition is observed.
