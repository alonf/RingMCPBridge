# Iteration 005 seed

The [27 December owner review](product-review-2026-12-27.md) records the 14 product answers for planning. Recovery comes first. Higher-resolution stills for explicitly authorized external services remain subject to a specification amendment. On 28 December 2026 the owner included them in the plan, after recovery. Keep the 1280-pixel agent limit and existing permissions.

## First priority for the 005 backlog · DRIFT-004-11

**Owner for the fix and regression test** — Claude (Implementer), by the owner's decision of 28 December 2026. Codex (Reviewer) should independently check the regression and evidence. The [maintainer decision](iterations/004/closeout-proposal.md) places V03 first in the backlog. Iteration start and release remain unauthorized.

**Failure** — The controlled outage recovery test failed. Ring history recorded the known HIGH doorbell press at 2026-12-16 09:03:44 UTC. The recovered bridge history lacked that press through the last observed sequence. A later live press succeeded. The callback at 13:10:05 UTC remains uncorrelated. The root cause is unproven. See [DRIFT-004-11](iterations/004/drift-log.md) and the [field record](iterations/004/quality/quality-evidence.md) at `ec2555e`. FR-008, FR-009, FR-011, FR-013, FR-042 and SC-002 apply.

### Required deterministic regression

1. Use an isolated core, persistent test store, continuously running home connector, fake Ring source and controllable clock. Use an eligible test household and a unique known HIGH doorbell ID. Save two independent reader cursors and record the mapping from the fixture ID to the bridge ID. Establish an empty backlog.
2. Stop only the simulated core. Inject the known press at 09:03:44 UTC on the fixture clock while the core is unavailable. Keep it in the source history. Advance beyond the two-minute late threshold. Restore the core, reconnect the same connector and run the recovery cycle to completion. Use deterministic completion signals and a bounded timeout.
3. Require exactly one retained `doorbell.ding` with the expected identity, original occurrence, HIGH priority and late flag. Read from both saved cursors through the last page. Each reader must find that same row exactly once. A contiguous sequence or an empty backlog alone cannot satisfy this test.
4. Correlate the retained row with a `bridge.events_recovered` summary for the same household and batch. Verify HIGH priority, exact member count, sequence bounds and occurrence bounds against the recovered rows. In the isolated single-event case require count 1, both sequence bounds equal to the row's sequence and both time bounds equal to its occurrence. A callback timestamp alone is insufficient.
5. Replay the same input and rerun recovery. Assert no second retained press or second accounting of the same press. Retain the failing reproduction and passing regression evidence. Include a negative control omitting the press from recovered history so the test detects the original failure. No live devices or cloud changes.

## Deferred field evidence · V02

The maintainer deferred the remaining evidence to the 005 backlog. Once authorized, Claude will reconcile the outstanding timing, field processing, mailbox and clock evidence under the [original conditions](iteration-004-seed.md). Preserve missing contemporaneous evidence as unknown. Label any replacement observation separately. RV remains with the 004 reviewer until sign-off.

## Priorities from the 15 December 2026 Dot pilot

Iteration 004 closed on 26 December 2026. These items remain candidates for planning.

1. **Trace delivery and report health per subscription.** Correlate eligible events with their routing decision, delivery attempts, HTTP outcomes and independent client receipts when available. Distinguish live delivery from replay, suppression and chat posting. Show the last success, last failure and oldest pending delivery for each subscription. A consumer should be able to investigate gaps without advancing a read cursor. Keep missing receipt evidence explicit.
2. **Correct LOW guidance.** Align the event tool descriptions, priority field and published schemas with optional LOW delivery under household and client rules. Verify that the published wording agrees with default suppression, opt-in and store-only behavior. Preserve delivery policy. See DRIFT-004-10 in the [drift log](iterations/004/drift-log.md).
3. **Preserve retryable contention through Dot.** Compare the same busy history call at the MCP response and Dot integration. Locate where the outer error becomes `INVALID_ARGUMENT`. Verify that `CONNECTOR_BUSY`, retryability and the delay reach the caller and a serial retry succeeds after release. Keep genuine argument errors distinct. Track any change needed outside the bridge separately. See DRIFT-004-09 in the [drift log](iterations/004/drift-log.md).

## Evidence to carry forward

Keep the [SC-001 targets](spec.md) of HIGH ≤10 s (p95 goal 5 s) and MEDIUM ≤30 s. Use the [field observations](iterations/004/quality/quality-evidence.md) to distinguish latency among arrivals from coverage among eligible events. A claim of complete live delivery requires reconciliation for each subscription and priority over a fully observed interval. Restart and link recovery have their own SC-002 checks.
