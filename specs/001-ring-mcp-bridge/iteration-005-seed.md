# Iteration 005 seed

## Priorities from the 15 December 2026 Dot pilot

These are planning inputs for the next iteration. Iteration 004 remains active.

1. **Trace delivery and report health per subscription.** Correlate eligible events with their routing decision, delivery attempts, HTTP outcomes and independent client receipts when available. Distinguish live delivery from replay, suppression and chat posting. Show the last success, last failure and oldest pending delivery for each subscription. A consumer should be able to investigate gaps without advancing a read cursor. Keep missing receipt evidence explicit.
2. **Correct LOW guidance.** Align the event tool descriptions, priority field and published schemas with optional LOW delivery under household and client rules. Verify that the published wording agrees with default suppression, opt-in and store-only behavior. Preserve delivery policy. See DRIFT-004-10 in the [drift log](iterations/004/drift-log.md).
3. **Preserve retryable contention through Dot.** Compare the same busy history call at the MCP response and Dot integration. Locate where the outer error becomes `INVALID_ARGUMENT`. Verify that `CONNECTOR_BUSY`, retryability and the delay reach the caller and a serial retry succeeds after release. Keep genuine argument errors distinct. Track any change needed outside the bridge separately. See DRIFT-004-09 in the [drift log](iterations/004/drift-log.md).

## Evidence to carry forward

Keep the [SC-001 targets](spec.md) of HIGH ≤10 s (p95 goal 5 s) and MEDIUM ≤30 s. Use the [field observations](iterations/004/quality/quality-evidence.md) to distinguish latency among arrivals from coverage among eligible events. A claim of complete live delivery requires reconciliation for each subscription and priority over a fully observed interval. Restart and link recovery have their own SC-002 checks.
