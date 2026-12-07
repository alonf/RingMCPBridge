import { randomBytes } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { SystemClock } from "../../src/utilities/clock/index.ts";
import { openSqliteQueryLayer } from "../../src/utilities/query-layer/index.ts";
import { Secret } from "../../src/utilities/security/index.ts";
import {
  generateSigningKey,
  signingKeyDocument,
} from "../../src/core/clients/issuer/index.ts";
import { connectOverHttp } from "../support/index.ts";
import {
  eventually,
  OTHER_AGENT,
  memorySecrets,
  startTestCore,
  type Cleanups,
} from "./core-fixture.ts";
import { linkTestHome } from "./link-test-home.ts";
import { linkAgent } from "./link-agent.ts";

const cleanups: Cleanups = [];
afterEach(async () => {
  for (const stop of cleanups.splice(0).reverse()) await stop();
});

it("previews one owned Arm Away over authenticated MCP and executes concurrent confirmations once at home", async () => {
  const signal = new AbortController().signal;
  const store = openSqliteQueryLayer(":memory:", { clock: new SystemClock() });
  const issuer = memorySecrets(signingKeyDocument([generateSigningKey()]));
  const signingKey = new Secret(randomBytes(32).toString("base64"));
  const core = await startTestCore(cleanups, {
    store,
    agents: [OTHER_AGENT],
    secrets: {
      ...issuer,
      read: (name, s) =>
        name === "plan-token-key"
          ? Promise.resolve({ kind: "found", value: signingKey })
          : issuer.read(name, s),
    },
  });
  const arm = vi
    .fn<(id: string, signal: AbortSignal) => Promise<void>>()
    .mockResolvedValue(undefined);
  await linkTestHome(
    core,
    cleanups,
    {
      locations: [
        {
          location_id: "owned",
          name: "Test house",
          time_zone: "UTC",
          alarm_mode: "disarmed",
          ownership: "owned",
        },
        {
          location_id: "shared",
          name: "Other house",
          time_zone: "UTC",
          alarm_mode: "disarmed",
          ownership: "shared",
        },
      ],
      devices: [],
    },
    undefined,
    undefined,
    arm,
  );
  await eventually(
    async () => !!(await core.running.core.state.location("owned", signal)),
  );
  const endpoint = new URL("/mcp", core.url);
  const agent = await connectOverHttp(endpoint, {
    accessToken: await linkAgent(endpoint),
  });
  cleanups.push(() => agent.close());
  const call = (name: string, args: Record<string, unknown>) =>
    agent.client.callTool({ name, arguments: args });
  expect((await agent.client.listTools({})).tools.map((t) => t.name)).toContain(
    "prepare_action",
  );
  expect(
    (
      await call("prepare_action", {
        action: "arm_away",
        location_id: "shared",
      })
    ).isError,
  ).toBe(true);
  await vi.waitFor(
    async () => {
      expect(
        (await core.running.core.state.health(signal))?.ring_session_status,
      ).toBe("ok");
    },
    { timeout: 25000, interval: 50 },
  );
  const preview = await call("prepare_action", {
    action: "arm_away",
    location_id: "owned",
  });
  expect(preview.structuredContent).toMatchObject({
    data: {
      status: "awaiting_confirmation",
      plan: { action: "arm_away", location_id: "owned" },
    },
  });
  expect(arm).not.toHaveBeenCalled();
  const { data } = preview.structuredContent as { data: { token: string } };
  expect(
    (await call("confirm_action", { token: "changed." + data.token }))
      .structuredContent,
  ).toMatchObject({ error: { code: "CONFIRMATION_INVALID" } });
  const second = await connectOverHttp(endpoint, {
    accessToken: await linkAgent(endpoint),
  });
  cleanups.push(() => second.close());
  expect(
    (
      await second.client.callTool({
        name: "confirm_action",
        arguments: { token: data.token },
      })
    ).structuredContent,
  ).toMatchObject({ error: { code: "CONFIRMATION_INVALID" } });
  expect(arm).not.toHaveBeenCalled();
  const confirmations = await Promise.all([
    call("confirm_action", { token: data.token }),
    call("confirm_action", { token: data.token }),
  ]);
  expect(confirmations.filter((r) => r.isError)).toHaveLength(1);
  expect(confirmations.find((r) => r.isError)?.structuredContent).toMatchObject(
    { error: { code: "CONFIRMATION_INVALID" } },
  );
  const success = confirmations.find((r) => !r.isError)?.structuredContent;
  expect(success).toMatchObject({
    data: { action: "arm_away", outcome: "done" },
  });
  const { data: result } = success as { data: { command_id: string } };
  expect(arm.mock.calls).toHaveLength(1);
  expect(arm.mock.calls[0]?.[0]).toBe("owned");
  expect(
    await store.all(
      {
        sql: "SELECT command_id,location_id,action,outcome FROM control_command",
        params: {},
      },
      signal,
    ),
  ).toEqual([
    {
      command_id: result.command_id,
      location_id: "owned",
      action: "arm_away",
      outcome: "done",
    },
  ]);
}, 40000);
