# Control history and late results

Alon accepted this history behavior by replying “move on”, recorded 6 December 2026 at 00:59 Israel time. The [command and audit data model](../../../data-model.md#command) defines an at-most-once command, a 60-second deadline and an audit entry for a late result. The [approved screen](ui-ux.md) distinguishes a new state observation from the outcome of an earlier command.

```text
Core command (command_id) ----< Audit entries for this command
           |
           +---- Home execution record (same command_id)

Household state (household_id, mode, observed_at)
```

The core owns the command history. The home connector records the ID before sending and uses it to correlate a reply. A subsequent status read establishes only the observed mode. A late execution reply for the same command can supply evidence about that command.

Preserve the original timeout and append a separately timed result when a matching execution reply arrives. If the only later evidence is a status read, keep the outcome unknown and show the observation with its own timestamp. Neither path triggers another command.
