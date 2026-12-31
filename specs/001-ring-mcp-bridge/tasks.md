# Ring MCP Bridge tasks for iteration 005

The [approved plan](iterations/005/plan.md) assigns 113 points to 11 work items. The checklist uses the plan IDs as the execution ledger keys. The [004 checklist](tasks-iteration-004.md) preserves its results, including the V02 and V03 items that 004 left open. The IDs V02 and V03 below are the 005 items. Use the [spec](spec.md), [connector link](contracts/connector-link.md), [tool contract](contracts/mcp-tools.md), [data model](data-model.md) and [design decisions](iterations/005/design-analysis.md) when writing tests. Claude implements and Codex reviews.

## Hardening review

- [ ] RV [assigned_to: Reviewer] [effort: 4] Two checkpoints, both by Codex. Before product code, review the five concern rows in `iterations/005/quality/hardening-gate.md` against the recovery, identity, permission and still-image risks, and name any missing control. At release review, confirm that the D01 controls fail on the unfixed revision, reproduce the V03 results, inspect the I01 boundaries, reconcile high and critical dependency findings with `package-lock.json`, and cite the exact reviewed tree. Keep RV open between the checkpoints. (Trace: FR-011, FR-013, FR-016, FR-020, FR-034, FR-035, FR-042, SC-002)

## User Story 2 - Missed doorbell recovery

Goal: a press missed while the core or the home link was down appears exactly once, as HIGH and late, for every reader. Independent test: the V03 scenario passes with simulated Ring interfaces, a controlled clock and two readers, while both D01 controls fail on the unfixed code.

- [X] P01 [US2] [assigned_to: Spec Steward] [effort: 2] In `specs/001-ring-mcp-bridge/contracts/connector-link.md`, `contracts/mcp-tools.md`, `contracts/events.schema.json`, `data-model.md` and `schemas/event.schema.json`, specify an exact trigger time versus an estimated one with its recording interval, when a delayed callback counts as late, and membership of a recovery batch by batch ID. All fields are additive. State what a client that ignores the new fields shows, and what the core does with a connector on the previous link version. Validate example events for the exact and estimated cases with `npm run schemas:check`. (Trace: FR-008, FR-009, FR-011, FR-013, FR-046, FR-047)

- [X] D01 [US2] [assigned_to: Implementer] [effort: 4] Add `bridge/test/scenarios/paired-doorbell-recovery.test.ts` with disposable SQLite stores, simulated Ring interfaces, a fake clock and two readers with saved cursors. Configure the doorbell as an officially paired camera. Stop only the core, press at 09:03:44 UTC, withhold the signed callback, advance beyond two minutes and restore. Repeat with a dropped home link. Commit the failing results first: the press is absent and the six LOW events give a LOW summary. Add a second failing control in which inserting history and the late callback separately yields a duplicate. Keep an unpaired doorbell as a separate passing control. Cover history that appears only after the first scan and a history entry with `event_id` but no `ding_id_str`. (Trace: FR-008, FR-011, FR-013, FR-042, SC-002)

- [X] R01 [US2] [US8] [assigned_to: Implementer] [effort: 7] Add a forward migration in `bridge/src/connector/access/outbox-store/outbox-migrations.ts` and extend `outbox-store.ts` to keep source observations, the stable bridge event ID and scan progress, scoped by account, grant period, household, device, lens, kind and source ID. Write the association, the outbox entry and the progress in one transaction, with a unique constraint on each source ID. Test rollback at every write, reopening after a crash, migration and downgrade on a populated copy, pending rows, and expiry with the associated evidence. Keep raw Ring identifiers out of logs. (Trace: FR-008, FR-034, FR-036, FR-042, FR-045)

- [X] R02 [US2] [assigned_to: Implementer] [effort: 13] Separate a metadata-only official history read from the media download in `bridge/src/connector/access/ring-partner/event-media.ts`. In `bridge/src/connector/managers/ingest/ingest.ts`, use it as the second source for paired cameras on reconnect, through the shared limiter, for up to 24 hours, with a bounded overlap and retries for late history. Match a callback to a recording by camera, kind and interval, and leave ambiguous matches unresolved and reported. Never move progress past a missing page. At home, record a late callback for a press already recovered from history and send nothing to the core. The event keeps its estimated time. In `bridge/src/core/managers/event/` and `bridge/src/core/access/event-log/`, close each batch by its ID and keep a recovery push pending until it is delivered. Finish every batch, including one found by a later scan, with one `catchup_done`. Recheck pairing, grants and shared-home rules before publishing. Live delivery never waits for a scan. (Trace: FR-009, FR-010, FR-011, FR-012, FR-013, FR-014, FR-026, FR-042, FR-046, FR-047)

- [X] V03 [US2] [US8] [assigned_to: Implementer] [effort: 8] Make the D01 scenario pass on the integrated bridge in hybrid form, and extend it in `bridge/test/scenarios/` and `bridge/test/link/`. Both readers page to the end and find the same HIGH late press once. The HIGH `bridge.events_recovered` summary has count 1 alone and 7 with the six LOW events, with matching IDs, household, sequence and time bounds. Test the buffered, absent and delayed callback, the estimated time and a later callback that leaves it unchanged, overlapping recordings, two presses in one recording, reordered pages, revoked grants, another lens, a lost acknowledgement, repeated scans, and a restart at each write. Require an explicit incomplete-coverage result where the evidence cannot decide. Record counts per reader in `iterations/005/quality/quality-evidence.md`. In all-in-one form, check that a late event on an unpaired camera is recovered once in the event log, and record the missing live push as a known defect. A local pass does not accept the failed field test. (Trace: FR-008, FR-009, FR-011, FR-013, FR-036, FR-042, SC-002)

- [X] H01 [US2] [US6] [assigned_to: Implementer] [effort: 5] Exercise the operational controls deferred from 004 with injected faults, extending `bridge/test/core-access/`, `bridge/test/host/`, `bridge/test/infra/` and `bridge/test/link/`. Cover lease loss, timers after a restart, an audit-chain mismatch, a copy more than one hour behind, and the previous connector version against the new core. A lost lease must block controls. Reads, delivery and media keep working with the previous connector, and unsupported controls are refused before dispatch. Record each result against `operational-resilience-concerns`. (Trace: FR-012, FR-035, FR-042, FR-043, FR-044, FR-045, FR-046)

- [X] V02 [US2] [US6] [assigned_to: Implementer] [effort: 3] In `iterations/005/quality/quality-evidence.md`, match at least ten real event IDs from retained records to independent client receipts, under the conditions in `iteration-004-seed.md`. Report HIGH within 10 seconds (p95 goal 5), MEDIUM within 30 seconds and bridge p95 within 0.5 seconds separately. Reconcile the seven days without a Ring sign-in, the clock comparison, and actual email and SMS receipt within 15 minutes. Separate a missing receipt from a slow one and exclude outage samples. Leave absent evidence unknown and list any new observation that needs the owner's authorization. (Trace: FR-010, FR-014, FR-042, FR-043, SC-001, SC-003, SC-010)

## User Story 3 - Image quality for approved services

Goal: an approved service such as KnownFaces receives event stills in the camera's own proportions and with more detail, while agents keep the 1280-pixel limit. Independent test: synthetic images show the size, proportions and access boundaries without a real photo or a Ring call.

- [X] P02 [US3] [assigned_to: Spec Steward] [effort: 2] Amend User Story 3 and FR-016 in `specs/001-ring-mcp-bridge/spec.md`, the media section of `contracts/mcp-tools.md` and the frame rule in `data-model.md`. Agents receive at most 1280 pixels on the longest edge. A larger still goes only to a service the owner approved for that camera (FR-020), through an item grant (FR-018). Both keep the camera's proportions. Log the amendment in `iterations/005/drift-log.md` with the owner's decisions of 27 and 28 December 2026. (Trace: FR-016, FR-018, FR-020, FR-047)

- [X] I01 [US3] [assigned_to: Implementer] [effort: 6] Adapt draft PR #2 (`c0b00f6`) in `bridge/src/connector/access/ring-partner/snapshot.ts` and `event-media.ts`, and carry separate agent and service variants through `bridge/src/core/managers/media/` and `bridge/src/core/access/media/`. Take the ratio from the selected lens only, respect a lower resolution hint, and after HTTP 400 retry once at a smaller size in the same proportions. Verify with synthetic circles, grids and fine lines for square, 16:9, 4:3 and unknown ratios, decoded at the receiver. Test an unapproved service, another camera, a revoked grant, the byte limit, and that a cached service image never reaches an agent. Start only after V03 passes locally. (Trace: FR-016, FR-018, FR-020, FR-021)

## Rework

- [X] RW [US2] [US3] [assigned_to: Implementer] [effort: 54] For each accepted Codex finding, commit the failing regression before its fix in `bridge/test/`, rerun the affected and full checks, and return the changed tree to RV. Link findings and reruns in `iterations/005/quality/quality-evidence.md`. If the findings need more points than approved, report the new total to the owner first. (Trace: FR-008, FR-011, FR-013, FR-016, FR-018, FR-020, FR-042, SC-002)

## Dependencies and acceptance

1. The first RV checkpoint and the owner's before-implement approval come before any product code. The hazards K1 to K18 in the [hardening gate](iterations/005/quality/hardening-gate.md) belong to the acceptance of the tasks they name.
2. P01, then D01, R01, R02 and V03 in that order. The failing D01 results are committed before R01 changes any product file.
3. P01 and P02 edit the same contract files, so they run one after the other. I01 needs both P02 and V03.
4. H01 may run alongside D01 and R01, because it only adds tests under other folders. V02 reads existing records and may run at any time. V03, H01, V02 and RW take turns writing the quality evidence file.
5. On 28 December 2026 the owner decided that if recovery outgrows its 22 points, iteration 005 is extended and the image work stays in it. After the hardening review the owner chose the reduced scope at 53 points. The Reviewer estimated 57, which the owner approved with `before-implement`. The rework after the second review raised it to 66, the rework after the third to 77, the rework after the fourth to 83, the rework after the fifth to 89, the rework after the sixth to 95, the rework after the seventh to 98, the rework after the eighth to 104, the rework after the ninth to 108, the rework after the tenth to 112 and the rework after the eleventh to 113. The owner approved each. Going above 113 points means reporting the new total to the owner first. Recovery, resilience and review are never cut to make room.
6. All tests use simulated Ring interfaces and synthetic images. A pull request, merge, deployment, live Ring call, outage, device action or real photo needs the owner's separate authorization.
7. The smallest useful delivery is P01, D01, R01, R02 and V03, followed by review.

Two results stay open after local tests pass. The failed outage test (SC-002) needs a deployment and a retest with a real press. Whether Ring returns undistorted, more detailed stills, and whether recognition improves, needs a deployment and a live check.

## Bidirectional traceability

Traceability check passed for all 11 plan IDs, 113 points and 71 links to 25 requirements and success criteria. Requirements, owners and estimates match the plan. The table reverses the mapping for the iteration scope.

| Requirement or criterion | Tasks |
| --- | --- |
| FR-008 | P01, D01, R01, V03, RW |
| FR-009 | P01, R02, V03 |
| FR-010 | R02, V02 |
| FR-011 | RV, P01, D01, R02, V03, RW |
| FR-012 | R02, H01 |
| FR-013 | RV, P01, D01, R02, V03, RW |
| FR-014 | R02, V02 |
| FR-016 | RV, P02, I01, RW |
| FR-018 | P02, I01, RW |
| FR-020 | RV, P02, I01, RW |
| FR-021 | I01 |
| FR-026 | R02 |
| FR-034 | RV, R01 |
| FR-035 | RV, H01 |
| FR-036 | R01, V03 |
| FR-042 | RV, D01, R01, R02, V03, H01, V02, RW |
| FR-043 | H01, V02 |
| FR-044 | H01 |
| FR-045 | R01, H01 |
| FR-046 | P01, R02, H01 |
| FR-047 | P01, R02, P02 |
| SC-001 | V02 |
| SC-002 | RV, D01, V03, RW |
| SC-003 | V02 |
| SC-010 | V02 |

Coverage here means planned verification. A field check stays open until its original pass condition is observed.
