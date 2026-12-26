# Drift Log: Iteration 004

**Schema**: v2

<!--
  Markdown authoring note (Specrew lifecycle convention):

  When you add new drift events to this file, watch for MD032 (blanks-around-lists).
  A sentence ending with a colon, immediately followed by a bullet list, is the most
  common violation. Always put a BLANK LINE between the colon line and the list:

      BAD:                              GOOD:
      Resolution steps:                 Resolution steps:
      - Step one                        <— blank line here
      - Step two                        - Step one
                                        - Step two

  The F-033 pre-boundary markdownlint gate runs markdownlint-cli --fix on .md
  changes before every boundary-sync write, so most violations auto-fix — but the
  blank line you write in the first place avoids the cleanup churn.
-->

## Summary

**Total drift events**: 17
**Resolution rate**: 15/17 dispositions recorded. DRIFT-004-09 and DRIFT-004-10 await disposition. Review confirmed the changes for DRIFT-004-12 through DRIFT-004-14. Claude passed the archive recovery and alert changes in run-20261222-005148166-dcee79cf. DRIFT-004-11 is deferred and unresolved. Independent verification of the lockout alert changes passed. Live Arm verification remains pending.
**Specification drift**: DRIFT-004-02 amends FR-023 and FR-030 for Away to Home. DRIFT-004-08 clarifies FR-028 and FR-035 for undelivered lockout notices.

## Events

### DRIFT-004-01 — Specify sync recorded the amendment without opening a crossing

- **Observed**: At 2026-12-03T23:07:01Z the iteration 004 Specify sync succeeded on `c4ccf1a` and reported `pending_verdict_has_pending: false`. The session moved to Specify. The four sync-generated records were committed in `bf5efbd`.
- **Resolution**: On 4 December Alon relayed the reviewer's explanation for Specrew 0.40.0. After an iteration closeout the next crossing is Plan. A later iteration's Specify or Clarify sync can record a session position without opening a crossing. Clarification proceeds one question at a time in conversation. Each answer goes into the spec with Alon's words and its timestamp.
- **Approval scope**: Present the [3 December amendment](../../spec.md#amendment-for-iteration-004--3-december-2026) from `c4ccf1a` and every [clarification answer](../../spec.md#clarifications) as explicit items covered by Alon's iteration 004 plan verdict. The subsequent plan approval covered those inputs.
- **Class closure**: Specrew's pending-crossing output identifies whether a verdict can be captured. For 004, check the plan packet against the amendment and each dated answer before requesting the plan verdict.

<!--
  Every new ### DRIFT-... event includes:

  - **Class closure**: the executable mechanism that makes the next instance impossible or loud

  If the change fixes only this instance, write NONE — <why class closure is not in scope>.
  A bare Resolution: FIXED is not class closure.
-->

### DRIFT-004-02 — Owner confirmation for Away to Home

- **Observed**: Round 4 finding `finding-b6782ef5d92ab797` identified that FR-023 and FR-030 permitted an automatic Arm Home request to reduce coverage in a household already armed Away.
- **Resolution**: On 7 December 2026 at 01:08:58 Israel time (UTC+02:00), Alon decided “Require confirmation for Away to Home”. The spec, Arm flow, MCP contract and C02 acceptance checks now record that decision.
- **Class closure**: C01/C02 must exercise read, media and control callers against a fake connector. Reject agent-only confirmation, a decision for another owner or transition, and a source-mode mismatch at core confirmation or final home dispatch. Assert zero calls without valid owner confirmation and exactly one after confirmation. These are planned checks pending implementation.

### DRIFT-004-03 — State page ahead of the authorized phase

- **Observed**: At `53c4143`, the before-implement sync refused with `iteration-state-truth-gate`. The state page showed `before-implement` while the authority record showed `tasks` and no pending crossing.
- **Resolution**: On 7 December 2026 Alon authorized the correction with “Set iteration 004 Current Phase to tasks and retry once”. Changed only the Current Phase line in the state page, from `before-implement` to `tasks`.
- **Class closure**: The existing state-truth gate detects a mismatch before opening the crossing. This records authorization for one sync retry.

### DRIFT-004-04 — Audit anchor and archive progress representation

- **Observed**: On 13 December the A01 implementation of FR-035 and SC-009 reused the locked audit_chain counter row. The feature data model describes an audit_anchor table and per-entry shipped flags.
- **Resolution**: Keep the sequence and hash immediately before the oldest retained entry in the counter row. Advance the copied sequence only after matching or appending the entire contiguous batch. Store UTC day and byte position with the hashed entry so a lost acknowledgement cannot duplicate a prefix. Legacy event entries stay readable with no claim of historical verification. No change to the retention periods or local-mode cloud exclusion.
- **Class closure**: The migration contract checks nullable additions in both dialects. Retention, missing tails, altered entries, interrupted appends, conflicting bytes and local mode have regression coverage. Azure policy behavior and the SQL Server matrix still require independent verification.

### DRIFT-004-05 — Implementation approval could not be verified at review launch

- **Observed**: On 13 December 2026 a live review request with explicit feature and iteration arguments returned `review-campaign-active-iteration-unresolved`. Using the project root and active session resolved iteration 004. Run `run-20261213-154826428-02515cd2` stopped before Claude invocation with `review-budget-verdict-not-confirmed`. No review evidence was produced and no budget was spent.
- **Evidence**: The ledger records the before-implement verdict for `f17dc59` at 15:36:47 UTC on 7 December. The matching typed message is present in the prior Codex conversation at 15:36:52 UTC. The launcher reported that it could not confirm that message in Claude history. Review-round approval no longer funds a run.
- **Resolution**: On 14 December (Israel time) the owner repeated the approval. The ledger already held it and recorded no duplicate. The governed retry invoked Claude and published a [partial review](quality/quality-evidence.md#rv--claude-review-of-00b0bdc). The launch issue is resolved. Review sign-off remains open.
- **Class closure**: Check the invocation and the persisted review verdict separately. A successful launch can still produce an incomplete review.

### DRIFT-004-06 — The Ring client has passed the dependency exception threshold

- **Observed**: On 13 December 2026 the [audit exception](../../../../scripts/audit-exceptions.json) still allowed the high advisory for ip through werift 0.22.4. The [supply-chain policy](../../implementation-rules.yml) sets the endpoint at a Ring client shipping werift 0.25. The registry now offers ring-client-api 15.0.0 with werift 0.29.3. The audit gate still accepted the exception.
- **Evidence**: The [production dependency check](quality/quality-evidence.md#rv--production-dependency-check-13-december-2026) records the original audit and the [upgrade checks](quality/quality-evidence.md#rw--ring-client-15) cover the replacement.
- **Resolution**: Ring client 15.0.0 removes ip and supplies push-receiver 4.4.0. Retired the ip exception and the temporary push override from DRIFT-002-16. Preserved the owner's mediabunny 1.62.1 pin. RV still needs independent review of the changed tree.
- **Class closure**: The audit now blocks a recurrence of this advisory. Other exceptions still need their expiry conditions checked at release review. The sign-in tests block socket connections to guard against future transport changes.

### DRIFT-004-07 — Follow-up review of the sign-in fix did not start

- **Observed**: Claude returned a partial review of 00b0bdc. After the regression and fix commits, request `run-20261213-225245395-011d2b2b` for 2a16c8d returned `review-budget-verdict-not-confirmed` before invocation. The shell exited zero. The request produced no spend or review evidence.
- **Evidence**: The latest budget grant `grant-2aff306093a6e0e713ba` counts two rounds from 7 December 15:36:47 UTC. The spend ledger shows invocations at 7 December 16:24:26 and 13 December 22:45:03 UTC. The launcher cited verification of the original verdict. The owner had already repeated the implementation approval, and the hook reported the boundary was authorized. The allowance and the verification error are separate observations.
- **Allowance reset**: The owner typed the reset approval on 14 December. Specrew applied `reset-ae3842c53e16ae708f4e` at 07:30:53 UTC for one fix round and one verification round.
- **Follow-up**: The 1,800-second request `run-20261214-073112284-897e3aae` and the default 600-second request `run-20261214-073132352-b9c45358` both stopped before invocation with `review-budget-verdict-not-confirmed`. The sender record reports `turn-not-found` with empty host and turn identity. The successful 13 December launch logged `legacy-record-no-sender-fields` for the same 7 December approval. Repeating the boundary phrase previously created no new authorization. The reset therefore resolved the allowance only. Neither request spent a round.
- **Resolution**: On 14 December Specrew 0.40.0-beta41 accepted the existing authorization and invoked Claude at 10:32:01 UTC. Run `run-20261214-102109287-aad22e79` completed with [one minor finding](quality/quality-evidence.md#rv--claude-review-of-29fa179). No further reset or boundary approval was required. This resolves the launch issue only.
- **Class closure**: Check the new review's digest, command results, coverage and verdict before sign-off. Never apply the partial result to the fix.

### DRIFT-004-08 — Lifetime of undelivered lockout notices

- **Observed**: Finding `52597f3da5e77075` showed that a permanently missing or shared household left a notice retrying every minute.
- **Resolution**: On 14 December Alon agreed to [reduce retries and bound the wait for ownership](../../spec.md#session-2026-12-14). Keep a permanent loss distinct from an inventory gap. Audit each undelivered outcome before removing the notice.
- **Class closure**: Exercise the lock expiry, confirmed shared ownership, unknown ownership at 30 days, restored ownership and failed audit writes in the Disarm store tests.

### DRIFT-004-09 — Dot reports conflicting error codes for a busy history read

- **Observed** — In the [15 December Dot report](quality/quality-evidence.md), four concurrent history reads exposed an outer `INVALID_ARGUMENT` around a retryable `CONNECTOR_BUSY` with a two-second hint. All four succeeded on serial retry. A caller relying on the outer label could abandon a valid read.
- **Requirement citation** — FR-004, FR-026 and the [error catalog](../../contracts/errors.md). The catalog permits contention on Ring history. Its row describes a media transfer holding the slot. The [shared transfer slot](../../../../bridge/src/core/clients/connector-link/media-transfer.ts) also admits direct reads one at a time, so overlapping history alone can encounter contention. The [history tool description](../../contracts/mcp-tools.md#get_history-iteration-003) omits this retry case.
- **Investigation** — The [read endpoint](../../../../bridge/src/core/clients/mcp-endpoint/read-tools.ts) maps connector contention to `CONNECTOR_BUSY`, retryable with a two-second hint. The [local host test](../../../../bridge/test/host/paired-camera.test.ts) verified that envelope on a history read during a photo transfer. The layer producing the other label remains unknown.
- **Resolution** — Open. Compare a redacted MCP result and the outer client classification for the same overlapping read. Check that the delay survives and the identical request succeeds after release. Until then serialize history pages and honor the structured retry hint. Do not retry a genuine argument error.
- **Class closure**: NONE — The local test ends at the MCP response. It cannot detect a subsequent change by an integration.

### DRIFT-004-10 — Published event descriptions rule out optional LOW push

- **Observed** — The [15 December addendum](quality/quality-evidence.md) records a direct LOW motion trigger. The exposed [get_events description](../../../../bridge/src/contract/events-tool.ts) says LOW events are never pushed. The [priority field](../../../../bridge/src/contract/event.ts) also omits optional LOW delivery. The published [set_push_filter description](../../../../bridge/src/contract/inquiry-tools.ts) explicitly supports it.
- **Requirement citation** — FR-009 and FR-010 distinguish defaults from client opt-ins. The [MCP tool contract](../../contracts/mcp-tools.md) dates the absolute rule to iteration 002. FR-047 covers the published schemas.
- **Investigation** — For ordinary motion, [delivery](../../../../bridge/src/core/clients/delivery/delivery.ts) excludes dropped, store-only and late events. An explicit household push applies when no client rule matches. A matching [client preference](../../../../bridge/src/core/access/settings/push-preferences.ts) can enable or mute eligible LOW delivery. Albert reported no settings changes during the observation. The rules in force at dispatch remain unknown.
- **Resolution** — Open. Align tool and priority descriptions and regenerated public schemas with optional LOW delivery. Keep policy unchanged. To distinguish a configured push from a routing fault, correlate the historical household action and client preference for the same event. The webhook log alone cannot resolve this.
- **Class closure**: NONE — Description consistency is untested. On 15 December, 95 local tests passed across the delivery, events-read and MCP events suites, including default LOW suppression, explicit push, store-only and client-specific opt-in. These tests verify behavior without checking that published descriptions agree.

### DRIFT-004-11 — Ring recorded a doorbell press missing from the recovered events

- **Observed** — During the [16 December core restart](quality/quality-evidence.md), Ring history recorded the owner's press. Dot reached the end of its log without finding the press. The recovery summary accounted for six LOW events. A contiguous sequence cannot identify an event that never received a sequence number.
- **Requirement citation** — FR-008, FR-009, FR-011, FR-013, FR-042 and SC-002. An eligible doorbell press is HIGH and must remain readable after recovery. Late events retain priority and contribute to the summary.
- **Investigation** — Azure reported image tag `77cf043`. The [ingest logic](../../../../bridge/src/connector/managers/ingest/ingest.ts) in that revision and in the current tree skips community push and history for camera events covered by an active pairing. Those rely on signed callbacks. For other cameras, [history mapping](../../../../bridge/src/connector/access/ring-adapter/ring-mapping.ts) requires a usable identifier and time. [Direct history](../../../../bridge/src/connector/access/ring-adapter/direct-history.ts) can expose rows using alternate identifiers. The live connector revision, pairing, effective rule, upstream identifier and callback or catch-up outcome for this press have not been verified. These are investigation paths only.
- **Second client** — Claude independently reached the same end sequence and confirmed the missing doorbell. Its cursor resumed at the next sequence without an epoch change. In revision `77cf043`, a new connector session makes catch-up due on the next scheduler check. A summary covering the time of the press does not establish that a camera history scan succeeded.
- **Follow-up** — Roughly six hours later Claude reported no further doorbell entry. A different filter name and incomplete LOW coverage leave additional summaries unverified. A recovery group containing a HIGH event inherits HIGH priority in the deployed revision.
- **Resolution** — Deferred by Alon on 20 December 2026. [Maintainer decision](../../../../.squad/decisions.md#2026-12-20--iteration-004-field-deferrals). SC-002 failed and remains unaccepted. The 13:10:05 UTC callback is uncorrelated. The cause remains unproven. Codex owns the [first-priority 005 regression and repair](../../iteration-005-seed.md#required-deterministic-regression). Finish the tail check across all priorities. Correlate the press privately with the connector's source selection, callback receipt or camera history checkpoint, outbox and core append outcome. Preserve household rules and deduplication across sources.
- **Class closure**: NONE — On 16 December 105 local tests passed across history normalization, Ring mapping, ingest, event management and cursor reads. These do not demonstrate recovery of this live press. A regression should exercise the identified failure during core downtime and require exactly one readable HIGH doorbell and correct recovery summary coverage when late.

### DRIFT-004-12 — Revoked client can match another listing

- **Observed**: Claude finding-59e0fac328113ea3 on 10b1edc. In an isolated check with identical synthetic redirect URIs, ListedAgents.byRedirectUris returned the first listing, then the second after revocation of the first. This establishes rematching at lookup only. Continued use of an issued token was not demonstrated.
- **Requirement citation**: FR-030, FR-031 and FR-039. Revoking one connection must end its access without transferring its identity or rights to another listing.
- **Resolution**: Fixed locally. The issuer pins the listed identity at registration, checks its current authorization on use and omits the binding from replies. Before reseeding, legacy registrations bind once against the previous listing without extending their lifetime. Ambiguous or missing identities fail closed and can require re-registration.
- **Class closure**: [Issuer tests](../../../../bridge/test/issuer/issuer.test.ts) cover conflicting redirects, loopback port changes, legacy migration, revocation, refresh and a separate usable client. [Adapter tests](../../../../bridge/src/core/clients/issuer/grants-adapter.test.ts) check the metadata boundary.

### DRIFT-004-13 — Expired uncopied entries can disappear without an archive warning

- **Observed**: Claude finding-35c6a39745f5e797 on 10b1edc. With in-memory SQLite, fake time and an offline archive, a control entry aged from 89 to 91 days and a security entry from 364 to 366 days in separate trials. In each, purge and another monitor cycle cleared lag to zero with mismatch zero. Restoring the archive copied no entry. A separate available-archive control copied the 89-day entry.
- **Requirement citation**: FR-035, FR-043 and FR-045. Hybrid audit copies, class-specific retention and copy lag reporting must work together. Local mode has no external copy.
- **Resolution**: Fixed locally. Keep 90 and 365 day retention. A hybrid purge now records the highest expired sequence without a confirmed copy in the same transaction. The heartbeat and alert rule signal audit_copy_gap until an operator [acknowledges that specific gap](../../../../infra/README.md). No expired payload is retained. Earlier losses cannot be reconstructed this way.
- **Class closure**: [Audit tests](../../../../bridge/test/core-access/audit-integrity.test.ts) exercise both expiry classes, restart and resumed shipping. Local operation keeps its original expiry behavior. [Deployment tests](../../../../bridge/test/infra/core-deployment.test.ts) check the alert rule.

### DRIFT-004-14 — Cancelled cleanup leaves a camera-light timer active

- **Observed**: Claude finding-21dd186bb42562d1 on 10b1edc. A fake camera and in-memory outbox returned done for light_off with and without cancellation immediately after applying the change. After simulated manual relighting, the light stayed on in the control case. In the cancelled case the previous timer switched it off at expiry.
- **Requirement citation**: FR-022, FR-023, FR-024 and User Story 4 scenario 5. A previous automatic switch-off must not act on a later manual activation after confirmed off.
- **Resolution**: Fixed locally. The connector suppresses the previous deadline durably before calling light_off and finishes the receipt with a separate timeout. Only a known not_done restores the deadline. If the outcome is uncertain the old timer remains suppressed to protect a later manual activation.
- **Class closure**: [Simulated light tests](../../../../bridge/src/connector/managers/execute/execute-light.test.ts) cover cancellation, interrupted storage, restart, manual relighting and explicit refusal. No command is resent for cleanup.

### DRIFT-004-15 — Daily archive can stall after a partial day expires

- **Observed**: Major finding finding-2119c900cad47027 in run-20261221-235653814-3818c28c on d87fc7e. If an uncopied 08:00 entry expires while a 20:00 entry for the same UTC day survives, [transfer](../../../../bridge/src/core/access/audit/archive.ts) still uses the surviving row’s original nonzero byte offset. The [append implementation](../../../../bridge/src/core/access/audit/blob-archive.live.ts) rejects a missing or shorter blob. Repeated attempts at the same row can prevent newer copies for that chain. This is a code review finding. No production occurrence or runtime reproduction is claimed.
- **Requirement citation**: FR-035, FR-043 and FR-045. Hybrid audit copying and integrity must continue after retention expiry without concealing the missing copy.
- **Resolution**: Fixed locally. Migration 27 records a confirmed physical end position with each copied sequence. On an unconfirmed partial-day purge, [recovery](../../../../bridge/src/core/access/audit/archive-resume.ts) uses the actual blob length, checks the confirmed lower bound and pins the adjustment before writing. Verification uses the same adjustment. Original hashed positions, retention and the separate incident warning remain intact.
- **Class closure**: [Reproduction and regression](../../../../bridge/test/core-access/audit-resume.test.ts) use appendArchive with an isolated target on SQLite and Azurite on SQL Server. They exercise missing and short daily blobs in both classes, a lost receipt, retries across restart, the next UTC day, gap acknowledgment and missing confirmed data. See [evidence](quality/quality-evidence.md#rw--partial-day-archive-recovery).

### DRIFT-004-16 — An audit mismatch hides the copy gap in the alert reason

- **Observed**: Nonblocking note finding-e82639afceab3a06 in the same run. The [health query](../../../../infra/modules/bridge-health.kql) selects audit_chain_mismatch before audit_copy_gap. When both flags are present the alert fires with only the first reason.
- **Requirement citation**: FR-035 and FR-043. Operators need to recognize both integrity and copy problems.
- **Resolution**: Fixed locally. The [rule](../../../../infra/modules/bridge-health.kql) reports audit_chain_mismatch_and_audit_copy_gap before either individual audit branch. The [operator guide](../../../../infra/README.md) describes the combined response.
- **Class closure**: The [deployment test](../../../../bridge/test/infra/core-deployment.test.ts) checks the combined predicate, its ordering and the healthy filter. This is a query text check. No live query or notification ran. Actual alert receipt remains in V02.

### DRIFT-004-17 — Retrospective scaffold produced six pending reviewer drafts

- **Observed** — On 26 December 2026 the retrospective scaffold protected the accepted reviewer artifacts and wrote six untracked `.pending` drafts. Governance counted those drafts as changes to the reviewed tree.
- **Evidence** — The dependency draft’s fresh npm audit metadata showed 0 high, 0 critical, 15 moderate and 2 low findings. The generator incorrectly reported 2 high or critical findings in its summary.
- **Resolution** — Alon compared the drafts with the accepted artifacts and directed their deletion. Codex deleted only the six drafts and verified that the working tree was clean. The accepted [code map](code-map.md), [dependency report](dependency-report.md), [coverage evidence](coverage-evidence.md), [review diagrams](review-diagrams.md), [reviewer index](reviewer-index.md) and [security surface](security-surface.md) remain the record.
- **Class closure**: NONE — the drafts and the wrong summary count come from Specrew's own generator, so no project guard applies; reported to Specrew.

### Resolution Strategies (Unused)

The following resolution strategies remain available if drift is detected later in execution:

- **spec-updated**: Update the spec to reflect implementation choice
- **implementation-reverted**: Revert implementation to match spec
- **deferred**: Mark drift as deferred to next iteration
- **human-decision**: Escalate to Alon for resolution

### Notes

- This artifact was scaffolded before review starts so drift can be logged immediately when detected.
- Replace the zero-drift summary with real counts when the first drift event is recorded.

### Workshop notes for iteration 004, 3 December

Owner statements, 3 December 2026, Israel time (UTC+02:00).

- 00:24:36 “we are talking about Camera lights, smart home lights are not part of Ring”
- 00:28:25 “PIN just for DISARM”
- 01:22:31 “he can either ask me or do it for me”
- 01:23:40 “PIN and confirm is required for disarming”
- 22:06:56 “Yes, arm can be happened automatically, but disarm requires user approval and preferable a pin code”

Original working notes, preserved verbatim.

~~~~markdown
# Design analysis for iteration 004

Design discussion opened on 3 December 2026 against the deployed merge commit `77cf043`. The [feature requirements](../../spec.md) and [field acceptance seed](../../iteration-004-seed.md) are the baseline. Iteration scope and estimates are pending.

## Problem Framing

Alon confirmed that an agent may arm automatically without asking on each occasion. Every Disarm requires explicit user approval. Alon earlier said “PIN and confirm is required for disarming” and later described the PIN as preferable. Whether that changes the existing mandatory PIN requirement in FR-028 is open.

Workshop note, 3 December, product discussion still open. Alon described an agent noticing that the household may have forgotten to arm after the last person left. In this example, 20–30 minutes without detected movement, lights being off and camera observations inform the agent’s judgment. Alon said “he can either ask me or do it for me.” These are examples of evidence, not a fixed automation rule. Acting without confirmation on that occasion would change the current arming requirement in FR-023. The owner’s intended delegation boundary is still open. This example concerns arming only.

An owner who can already query Ring and receive events and camera media wants to arm an owned household, disarm it privately and operate a supported camera light. A lost reply must leave the owner able to identify which action was requested and whether its outcome is known. Repeating an arm or disarm command can have a real consequence in the home.

| Operation | Owner interaction | Acceptance to design for |
| --- | --- | --- |
| Arm Home or Away | The agent may ask the owner or arm automatically. The conditions for delegation remain open. | For an interactive request, the existing spec binds a two-minute, one-use confirmation to the user, client and exact action. Report an unknown outcome after a timeout and never automatically resend the command. |
| Disarm | Alon confirmed “PIN just for DISARM”. When enabled, the same owner signs in afresh and enters the bridge PIN on the bridge page. | Keep the PIN out of the MCP client and model. Persist wrong attempts and lock expiry across restarts. Cancel pending disarm on restart. Keep disarm disabled by default and unavailable in local all-in-one mode. |
| Camera light | Confirm the named camera, on or off, and an optional auto-off time. | Offer the action for a camera with a controllable built-in light. Shared households retain read-only access. |
| Administration | Extend the existing owner page to manage client rights, PIN and control settings, revocation and audit history. | Identify which sensitive actions need fresh sign-in and typed confirmation. Trace a control request from preparation to its reported outcome. |

The owner reports a week of real notifications and use of recorded and on-demand media. Preserve those capabilities. The timing sample, alert email receipt, soak, clock comparison and November invoice retain the [original pass conditions](../../iteration-004-seed.md). The real-client restart test remains owner-scheduled. Self-hosting polish is the owner's lowest priority among the features discussed.

## Key Design Decision Points

1. **Disarm after a PIN lock expires.** Five wrong attempts lock disarm for 15 minutes and raise a HIGH event. The [data model](../../data-model.md) leaves open how many attempts become available after expiry. Consider a fresh five-attempt window, or one attempt followed by another 15-minute lock on failure until a correct PIN resets the count. The owner has not selected a policy.
2. **Authorization and outcome.** Establish where household ownership, control scope, configuration, single-instance ownership and current device capability are rechecked before sending. The installed Ring library exposes the methods. Base-station acceptance, actual monitoring and exit-delay reporting, camera light support and the response to a lost link still need evidence.
3. **Administrative scope and capacity.** Size owner controls and audit work alongside carried field acceptance and review follow-ups before allocating the 42-point capacity. The earlier seven-point estimate covered confirmed arming and lights only. It excluded PIN disarm.

The pre-plan quality resolver selected a bounded custom profile. Review the MCP and connector contracts, private confirmation page, audit storage and recovery paths. The independent hardening review precedes implementation. Live alarm, light and restart tests need a scheduled owner-approved window.
~~~~
