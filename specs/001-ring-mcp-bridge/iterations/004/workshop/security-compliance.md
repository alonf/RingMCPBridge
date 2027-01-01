# Disarm security decisions for iteration 004

Alon closed this discussion with “move on”, recorded 6 December 2026 at 00:09 Israel time. The [agreed flows](../design-analysis.md#agreed-disarm-flow) contain his decisions and their times.

- Disarm starts disabled. Each request needs fresh sign-in by the same owner and explicit approval with the dedicated bridge PIN. Approval is single-use and expires after two minutes.
- Five wrong entries lock Disarm for 15 minutes and raise a HIGH event. After expiry there are five fresh attempts. A successful entry resets the count. The lock and count survive restart. A pending Disarm is cancelled on restart.
- Offer the tested private page when enabled. A hands-free Dot prompt needs independent verification with synthetic credentials that fresh sign-in works and the PIN stays outside the agent, model, tool arguments and transcript.

This is a design decision. Protected voice entry and implementation hardening still need evidence.
