# Design Analysis — Ring MCP Bridge / Iteration 005

**Feature**: 001-ring-mcp-bridge
**Iteration**: 005
**Date**: 2026-12-27
**Spec**: [Ring MCP Bridge](../../spec.md)

This proposal uses the [005 seed](../../iteration-005-seed.md), the [owner's 14 answers](../../product-review-2026-12-27.md) and the [current specification](../../spec.md). It leaves iteration 004 closed, the feature open and the formal plan undecided.

## Problem Framing

On 16 December the connector stayed up during the core outage. The recovery summary at sequence 13669 accounted for six LOW events. Both readers missed the known HIGH doorbell press at 09:03:44 UTC. The later live press at 09:27:08 UTC worked. The callback at 13:10:05 UTC remains uncorrelated. The [V03 field test](../004/quality/quality-evidence.md) failed SC-002 and remains unaccepted. Later visibility in official history cannot establish when the record first became available or where the original callback went missing.

The first objective is to retain a confirmed press exactly once even when the callback, recording metadata and reconnect arrive in different orders. Neither an empty queue nor a contiguous log proves coverage. The synthetic model informed these choices. Only an integrated regression and a separately authorized field retest can establish recovery in their respective environments.

## Key Design Decision Points

1. Where can the system atomically associate sources with a stable event ID and survive a crash before acknowledgement?
2. Which evidence proves two observations refer to one press? Recording IDs and trigger IDs differ. An overlapping interval alone cannot identify a press.
3. How can a later callback supply exact timing to readers who already saw an estimate without creating a second event or summary member?
4. How much capacity should remain available for recovery before considering image work?

## Alternatives

### Option A: Simplest — replay the home queue

**Approach**: Strengthen resend and acknowledgement handling for callbacks already durably queued at home. Keep existing history selection.

**Architectural pattern**: Persistent outbox with idempotent consumption.

**Quality features considered**: Restart safety, compatibility and low storage cost. A press absent from the callback stream can still disappear.

**Effort estimate**: 10 recovery points.

**Reversibility cost**: Low.

**Trade-offs**: This reuses the smallest number of components. It addresses only the buffered case and cannot meet the history-only requirement. Use it as a diagnostic control.

```mermaid
flowchart LR
  Trigger --> Outbox --> Log
```

### Option B: Reasonable — reconcile at the home connector

**Approach**: Keep provider-specific matching near the existing authorized adapters. Save the source associations, stable event ID, outbox entry and scan progress transactionally. Let the core enforce unique retention and recovery accounting. Use a backward-compatible evidence update keyed by the original ID.

**Architectural pattern**: Source adapters, transactional outbox and idempotent core writes.

**Quality features considered**: Coverage, permission isolation, restart safety, honest timing and compatibility. A bounded metadata scan through the shared limiter must leave live delivery responsive.

**Effort estimate**: 22 recovery points.

**Reversibility cost**: Medium. Older readers must tolerate new evidence fields. Preserve mappings and acknowledged rows on downgrade.

**Trade-offs**: Local matching limits disclosure and uses the existing connector in both deployment modes. This adds durable state and requires explicit handling of ambiguous matches, delayed history and mixed versions.

```mermaid
flowchart LR
  Callback --> Match
  History --> Match
  Match --> Outbox --> Log --> Readers
  Match --> Unresolved
  Log --> Summary
```

### Option C: By-the-book — keep a separate core observation log

**Approach**: Send authorized observations from each adapter to a second durable core log and rebuild canonical events from that log.

**Architectural pattern**: Event sourcing with a materialized view.

**Quality features considered**: Reproducibility and central diagnostics, with more sensitive state to protect, expire and migrate.

**Effort estimate**: At least 32 recovery points.

**Reversibility cost**: High.

**Trade-offs**: Independent replay could help if several connectors must reconcile one source. It expands the protocol and retention surface. With the other 14 protected points it exceeds capacity even before media work.

```mermaid
flowchart LR
  Adapters --> Observations --> Projection --> Log
  Observations --> Replay --> Projection
```

## Applicable Lenses

The [iteration questionnaire](lens-applicability.json) is a technical assessment for this design. It covers the existing user interface and upgrade path alongside the recovery changes. It makes no new workshop confirmations.

- **requirements-nfr**
  - Addressed: The exact-trigger and history-only tests below distinguish measured times from estimates. A leaves absent callbacks uncovered. B and C must meet FR-013 summary and SC-002 completeness checks.
- **ui-ux**
  - Addressed: B keeps the existing tools. Display the estimate flag with the recording interval and make exact evidence discoverable by event ID after a late callback.
- **security-compliance**
  - Addressed: B must check the account, grant period, household, device, available lens and event kind before association and publication. Reject revoked and cross-scope matches. Keep provider identifiers private. C stores more sensitive evidence.
- **data-storage**
  - Addressed: B commits the association and outbox together. Test rollback and migration with retained cursors, pending rows and acknowledgements. C needs a second log and an expiry policy.
- **integration-api**
  - Addressed: B bounds shared-limiter scans and supports old readers. Check delayed pages, revoked access and replay without assuming matching callback and history IDs.
- **devops-operations**
  - Addressed: The proposed B rollout tests the previous connector first. Deployment and field interruption each require separate owner authorization. See Later field decision.
- **architecture-core**
  - Addressed: B keeps source interpretation at home and canonical retention in the existing core. C adds a central projection and a protocol change.
- **component-design**
  - Addressed: The B diagram assigns matching to the connector and summary accounting to the core. Persist associations before advancing a scan checkpoint.
- **observability-resilience**
  - Addressed: Measure coverage, failed batches, retry age and unresolved evidence for both readers. A healthy link cannot resolve a missing event. Exercise the restart points below.

## Crew Recommendation

**Recommended: Option B.**

The home connector can compare the available evidence while the core is unavailable. It already has the authorized account context. The core can keep the existing log authoritative for both readers. Protect 36 of 42 points. Leave six points unallocated for the owner to decide separately. Draft PR #2 would also require recovery verification, a specification amendment and a fresh estimate that fits.

### Proposed order and capacity

The [capacity configuration](../../../../.specrew/iteration-config.yml) allows 42 story points. Estimates include enabling work. They confer no task assignments or release approval. The seed names Codex as the proposed Implementer and Claude as independent Reviewer for DRIFT-004-11.

| Order | Proposed work and evidence | Role | Points |
| --- | --- | --- | ---: |
| 1 | Define exact and estimated time, identity, later correction and summary semantics for FR-008, FR-009, FR-011, FR-013 and FR-042 | Spec Steward and Planner | 2 |
| 2 | Reproduce the six-row omission and a duplicate on naive replay. Separate buffered, absent and delayed callbacks | Implementer | 4 |
| 3 | Persist associations, outbox and progress. Scan paged official metadata on reconnect and retry delayed visibility | Implementer | 9 |
| 4 | Prove the two-reader SC-002 regression, correction, crash safety and summary invariants below | Implementer and Reviewer | 7 |
| 5 | Exercise [deferred resilience controls](../004/quality/hardening-gate.md) with simulated failures and mixed versions | Implementer and Reviewer | 5 |
| 6 | Reconcile [V02 evidence](../../iteration-004-seed.md) against SC-001. List gaps requiring later authorized observation | Implementer | 3 |
| 7 | Independent regression review, expected rework and evidence review | Reviewer and Implementer | 6 |
| Optional | Amend US3 and FR-016, adapt only the eligible parts of draft PR #2, verify synthetic stills and access boundaries | Spec Steward, Implementer and Reviewer | 6 |

Protected phase estimates are 2 planning, 4 discovery, 24 implementation and verification, 3 review and 3 rework. The optional slice adds 1 planning, 4 implementation and verification, and 1 review. If estimates grow, keep the image work in draft and revisit scope with the owner before exceeding 42. General delivery tracing, per-subscription health, LOW wording and contention handling remain unallocated.

### What would establish recovery

1. Run the [seed regression](../../iteration-005-seed.md#required-deterministic-regression) against the integrated bridge with a disposable store, fake Ring interfaces and clock. Keep home running. Capture two independent cursors, stop the simulated core, inject a known HIGH press, advance beyond two minutes and reconnect. Repeat with a home-link interruption. Preserve the failing control.
2. Require one late HIGH `doorbell.ding` with the exact fixture trigger and stable ID in both complete traversals. Verify one HIGH `bridge.events_recovered` for that batch, exact count, sequence and occurrence bounds, and membership by household and ID. Check the single-member and six-LOW-plus-one-HIGH cases. Suppress individual late pushes.
3. Separately withhold the callback. If official history confirms a press, recover it as HIGH, retain the recording interval and label its occurrence estimated. Exclude estimates from latency scoring. An eventual matching callback adds exact evidence to the same ID. Preserve the original summary evidence and expose the correction, with no second press, alert or accounting. Never use this case to pass the exact-time test.
4. Exercise delayed and reordered pages, overlapping recordings, multiple distinct presses, revised pre-roll and ambiguous matches. Preserve distinct triggers. Surface unresolved evidence and fail coverage claims when identity cannot be established. Test revocation and mismatched routing. Cover the 24-hour catch-up limit, rate limits, durable checkpoints and completion of delayed batches.
5. Replay after restart at each write and acknowledgement boundary. Verify the 10-second resend, reconnect timing, retained cursor positions and no repeated control actions. Confirm lease loss and timer recovery, audit-chain continuity and copy-lag alerts. With an older connector retain supported reads, media and delivery and refuse unsupported controls before dispatch.
6. For V02, match eligible IDs to independent live receipts by subscription. Check HIGH ≤10 s, HIGH p95 goal 5 s, MEDIUM ≤30 s and bridge processing p95 ≤0.5 s. Keep mailbox and simultaneous clock evidence separate. Mark missing evidence unknown. Separate replay, chat posting and replacement observations from original live measurements.

### Conditional still-image amendment

Keep agent-facing frames at most 1280 pixels on the longest edge. Permit larger, correctly proportioned event stills only for a selected, protected item delivered to an explicitly approved and authenticated external service such as KnownFaces. Preserve FR-018 through FR-021, existing camera grants and the inline byte cap. Keep recognition external.

Review draft PR #2 at `c0b00f6` for lens selection, resolution hints and bounded fallback after HTTP 400. Use synthetic circles, grids and fine lines to compare decoded dimensions, proportions and retained detail at the receiver. Check unknown and mismatched lenses, cache separation, denied and revoked grants, byte limits and mixed versions. No real photos or new grants.

### Later field decision

Before requesting any live action, report the tested commit, local results, data migration, rollback steps and stop conditions. Keep the existing hosting model and budget. No new paid services. Require separate owner authorization for deployment and for a controlled outage.

After an authorized deployment, verify delivery with the previous connector before any connector upgrade. For a later retest, wait for both readers to save current cursors and baseline health. Keep the connector running, interrupt only the core for an agreed bounded interval above two minutes, and have the owner press once at a recorded time. Restore promptly on any unexpected impact. Compare source evidence, both logs, the summary, independent receipts and a repeat scan. Keep field acceptance open until the evidence is reviewed.

## Human Decision

- **Chosen option**: Option B — reconcile at the home connector.
- **Decision verdict**: The owner confirmed the design choice “let it be B” for the recovery proposal. Plan approval is a separate step.
- **Decision recorded in commit**: 4e7a93a3ee466a0550290e57bf7eec3e11611140
- **Reason**: B targets missing callbacks within capacity. A cannot recover an undelivered callback. C exceeds capacity and adds complexity. B needs persistent state, careful matching and verification.
- **Current confirmation**: On 27 December 2026 at 15:11:27 Israel time, the owner's representative relayed “yes” to adopting the displayed reasoning and “let it be B” (local turn ledger, line 933). This is the source of the reason above.
- **Earlier evidence**: The hash at line 927 of the local turn ledger matches “design decision: option B” at 05:18:54 Israel time. The draft last written at 05:19:25 associated that choice with iteration 005. The earlier turn contains no reason, iteration number or commit. Timing and the draft support that association.
- **Audit gap**: The [design decision register](../../design-decisions.json) contains only the iteration 004 control decision. Its commit cannot establish the 005 choice. No new register entry was made.
- **Scope**: The six-point image-quality allocation remains a separate, open owner decision. This design choice grants no lifecycle verdict.
