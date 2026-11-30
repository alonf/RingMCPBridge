# Review: Iteration 003

**Schema**: v1
**Reviewed**: 2026-11-30
**Overall Verdict**: blocked

## Task Verdicts

| Task | Requirement | Verdict | Notes |
| ---- | ----------- | ------- | ----- |
| M01 | FR-014, FR-016, FR-018 | pass | The approved motion event supplied an identifiable recorded JPEG and MP4. The owner confirmed browser playback of a recorded clip with expected sound. |
| M02 | FR-014, FR-016, FR-018, FR-021, FR-037 | pass | SQL Server, SQLite and object-store tests covered staging, cleanup after partial writes, retention and owner deletion. A concurrent direct-clip response remains a separate M06 finding. |
| M03 | FR-018, FR-020, FR-026, FR-030, FR-034, FR-035 | needs-work | Receiver credentials and item grants protected downloads. The reviewer flagged requester authority and incomplete audit coverage on a capture-denial path. |
| M04 | FR-020, FR-036, FR-039 | pass | Browser tests covered saving and withdrawing camera approvals, household rules and the sound setting. In production, correcting the household selection allowed the same event request to succeed. |
| M05 | FR-016, FR-018, FR-020 | pass | The production receiver fetched the exact event photo and clip. An integration test withdrew approval during a transfer and observed HTTP 403 on the next request. |
| M06 | FR-016, FR-017, FR-018, FR-019, FR-026 | needs-work | The owner confirmed on-demand playback. Tests covered burst sampling, cancellation and battery budgets. The reviewer found a ready response could precede publication when two callers staged the same clip. |
| F01 | FR-008, FR-009, FR-010, FR-011, FR-036 | pass | Two signed-in readers exercised separate LOW preferences. Household store-only events stayed readable in paged history. Browser tests exercised household rule editing. |
| Q01 | FR-003, FR-004 | pass | Fixed-clock tests exercised motion windows, room matching and paged household history. The history test covered Ring prepending an event during paging. |
| Q02 | FR-007, FR-010 | pass | Fixed-clock tests exercised threshold crossings, recovery and the weekly LOW-priority digest. |
| V01 | FR-010, FR-011, FR-030, FR-042 | needs-work | The measured dispatch and two-client cursor tests passed. Automatic recovery by the actual ChatGPT and Claude clients remains open. |
| V02 | FR-010, FR-042, FR-043 | blocked | T049 user-visible timing, T056 alert email delivery, and T061 soak, clock comparison and month-end cost still lack the required field evidence. |
| RV | FR-018, FR-020, FR-030, FR-034, FR-035 | needs-work | Claude completed a risk-based release review. It reported six minor findings and three notes. Its controller record does not authorize approval of this snapshot. |
| RW | FR-018, FR-020, FR-030, FR-042 | needs-work | The delivery fix passed its regression and deployed smoke checks. The release review has findings without a recorded final disposition for this release. |

<!-- SPECREW-REVIEW-EVIDENCE: run-20261129-215545829-f2733da9 -->

## Gap Ledger

- **fixed-now** — Slow stream preference lookups previously delayed webhook dispatch. With two readers and one 750 ms lookup, local receive-to-webhook p95 fell from 767 ms to 6.2 ms and measured 8.0 ms on a repeat.
- **fixed-now** — The live separate-receiver check now covers full JPEG and MP4 downloads and a byte-range read for the same owner-approved event.

## Notes

### Release and independent review

Azure and the home connector ran `3b5afcf`. Claude reviewed that release on November 29. It recorded no blocking or major findings. Its six minor findings concern concurrent clip staging, the admin event-rule form, the handling of a capture with no clip, per-subscription delivery failures, the global stream limit and the requesting service's authority. Its three notes cover LOW-event delivery cost, upstream download domains and browser playback attribution. The report specifies which components it examined. The controller recorded governance validation but did not run a product test suite as part of that review. [Independent report](../../../../.specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261129-215545829-f2733da9/report.md) · [Controller result](../../../../.specrew/review/authority/campaigns/cmp-001-ring-mcp-bridge-i003/runs/run-20261129-215545829-f2733da9/result.json)

### Production acceptance

All 97 observed delivery attempts returned HTTP 200. This measures acceptance by the webhook endpoints. The receiver used its own OAuth login to fetch the approved event's 85,423-byte JPEG and 1,211,701-byte MP4, each with HTTP 200. Its MP4 range request returned HTTP 206 with `Content-Range: bytes 0-1023/1211701`. All 1,024 bytes matched the full download. The owner also confirmed browser playback and expected sound through the ChatGPT and Claude workflows. Native in-chat video rendering remains unverified. [Quality evidence](quality/quality-evidence.md) · [Owner playback evidence](media-evidence.md)

### Open decision for the owner

**Automatic catch-up after a core restart is unverified for ChatGPT and Claude.** The bridge resumes through a client-initiated `get_events` call using a saved cursor. It does not replay webhooks after a restart. Two independent test clients each reconstructed five ordered event IDs with zero missing and zero duplicates. The test explicitly supplied both cursors. It does not establish whether either deployed client saves its cursor and resumes on its own.

I recommend deferring the client-specific claim until an owner-scheduled restart test. The owner can instead require verification before sign-off. To verify it, establish an independent checkpoint for each real client, record event IDs across an authorized restart, and observe whether each client resumes without a prompt or a supplied cursor. Compare what each client recovered against the retained event log and count missing and duplicate IDs separately. A manual pull can confirm retained history only. The owner has not yet chosen a disposition.

T049 still needs user-visible timing. The alert fired and resolved by SMS, while T056 still needs confirmed alert email delivery. T061 still needs the seven-day unattended run, the clock comparison and the actual month-end bill. The iteration quality matrix also lists its mechanical scans as pending. These gaps remain open for the review decision. [Iteration plan](plan.md) · [Quality gate matrix](quality/quality-evidence.md#gate-matrix)

### Owner disposition · 2026-11-30T21:27:22.086Z

Production remains in monitored use until the corrections are deployed with owner approval. Findings 1–6 and the attribution portion of 9 require rework in 003. V02 stays blocked here with its open acceptance carried to 004. Alon will schedule the real-client catch-up test. [Owner decision](../../../../.squad/decisions.md#iteration-003-release-rework-decision) · [Iteration 004 seed](../../iteration-004-seed.md)
