# Agreed household controls on the owner admin page

This layout extends the existing section navigation and the [feature UI design](../../../workshop/ui-ux.md). The values below are examples. Alon accepted the displayed layout by replying “move on”, recorded 6 December 2026 at 00:40 Israel time.

```text
Household controls                                      [Audit history]

Example home / Owned                           Alarm: Disarmed as of 18:40
  Automatic Arm Home or Away     Any signed-in connection
  Camera lights                  Owner confirms each change
  Disarm                         Off by default         [Enable Disarm]
  Bridge PIN                     Set                    [Change PIN]

  Connection    Automatic arm    Control permission       Access
  Agent A       Allowed          [x] Enabled              [Revoke]
  Agent B       Allowed          [ ] Disabled             [Revoke]

Shared household  /  Read only
  Alarm and light controls unavailable: shared household.

Recent activity                         [All agents v] [All outcomes v]
  18:41  Agent A  Arm Away  Outcome unknown              [View details]
                                                        [Older entries]
```

Show all households, with the ownership label beside each name. Automatic arming is available to signed-in clients for an owned household when bridge controls are enabled. The control permission checkbox governs confirmed actions such as camera lights and eligible Disarm requests. An enabled checkbox alone cannot enable Disarm. Keep effective access text next to the editable permission. If a protected confirmation path is unavailable, show why Disarm is unavailable for that client.

The PIN action reads “Set PIN” before setup. Enabling Disarm requires a configured PIN, fresh owner sign-in under five minutes old and typed confirmation. Changing a permission updates access only after the server acknowledges the save. Revocation controls include a separate revoke-all action in client management with typed confirmation.

On a folded phone, use one labeled card per connection, preserve edits on unfolding, and show effective status in text with an icon. In the audit details, show the advance notice, command outcome and outcome notice separately. An unknown outcome links to the latest reported state and its timestamp. Keep the command outcome unknown even if a later read establishes the current mode.
