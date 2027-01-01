# Reporting failed automatic Arm notices

The [agreed Arm flow](../design-analysis.md#agreed-arm-flow) requires both notice attempts. The [admin layout](ui-ux.md) shows each attempt separately from the command result. Alon accepted the following owner and agent reporting behavior with “move on”, recorded 6 December 2026 at 01:06 Israel time.

```text
Advance notice fails -> authorized Arm Away sent once -> Ring accepts request
  -> outcome notice includes both the Ring result and the failed advance notice
  -> MCP result includes the command outcome and the status of each notice attempt
```

Link all three results by command ID. Distinguish a known send failure, an unconfirmed send and acceptance by the notification service. Acknowledgment by that service cannot establish that the owner saw a message. Preserve the original command outcome if one or both notices fail. Test the failure combinations with a fake notification service and a simulated Ring connector and assert a single device command.
