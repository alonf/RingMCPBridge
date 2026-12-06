# Agreed component map for iteration 004 controls

This map applies the [feature component map](../../../workshop/component-design.md#lens-9-summary-as-decided-2026-10-29) to the [agreed Arm and Disarm flows](../design-analysis.md#co-design-record). Alon answered “move on” when asked whether these responsibilities fit. Recorded 6 December 2026 at 00:16 Israel time.

```text
Agent -> MCP Endpoint -> Control <- Web confirmation page <- Owner
                           |          Web admin page -> Admin
                           +-> Safety
                           +-> Command, State, Settings, Lease, Secrets, Audit
                           +-> Delivery (advance and outcome notices)
                           +-> Ring Access -> Link transport -> Core Link (home)
                                                                  |
Home Scheduler ------------------------------------------------> Execute
                                                                  +-> Outbox Store
                                                                  +-> Ring Adapter -> Ring
```

| Group | Component | Responsibility for controls |
| --- | --- | --- |
| Core clients | MCP Endpoint | Authenticate the caller and map the explicit request to Control. |
| Core clients | Web | Show owner settings and protected confirmation for one named request. |
| Core managers | Control | Prepare the action, recheck eligibility, consume approval when required and report the outcome. Attempt automatic Arm notices in order. |
| Core managers | Admin | Manage enablement, client rights and PIN changes and present audit history. |
| Core engine | Safety | Evaluate authorization, expiry, PIN and lock rules without I/O. |
| Resource access | Command | Persist request consumption, command identity, failed attempts and lock expiry. |
| Resource access | State | Supply household ownership, reported mode, device capability and freshness. |
| Resource access | Settings | Supply enabled controls and client settings. |
| Resource access | Lease | Identify the core instance authorized to execute. |
| Resource access | Secrets | Store and retrieve the PIN hash. |
| Resource access | Audit | Record the request, notice attempts and execution outcome without the PIN. |
| Resource access | Delivery | Attempt owner notices and return the delivery result. |
| Resource access | Ring Access | Send the command across the authenticated connector link. |
| Utility | Link transport | Carry command and result frames on the existing connection. |
| Home clients | Core Link | Receive a command and route it to Execute. |
| Home clients | Home Scheduler | Wake Execute for due camera-light auto-off timers. |
| Home manager | Execute | Claim each command ID once before calling Ring and own local light timers. |
| Home resource access | Outbox Store | Persist executed command IDs and auto-off timers. |
| Home resource access | Ring Adapter | Issue the Ring alarm or supported built-in light operation and report the result. |

If Ring receives a command and the reply is lost, Control reports an unknown outcome. A subsequent state read may establish the current mode. The bridge does not send the command again.
