// Child process for the abrupt-restart test. IPC acknowledges a synthetic event
// only after its EventLog transaction commits. Readers use the core's HTTP endpoint.
import { SystemClock } from "../../src/utilities/clock/index.ts";
import { startCoreReads } from "../mcp-endpoint/core-fixture.ts";
import { STANDARD_LOCATION_ID } from "../scenarios/index.ts";
import { startTestCore } from "./core-fixture.ts";

const [file, port] = process.argv.slice(2);
if (!file || !port || !process.send)
  throw new Error("Missing test process configuration");
const clock = new SystemClock();
const writer = await startCoreReads(clock, file);
await startTestCore([], {
  file,
  port: Number(port),
  agents: ["reader-a", "reader-b"].map((id) => ({
    client_id: id,
    scopes: ["read"],
    redirect_uris: [`https://${id}.example.test/callback`],
  })),
});
process.on("message", (id: string) => {
  const now = clock.now();
  void writer
    .record({
      event_id: id,
      location_id: STANDARD_LOCATION_ID,
      kind: "doorbell.ding",
      priority: "HIGH",
      summary: "Test doorbell",
      occurred_at: now,
      received_at: now,
      late: false,
    })
    .then(() => process.send?.(id));
});
process.on("disconnect", () => process.exit(0));
process.send("ready");
