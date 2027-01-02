# Hardening Gate: Iteration 006

**Schema**: v1
**Gate ID**: `pre-implementation-hardening`
**Feature Ref**: `specs/001-ring-mcp-bridge/spec.md`
**Iteration Ref**: `specs/001-ring-mcp-bridge/iterations/006`
**Requested Review Class**: `strongest-available`
**Effective Review Class**: `independent host, gpt-6.3-astra in codex-cli 0.180.0, class not attested`
**Overall Verdict**: `ready`
**Approval Ref**: `—`
**Reviewed By**: Codex, first checkpoint, `ready with corrections` on `303c43e` and again on `5335720`. The last corrections are in the text, and Codex reads them at the code review
**Reviewed At**: 2026-12-31T18:45:57Z

<!--
  Concern Review schema (validator-enforced):
  - Status MUST be one of: `addressed` | `not-applicable` | `deferred-with-approval`. The validator
    rejects placeholder values like `tbd`. Pick a real status per concern before implementation.
  - When Status is `addressed`: EvidenceBasis = `planning-time-analysis`, RuntimeEvidenceStatus =
    `pending-post-implementation`, ExpectedControls = concrete controls you will enforce.
  - When Status is `not-applicable`: EvidenceBasis = `not-applicable`, RuntimeEvidenceStatus =
    `not-needed`, ExpectedControls = `—`. Rationale must explain WHY this concern does not apply.
  - When Status is `deferred-with-approval`: same evidence fields as `addressed`, AND the Approval
    column must reference an approval record (decision or defer) with a recorded human approval.
  - Overall Verdict is computed: `ready` when every concern is addressed/not-applicable/deferred-
    with-approval; `blocked` otherwise. Update the metadata above when you change the table.
-->

## Concern Review

| Concern | Category | Status | Evidence Basis | Runtime Evidence Status | Expected Controls | Blocking | Rationale | Approval |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `security-surface` | `security` | `addressed` | `runtime-evidence` | `recorded` | The audit check still finds a changed, emptied or removed entry in the protected part. The chain starts again only after the released version ran, and never without a record in the one-year audit and a notice to the owner. Updated dependencies pass the audit gate. Notices and logs carry no private identifiers. | `true` | R01 must not turn a missing check value into a way to hide a change. D01 closes known gaps. | `—` |
| `error-handling-expectations` | `robustness` | `addressed` | `runtime-evidence` | `recorded` | A failed restart of the chain rolls back completely and is tried again. Events do not wait for the check of the old section, and they are stored also after a mismatch. A household that is unknown now is not the same as one that may not receive pushes. A silent core still raises an alert. | `true` | R01, F01 and A01 change what happens after a failure. Each has a test for the failure and for the normal case. | `—` |
| `retry-idempotency-requirements` | `resilience` | `addressed` | `runtime-evidence` | `recorded` | A second start does not restart the chain again. A saved push arrives once after its household returns. Overlapping reads never move a saved place back. | `true` | R01, F01 and F02 repeat work after a restart, a reconnect or an overlap. | `—` |
| `test-integrity-targets` | `verification` | `addressed` | `runtime-evidence` | `recorded` | Each correction has a test that fails without it. R01 and F02 run on a real SQL Server and not only on SQLite. The tests for R01 include a changed, an emptied and a removed entry, which must still fail. | `true` | The review of 005 found evidence that claimed more than its tests checked. The Reviewer compares each claim with its test. | `—` |
| `operational-resilience-concerns` | `operability` | `addressed` | `runtime-evidence` | `recorded` | The core works with the previous home before the home is upgraded. Going back and upgrading again works on one filled database. Migrations, speed on slow storage, steps, way back and stop conditions are in the report before the owner decides. Each health problem raises its own alert. | `true` | V01 prepares the first deployment since 2 December. V02 needs the owner's approval and may stay open. | `—` |

## Lens Activation (Planning Baseline)

| Lens Ref | Activation | Planned Evidence Path |
| --- | --- | --- |
| `security-baseline@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/006/quality/lenses/security-baseline.md` |
| `robustness-baseline@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/006/quality/lenses/robustness-baseline.md` |
| `test-integrity@v1.0.0` | required | `specs/001-ring-mcp-bridge/iterations/006/quality/lenses/test-integrity.md` |

## Independent review, first checkpoint

Codex read the rules, the plan and the code at `303c43e` without running tests. Its verdict was "ready with corrections". The Implementer checked each point against the code. The rules changed much after that: the restart now has two steps. On 31 December 2026 the owner allowed one more check of the corrected text, see [below](#follow-up-check). The controls below belong to the acceptance of the tasks they name.

| Control | Codex found | Correction | Task |
| --- | --- | --- | --- |
| H1 | A changed event with cleared check values could pass as an entry of the released version | An unprotected entry must have exactly the form that the released version writes. The first protected entry must link to the anchor. The entry after the anchor must be gone if the head entry is gone | R01 |
| H2 | A normal empty chain without a protected entry would count as a mismatch | A section without protected entries may miss any number of entries. The same holds if the new version itself deleted them all, so that the anchor is the head. Tested on both databases | R01 |
| H3 | The check at the start of the process is too early, because the lease comes later | The check runs in each lease term, before links and maintenance. A test takes over the lease while an old transaction is still open | R01 |
| H4 | A failed restart followed by a new event leaves a mix that no later try accepts | A short first step starts the new protected part at once and saves the old section. The check of the old section runs later in the background and can be repeated. Events never wait for it, because an event that waits at home for more than two minutes becomes a late summary | R01 |
| H5 | An audit mismatch stops the sending of saved recovery pushes, because both are in one maintenance run. `77cf043` does not have this problem | The pushes are sent also when the purge fails | R01 |
| H6 | Two restarts in 30 minutes, or an outage, could hide a notice. The log filter would drop the new field | One alert for each restart entry, for 24 hours, read from the database. The field is added to the allowed log fields | R01, A01 |
| H7 | A changed alert query could lose the case of a silent core. The present test treats "no sample" as impossible | The first step stays without a grouping key. Each reason stands alone, and the combined reason goes away. Tests cover no data, repeated runs and separate recovery | A01 |
| H8 | The first send of a push does not check the permission again. `77cf043` has the same short gap | The permission is checked directly before every webhook send and every stream write. "Unknown now" goes through all retry paths separately. A saved push waits while a newly connected home still owes its inventory, but not while the home is offline | F01 |
| H9 | A comparison of the event number alone would block a client after a change of the epoch | The epoch is compared first, then the number. Tests cover two first reads at once and a late read of an old epoch | F02 |
| H10 | The deployment report lacks a rehearsed way back, limits for stopping and proof of the lease change | Going back and upgrading again is rehearsed on one filled database, with saved pushes, the audit check, the deletion and both home versions. The report names the image to go back to, measurable stop limits, the way out of a failed migration and the proof that the lease changed. The first step of the restart takes at most 5 seconds on slow storage [P]. The steps for upgrading again after going back stop the released core first, and the report says what happens to a doorbell press during that stop | V01 |

### Follow-up check

Codex read the corrected text at `5335720`. It found H2, H4, H7, H9 and H10 settled. It confirmed the two steps, also after a crash between them, for two sections in a row and for an empty section. The Implementer accepts all its corrections:

| Control | Still open at `5335720` | Correction | Task |
| --- | --- | --- | --- |
| H1 | After a normal deletion, a changed last entry could still pass as an entry of the released version | The chain stores the number of its last protected entry. Every entry up to it must be protected | R01 |
| H3 | A paused transaction of the released version can end after the restart. Its deletion can leave a hole if the clock was set back | Both give a mismatch and lose no alert. The steps for upgrading again stop the released core first. Tests cover both orders of the lock | R01, V01 |
| H5 | If the purge fails, a saved push could be sent after its 24 hours | The query has its own time limit | R01, F01 |
| H6 | Two restarts between two samples gave one notice | The sample names every restart of the last 24 hours, and each gets its own alert | R01, A01 |
| H8 | After a reconnection, a saved push could use the old permission of a household | It waits until the new inventory is stored. While the home is offline nothing changes | F01 |

### Why F03 moves to iteration 007

The first check showed three gaps in the frame rules:

- A picture taken up to one second before the deletion could still pass.
- The released core already sends the planned "drop" signal for a normal request. A picture would then be lost and the battery used again.
- A picture that is being taken during the deletion could come back into memory.

A safe version needs its own capability and message on the link.

## Size and scope

| Task | Approved plan | Codex |
| --- | ---: | ---: |
| R01 | 5 | 8 |
| A01 | 2 | 3 |
| F01 | 2 | 3 |
| V01 | 4 | 5 |
| F03 | 2 | 5 |
| All other tasks | 27 | 27 |
| Total | 42 | 51 |

The Implementer agrees with these estimates and proposes **46 points without F03**. F03 moves to iteration 007. Its finding `cfa2c62b` exists in `77cf043` too, so a deployment does not make it worse. The owner answered "OK, we can have it a bit bigger", and the plan now has 46 points.

## Notes

The computed verdict `ready` means only that the plan covers the five concerns. Codex gave a conditional sign-off twice before the code. Its last code review ended with findings, and the sign-off rests on the decision of the owner.

Since 2 January 2027 the table says `recorded`, because the results are in the [quality evidence](quality-evidence.md): R01, F01, F02 and A01 for the tests, V01 for the rehearsal and V02 for the field. These findings limit what the controls reach. All are open and go to iteration 007:

- `security-surface`: `d3de856d`, `41d4d8ee`, `de3dbf2a` and `ec691c6f` concern the audit check. `8a2e1c82` and `bd967564` concern the last check of a household.
- `error-handling-expectations`: `14113cbd`, a restart notice can come twice.
- `retry-idempotency-requirements`: `05e5da18`, `795fc24c` and `4f9b7c53` concern saved pushes.
- `test-integrity-targets`: `53b5ea65`, a way around the effort check.
- `operational-resilience-concerns`: `03b2469e` and `af188887`. H10 missed its limit of 5 seconds once in the rehearsal, which the owner accepted (DRIFT-006-02). A press after an outage at home took an hour to come back, which the owner accepted as a known limitation.
