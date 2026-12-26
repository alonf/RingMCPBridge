# Velocity Dashboard Snapshot

**Schema**: v1
**Capture Kind**: iteration-closeout
**Captured At**: 2026-12-26T12:23:40Z
**Render Mode**: full
**Rendering Mode**: monochrome
**Color Mode**: monochrome
**Historical Notice**: Historical snapshot captured during iteration closeout. Re-running the dashboard later produces a new live view and must not overwrite this file.

## Dashboard

```text
Approvals: 34 used since 12/22/2026 02:51:51 that Specrew could not confirm you typed (codex: 34): the host records no sender, so only the text rules checked them. On Claude, update Claude Code so the sender is recorded.

AWAITING YOUR VERDICT: crossing 'crossing-a6d0b3b0e2b5f3c717d16f8dfd31f107361ca703a8ba5ac45ea63f6415703577' (retro -> iteration-closeout) at commit 37237bf595429b716ff4a52899aa9ac3ef4499e7, Git tree f56affa0a1d40794f898e1e7ba3fc40101e09172, is NOT human-authorized (last authorized: retro). Give the explicit verdict 'approved for iteration-closeout' to authorize this exact crossing; numeric replies are not authority.

Boundary enforcement: enabled
Last authorized boundary: retro
Pending next boundary: iteration-closeout
Last enforcement timestamp: 12/26/2026 00:29:41
Total enforcement events: 25

SPECREW VELOCITY DASHBOARD
------------------------------------------------------------------------
Today: 2026-12-26 | Captured: 2026-12-26T12:23:40Z
Repo: RingMCPBridge | Branch: 001-ring-mcp-bridge
Rendering: monochrome-safe fallback
Summary: > F-001 Ring MCP Bridge (In Progress · phase retro) | Velocity 5.05 SP/day (3 closed iterations, low)

ACTIVE WORK
Chosen: Feature 001-ring-mcp-bridge, as requested with --feature.
Feature: > F-001 | Ring MCP Bridge | status In Progress
Iteration: feature-001.iter-004 | phase RETRO | started 2026-12-06
In-flight: 193.5 SP planned | 151.5 SP delivered | 42 SP remaining

VELOCITY
Headline: 5.05 SP/day | confidence low
Sample basis: Based on 3 closed iteration(s), 151.5 SP across 30 calendar day(s) (avg 10 day(s)).
Trend: 42 / 33.8 / 75.8

RECENT SHIPPED
[x] F-001 · iter-003 ################............  42.0 SP  3 iter 2026-12-01 Ring MCP Bridge
[x] F-001 · iter-002 ############................  33.8 SP  3 iter 2026-11-22 Ring MCP Bridge
[x] F-001 · iter-001 ############################  75.8 SP  3 iter 2026-11-16 Ring MCP Bridge

RECENT ITERATIONS (PLAN VS REALITY)
Iter                  Planned Actual Delta Days
feature-001.iter-003      42     42     0    9
feature-001.iter-002    33.8   33.8     0    6
feature-001.iter-001    75.8   75.8     0   15

FULL HISTORY
feature-001.iter-003    42 SP #########.......
feature-001.iter-002  33.8 SP #######.........
feature-001.iter-001  75.8 SP ################

ROADMAP
[ ] [................]    0% 0/0 SP       planning     Phase 1: Initial Delivery
                                                     First slice of work in this project. Replace this stub with your real phase p...

PROJECTION
Active feature remaining: 42 SP | ETA: 9 calendar day(s) | confidence low
Current phase remaining: n/a | ETA: TBD | confidence low
Roadmap remaining: 0 SP | ETA: in-progress | confidence low

WARNINGS
WARN: Monochrome-safe fallback forced by --no-color / NO_COLOR.
WARN: Velocity uses only 3 closed iteration(s); confidence remains low until 4+ iterations are available.

FOOTER
i Monochrome-safe fallback is active. Re-run without --ASCII / --no-color in a UTF-8 + ANSI-capable terminal to see the richer view.
```
