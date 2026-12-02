# Review: Iteration 003

**Schema**: v1
**Reviewed**: 2026-12-02
**Overall Verdict**: accepted

Claude completed run `run-20261201-220423686-746c7589` on commit `63910a4` (Specrew review tree digest `f4abda17`). It reported two minor test gaps: global stream saturation and recovery (`finding-400cf087ac8a15d7`), and acceptance of a recorded clip with key frames at exactly 32 MiB (`finding-bbe1fbe2f8434a2b`). Alon accepted both as follow-ups. Subsequent edits to `plan.md` and `tasks.md` recorded task completion and V02's move to iteration 004. No product code, tests or configuration changed.

At 2026-12-02T09:34:15Z Alon approved partial coverage against request `override-60981d92786d70f52b0fbd0a`. At 2026-12-02T10:01:04Z the boundary ledger captured his "approved for review-signoff" on `15ea65a` (authorization `auth-2e3272b455a3abd27f04c55443d65950487d83fa5fac379b9d9c724b2746f3c1`). The verdict covers the tasks retained in 003.

## Task Verdicts

| Task | Requirement | Verdict | Notes |
| ---- | ----------- | ------- | ----- |
| M01 | FR-014, FR-016, FR-018 | pass | The approved motion event supplied an identifiable recorded JPEG and MP4. The owner confirmed browser playback of a recorded clip with expected sound. |
| M02 | FR-014, FR-016, FR-018, FR-021, FR-037 | pass | SQL Server, SQLite and object-store tests covered staging, cleanup after partial writes, retention and owner deletion. The M06 concurrency regression now checks direct clips against the stored bytes. |
| M03 | FR-018, FR-020, FR-026, FR-030, FR-034, FR-035 | pass | Requester read scope, receiver approval and denial auditing passed regression tests on the reworked branch. The separate receiver's production test covered the earlier release. |
| M04 | FR-020, FR-036, FR-039 | pass | Browser tests covered saving and withdrawing camera approvals, household rules and the sound setting. In production, correcting the household selection allowed the same event request to succeed. |
| M05 | FR-016, FR-018, FR-020 | pass | The production receiver fetched the exact event photo and clip. An integration test withdrew approval during a transfer and observed HTTP 403 on the next request. |
| M06 | FR-016, FR-017, FR-018, FR-019, FR-026 | pass | Local tests now cover overlapping clip claims, matching response bytes and metadata, missing clips, and quota refunds. Owner-confirmed playback covered the earlier release. |
| F01 | FR-008, FR-009, FR-010, FR-011, FR-036 | pass | Two signed-in readers exercised separate LOW preferences. Household store-only events stayed readable in paged history. Browser tests exercised household rule editing. |
| Q01 | FR-003, FR-004 | pass | Fixed-clock tests exercised motion windows, room matching and paged household history. The history test covered Ring prepending an event during paging. |
| Q02 | FR-007, FR-010 | pass | Fixed-clock tests exercised threshold crossings, recovery and the weekly LOW-priority digest. |
| V01 | FR-010, FR-011, FR-030, FR-042 | pass | The two-reader outage and restart tests, outbound size guard, scope refusal, signatures and unsubscribe passed. Real-client automatic catch-up stays open for owner scheduling. |
| RV | FR-018, FR-020, FR-030, FR-034, FR-035 | pass | Claude verified the webhook retry fix and read all seven outstanding test files. The owner accepted two nonblocking test gaps as follow-ups. |
| RW | FR-018, FR-020, FR-030, FR-042 | pass | The test-first corrections were pushed and independently reviewed at `63910a4`. Production remains on `3b5afcf`. |

## Gap Ledger

- **deferred** — V02 (T077) moved to iteration 004. Measure notification timing, confirm actual alert email receipt, complete the seven-day soak and clock comparison, and reconcile the November Azure invoice with days in service. [`.squad\decisions.md`](../../../../.squad/decisions.md#2026-12-02--verdict-iteration-003-gap-ledger-deferrals)
- **deferred** — `finding-400cf087ac8a15d7` (minor). Fill all 64 stream slots across clients, verify HTTP 429 at capacity, then verify recovery after disconnect. [`.squad\decisions.md`](../../../../.squad/decisions.md#2026-12-02--verdict-iteration-003-gap-ledger-deferrals)
- **deferred** — `finding-bbe1fbe2f8434a2b` (minor). Verify end-to-end acceptance of a recorded clip and key frames at exactly 32 MiB. [`.squad\decisions.md`](../../../../.squad/decisions.md#2026-12-02--verdict-iteration-003-gap-ledger-deferrals)
- **deferred** — Advisory note. Persistent device-label lookup failures can suppress an event push. [`.squad\decisions.md`](../../../../.squad/decisions.md#2026-12-02--verdict-iteration-003-gap-ledger-deferrals)
- **deferred** — Advisory note. A battery-cap-only change lacks an owner audit entry. [`.squad\decisions.md`](../../../../.squad/decisions.md#2026-12-02--verdict-iteration-003-gap-ledger-deferrals)
- **deferred** — Advisory note. A valid camera-permissions form can exceed the 4 KiB request limit. [`.squad\decisions.md`](../../../../.squad/decisions.md#2026-12-02--verdict-iteration-003-gap-ledger-deferrals)

## Notes

### Verified delivery checks

- **fixed-now** — Slow stream preference lookups previously delayed webhook dispatch. With two readers and one 750 ms lookup, local receive-to-webhook p95 fell from 767 ms to 6.2 ms and measured 8.0 ms on a repeat.
- **fixed-now** — The live separate-receiver check now covers full JPEG and MP4 downloads and a byte-range read for the same owner-approved event.

### Final independent review

Claude completed run `run-20261201-220423686-746c7589` against `63910a4`. The controller governance check passed. The reviewed webhook retry checks the original household, event kind and sharing context before another send. A withdrawal stops that send, and a failed household check uses the existing five-attempt limit. The final regression run passed 1,945 tests with 28 skips. All 150 browser checks passed. Measured local receive-to-webhook p95 was 16.3 ms over 24 events. The production observations below belong to the earlier deployed release. [Rework and verification](quality/quality-evidence.md#household-permission-on-webhook-retries)

### November release and independent review

Azure and the home connector ran `3b5afcf`. Claude reviewed that release on November 29. It recorded no blocking or major findings. Its six minor findings concern concurrent clip staging, the admin event-rule form, the handling of a capture with no clip, per-subscription delivery failures, the global stream limit and the requesting service's authority. Its three notes cover LOW-event delivery cost, upstream download domains and browser playback attribution. The report specifies which components it examined. The controller recorded governance validation but did not run a product test suite as part of that review. [Independent report](../../../../.specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261129-215545829-f2733da9/report.md) · [Controller result](../../../../.specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261129-215545829-f2733da9/result.json)

### Production acceptance

All 97 observed delivery attempts returned HTTP 200. This measures acceptance by the webhook endpoints. The receiver used its own OAuth login to fetch the approved event's 85,423-byte JPEG and 1,211,701-byte MP4, each with HTTP 200. Its MP4 range request returned HTTP 206 with `Content-Range: bytes 0-1023/1211701`. All 1,024 bytes matched the full download. The owner also confirmed browser playback and expected sound through the ChatGPT and Claude workflows. Native in-chat video rendering remains unverified. [Quality evidence](quality/quality-evidence.md) · [Owner playback evidence](media-evidence.md)

### Owner-scheduled real-client recovery test

**Automatic catch-up after a core restart is unverified for ChatGPT and Claude.** The bridge resumes through a client-initiated `get_events` call using a saved cursor. It does not replay webhooks after a restart. Two independent test clients each reconstructed five ordered event IDs with zero missing and zero duplicates. The test explicitly supplied both cursors. It does not establish whether either deployed client saves its cursor and resumes on its own.

To verify it, establish an independent checkpoint for each real client, record event IDs across an authorized restart, and observe whether each client resumes without a prompt or a supplied cursor. Compare what each client recovered against the retained event log and count missing and duplicate IDs separately. A manual pull can confirm retained history only. On November 30 the owner kept this test open to schedule. Production remains in monitored use.

T049 still needs user-visible timing. The alert fired and resolved by SMS, while T056 still needs confirmed alert email delivery. T061 still needs the seven-day unattended run, the clock comparison and the actual month-end bill. The iteration quality matrix also lists its mechanical scans as pending. The field checks retain their original pass conditions in iteration 004. [Iteration plan](plan.md) · [Quality gate matrix](quality/quality-evidence.md#gate-matrix)

### Owner disposition · 2026-11-30T21:27:22.086Z

Production remains in monitored use until the corrections are deployed with owner approval. Findings 1–6 and the attribution portion of 9 require rework in 003. V02 stays blocked here with its open acceptance carried to 004. Alon will schedule the real-client catch-up test. [Owner decision](../../../../.squad/decisions.md#iteration-003-release-rework-decision) · [Iteration 004 seed](../../iteration-004-seed.md)
