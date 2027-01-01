# Agreed behavior during a connector upgrade

The [connector link contract](../../../contracts/connector-link.md) supports the current and previous protocol versions. Protocol compatibility lets the existing features continue during an upgrade. The agreed design makes availability of each new control action explicit.

```text
Home connector -> Core: authenticated hello with supported control actions
Agent -> Core: request Arm Away
Core -> Agent: not_done if Arm Away is absent; no command sent
```

Use an optional action list negotiated for the active connection. An older hello with no list advertises no new controls. Keep reads, event delivery and media available to the extent both releases already support them. Check the specific action at preparation and again before dispatch. An authorized caller gets ACTION_DISABLED with an upgrade reason for a legacy connector, and the owner sees an upgrade instruction in admin. A supported protocol version or advertised action alone grants no permission and establishes no device capability. Require the existing authorization and device checks. Discard the old action list when the connection ends. A later upgrade never executes a previously refused request.

Verify this with current and previous connector fixtures and a simulated Ring adapter. Alon accepted the upgrade behavior with “move on”, recorded 6 December 2026 at 01:02 Israel time.
