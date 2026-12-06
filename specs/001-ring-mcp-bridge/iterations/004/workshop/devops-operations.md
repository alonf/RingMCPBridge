# Agreed rollout checkpoint

Use the existing [deployment and rollback runbook](../../../../../infra/README.md#deploy-upgrade-and-roll-back). Alon accepted the rollout checkpoint with “move on”, recorded 6 December 2026 at 01:04 Israel time.

```text
GitHub Actions: product and Specrew CI, simulated controls
  -> owner authorizes deployment of reviewed SHA
  -> Azure core at new SHA, Hyper-V connector at previous SHA
  -> verify readiness, authenticated health, fresh household data and delivery
  -> upgrade Hyper-V connector to the same SHA
  -> recheck health and authenticated control discovery
```

Pause between Azure and Hyper-V if an existing function fails, or if fresh delivery cannot yet be verified. Separate a failed check from a check still waiting for an ordinary event. Preserve diagnostic evidence. For a confirmed release regression, propose the previous known-good, schema-compatible core image to the owner before rollback. Do not advance the connector to hide a compatibility regression.

Use fakes for automated control tests. A live alarm or light command needs the owner's separate permission for that particular test with the owner present. Disarm stays off by default. Acceptance of this design is distinct from authorizing a deployment or a device test.
