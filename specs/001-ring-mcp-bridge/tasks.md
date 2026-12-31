# Ring MCP Bridge tasks for iteration 006

The [approved plan](iterations/006/plan.md) assigns 42 points to 11 work items. The checklist uses the plan IDs as the execution ledger keys. The [005 checklist](tasks-iteration-005.md) preserves its results. The IDs below belong to 006, also where 005 used the same ones. Use the [spec](spec.md), [connector link](contracts/connector-link.md), [data model](data-model.md) and [design decisions](iterations/006/design-analysis.md) when writing tests. Claude implements and Codex reviews.

## Rules and hardening review

Goal: the contract text exists and is reviewed before any code changes.

- [ ] P01 [US6] [assigned_to: Spec Steward] [effort: 2] In `data-model.md` (audit chain and anchor) and `contracts/connector-link.md` (frame request), write the text for R01 and F03. For R01 name the two signs that the released version ran, the exact conditions for a restart, its record in the `audit-1y` chain and the text of the owner's notice. For F03 name how the maximum age of a frame is calculated and when an upgraded home drops a frame. This text is ready before the hardening review. After the owner's `before-implement` approval, add a check in `scripts/` that fails when a finished task in an iteration plan has no actual effort, and run it in the CI. Add `bridge/test/core-access/event-media.test.ts`, `bridge/test/core-access/media-handoff.test.ts` and `bridge/test/link/direct-media-size.test.ts` to `.specrew/verification-plan.json`. Show that the check fails on a plan with a missing value. (Trace: FR-035, FR-043, FR-046)

- [ ] RV [US2] [US6] [assigned_to: Reviewer] [effort: 4] Three checkpoints, all by Codex. First, before any code, review the five concern rows in `iterations/006/quality/hardening-gate.md` against the P01 text, and name any missing control. Second, after V01, review the pushed commit in at most two rounds, run a named set of tests and cite the exact tree. A finding blocks only if the change makes something worse than `77cf043`. Third, after V02, compare the field evidence with its claims. If something still blocks after the second round, work stops and the owner decides. (Trace: FR-011, FR-013, FR-035, FR-043, FR-046)

## Foundation - Dependencies

Goal: the audit and licence gates pass, and every later test runs with the new versions.

- [ ] D01 [US2] [US7] [assigned_to: Implementer] [effort: 2] In `bridge/package.json`, `package.json` and `package-lock.json`, update `ws` to 8.23.4 or a newer fixed version, and make the lock file really contain a fixed `tar`. A missing `tar` also makes the audit gate pass, so check the installed package and not only the gate. Keep `ring-client-api` at 15.0.0. `scripts/audit-gate.mjs` and `scripts/license-gate.mjs` pass with the npm version of the CI. Then run the whole test matrix, the browser checks, the image build with `scripts/image-smoke.mjs`, and messages between old and new `ws` in both directions. (Trace: FR-038, FR-042)

## User Story 6 - Audit and health alerts

Goal: the owner can go back and upgrade again without breaking the audit, and hears about each health problem. Independent test: one filled database goes through new, released and new, and a second problem gives its own alert.

- [ ] R01 [US6] [assigned_to: Implementer] [effort: 5] Commit the failing tests first, in `bridge/test/core-access/audit-integrity.test.ts` and for SQL Server and SQLite. One filled database goes through the new, the released and again the new version. In one run the released version adds events, and in the other it deletes expired protected entries. Then add the restart in `bridge/src/core/access/audit/`, under the lock of the chain and before the first new event, with its record in `audit-1y`, as P01 describes. A new forward migration adds the table for old sections. Test a second start, a failure in either step, a second time back and forward before the first section is checked, new events after it, and the 30-day deletion across it. A changed, an emptied and a removed entry inside the protected part must each still fail. Show the owner's notice. (Trace: FR-035, FR-046)

- [ ] A01 [US6] [assigned_to: Implementer] [effort: 2] Change `infra/modules/bridge-health.kql` so that it returns one row for each active problem, and `infra/modules/monitoring.bicep` so that each problem has its own alert state. In `bridge/test/infra/alert-query.test.ts`, the test for `a81967df` passes without its known-failure mark. Test every pair of an audit problem and a Ring or home problem, a silent core, no data at all, and recovery of one problem while another stays. Build the Bicep files. Write the new monthly cost into the cost table of the feature plan. (Trace: FR-043, SC-010)

## User Story 2 - Event delivery

Goal: no recovery message is lost, and no client goes back to old events. Independent test: both failing tests pass, on SQL Server too.

- [ ] F01 [US2] [assigned_to: Implementer] [effort: 2] In `bridge/src/host/core-service.ts` and `bridge/src/core/clients/delivery/delivery.ts`, make "the household is not known now" and "the household may not receive pushes" two different answers. Commit the failing test first, in `bridge/src/core/clients/delivery/delivery.test.ts`: a recovery push fails, the household is missing from one inventory and returns, and the push arrives once. Also test a household that is really withdrawn, a shared household, a restart in between, and the end of the retention time. (Trace: FR-013)

- [ ] F02 [US2] [assigned_to: Implementer] [effort: 2] In `bridge/src/core/access/subscriptions/cursor-store.ts`, move the comparison of the saved place into the write itself, for SQL Server and SQLite. Commit the failing test first, in `bridge/test/core-access/cursor-store.test.ts`: two overlapping transactions on a real SQL Server end in both orders, and the later place wins each time. Test the first read of a client and a change of the epoch too. (Trace: FR-011)

## User Story 3 - Deleted camera frames

Goal: nobody receives a frame from before the owner's deletion. Independent test: the frame is refused with an upgraded home and with the home of `77cf043`.

- [ ] F03 [US3] [US6] [assigned_to: Implementer] [effort: 2] In `bridge/src/core/managers/media/media-handoff.ts`, always send the maximum age that P01 describes, taken from the stored time of the last deletion and the retention time. In `bridge/src/connector/access/ring-adapter/direct-capture.ts`, drop a frame that is too old. After a deletion, the core asks an upgraded and connected home once for each camera to do that, without a call to Ring. Commit the failing tests first, in `bridge/test/core-access/media-handoff.test.ts` and `bridge/src/connector/access/ring-adapter/direct-capture.test.ts`. Cover a connected home, a reconnect, a restart of the core, the home of `77cf043`, the retention time and a frame taken after the deletion. (Trace: FR-021, FR-037)

## Deployment and field evidence

Goal: the owner can decide on the deployment with full information, and the real home then proves the result.

- [ ] V01 [US2] [US7] [assigned_to: Implementer] [effort: 4] In `iterations/006/quality/deployment-report.md`, prepare the owner's decision. Fill a database at schema 18 with generated data of a realistic size, run all migrations and record the time. Repeat the main reads and writes on slow storage and compare them with the released version. Run both version orders: new core with old home, and old core with new home. Write the steps, the stop conditions, the way back, the photo limit after going back and the expected monthly cost. Separate "the released version still works" from "the upgrade can be undone". End with a question to the owner about a draft pull request, which starts the CI. After RW, bring the report up to date for the final commit. (Trace: FR-042, FR-045, FR-046, SC-011)

- [ ] V02 [US2] [US6] [assigned_to: Implementer] [effort: 5] Start only after the owner has approved the deployment, and the outage test separately. In `iterations/006/quality/quality-evidence.md`, record at least ten HIGH presses with a start time that does not come from Ring, one outage of the core and one dropped home link with a real press each, Dot's full list for a named period against the stored events, and a real alert by email and SMS. Report HIGH within 10 seconds (goal 5 at the 95th percentile), MEDIUM within 30 seconds, and the alerts within 15 minutes. Keep private data, exact event times and IDs out of git. Unknown stays unknown. Without a deployment this task stays open, and the owner decides again about SC-001, SC-002 and FR-043. (Trace: FR-042, FR-043, SC-001, SC-002)

## Rework

- [ ] RW [US2] [US6] [assigned_to: Implementer] [effort: 12] For each blocking finding, commit the failing test before the fix, rerun the affected and the full checks, and return the exact commit to RV. Record each result in `iterations/006/quality/quality-evidence.md`. Other findings go to the seed of the next iteration. If the work needs more than 12 points, stop and give the owner the choices with a range before more work. (Trace: FR-011, FR-013, FR-035, FR-043, FR-046)

## Dependencies and acceptance

1. The contract text of P01, then the first checkpoint of RV, then the owner's `before-implement` approval. No code or script changes before that. The controls H1 to H10 in the [hardening gate](iterations/006/quality/hardening-gate.md) belong to the acceptance of the tasks they name.
2. The rest of P01, then D01, R01, A01, F01, F02 and F03. They run one after the other, because their folders overlap. After R01 the order of A01 to F03 is free.
3. V01 needs all of them. The second checkpoint of RV and RW follow, and V01 then updates its report.
4. V02 needs an approved deployment. The third checkpoint of RV comes last.
5. Every correction starts with a test that fails without it. Tests use simulated Ring interfaces, generated data and synthetic images.
6. A pull request, a deployment, any use of a copy of live data, the outage test, a live Ring call and new costs each need the owner's separate approval.
7. Going above 42 points means asking the owner first. Recovery, resilience and review are never cut to make room.
8. The smallest useful delivery is P01, D01, R01 and V01, followed by review. It allows a deployment with a way back.

## Bidirectional traceability

Traceability check passed for all 11 plan IDs, 42 points and 31 links to 14 requirements and success criteria. Requirements, owners and estimates match the plan. The table reverses the mapping for the scope of this iteration. The other requirements of the spec were covered by earlier iterations, and their findings wait in the [seed](iteration-006-seed.md).

| Requirement or criterion | Tasks |
| --- | --- |
| FR-011 | F02, RV, RW |
| FR-013 | F01, RV, RW |
| FR-021 | F03 |
| FR-035 | P01, R01, RV, RW |
| FR-037 | F03 |
| FR-038 | D01 |
| FR-042 | D01, V01, V02 |
| FR-043 | P01, A01, V02, RV, RW |
| FR-045 | V01 |
| FR-046 | P01, R01, V01, RV, RW |
| SC-001 | V02 |
| SC-002 | V02 |
| SC-010 | A01 |
| SC-011 | V01 |

Coverage here means planned verification. A field check stays open until its original pass condition is observed.
