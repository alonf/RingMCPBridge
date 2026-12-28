import type { SetCameraLight } from "../../src/connector/managers/execute/index.ts";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { randomBytes, randomInt } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { SystemClock } from "../../src/utilities/clock/index.ts";
import { openSqliteQueryLayer } from "../../src/utilities/query-layer/index.ts";
import { Secret } from "../../src/utilities/security/index.ts";
import {
  generateSigningKey,
  signingKeyDocument,
} from "../../src/core/clients/issuer/index.ts";
import { connectOverHttp, eraOptions } from "../support/index.ts";
import {
  eventually,
  OTHER_AGENT,
  memorySecrets,
  startTestCore,
  type Cleanups,
} from "./core-fixture.ts";
import { linkTestHome } from "./link-test-home.ts";
import { browserOwnerSession } from "./browser-playback-check.ts";
import { linkAgent } from "./link-agent.ts";

const cleanups: Cleanups = [];
afterEach(async () => {
  for (const stop of cleanups.splice(0).reverse()) await stop();
});

async function setupArm(
  homeEnabled: boolean,
  lightsEnabled = false,
  allScopes = false,
) {
  const signal = new AbortController().signal;
  const store = openSqliteQueryLayer(":memory:", { clock: new SystemClock() });
  const issuer = memorySecrets(signingKeyDocument([generateSigningKey()]));
  let verifier: Secret<string> | undefined;
  const signingKey = new Secret(randomBytes(32).toString("base64"));
  const core = await startTestCore(cleanups, {
    store,
    agents: allScopes
      ? [{ ...OTHER_AGENT, scopes: ["read", "media", "control"] }]
      : lightsEnabled
        ? [{ ...OTHER_AGENT, scopes: ["read", "control"] }]
        : [OTHER_AGENT],
    secrets: {
      ...issuer,
      write: (name, value) => {
        if (name !== "pin-hash") throw new Error("Unexpected key");
        verifier = value;
        return Promise.resolve();
      },
      read: (name, s) =>
        name === "plan-token-key"
          ? Promise.resolve({ kind: "found", value: signingKey })
          : name === "pin-hash"
            ? Promise.resolve(
                verifier
                  ? { kind: "found", value: verifier }
                  : { kind: "missing" },
              )
            : issuer.read(name, s),
    },
  });
  const arm = vi
    .fn<(id: string, signal: AbortSignal) => Promise<void>>()
    .mockResolvedValue(undefined);
  const disarm = vi.fn<typeof arm>().mockResolvedValue(undefined);
  const armHome = vi.fn<typeof arm>().mockResolvedValue(undefined);
  const setLight = vi.fn<SetCameraLight>().mockResolvedValue(undefined);
  const homeCleanups: Cleanups = [];
  const stopHome = async () => {
    for (const stop of homeCleanups.splice(0).reverse()) await stop();
  };
  cleanups.push(stopHome);
  await linkTestHome(
    core,
    homeCleanups,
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
          location_id: "away",
          name: "Test cottage",
          time_zone: "UTC",
          alarm_mode: "away",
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
      devices: lightsEnabled
        ? [
            {
              device_id: "camera",
              location_id: "owned",
              name: "Test camera",
              type: "camera",
              online: true,
              power_mode: "wired",
              state: { light_on: false },
            },
          ]
        : [],
    },
    undefined,
    undefined,
    arm,
    homeEnabled ? armHome : undefined,
    lightsEnabled ? setLight : undefined,
    allScopes ? disarm : undefined,
  );
  await eventually(
    async () => !!(await core.running.core.state.location("owned", signal)),
  );
  const endpoint = new URL("/mcp", core.url);
  const accessToken = await linkAgent(endpoint);
  const agent = await connectOverHttp(endpoint, { accessToken });
  cleanups.push(() => agent.close());
  const call = (name: string, args: Record<string, unknown>) =>
    agent.client.callTool({ name, arguments: args });
  return {
    store,
    core,
    arm,
    armHome,
    disarm,
    setLight,
    signal,
    agent,
    endpoint,
    call,
    accessToken,
    stopHome,
  };
}

it("withdraws controls and rejects an outstanding confirmation when the replacement home omits control capabilities", async () => {
  const { core, agent, call, arm, stopHome, signal, store } =
    await setupArm(false);
  const { state, links } = core.running.core;
  await vi.waitFor(
    async () => {
      expect((await state.health(signal))?.ring_session_status).toBe("ok");
    },
    { timeout: 25_000 },
  );
  const toolNames = async () =>
    (await agent.client.listTools({})).tools.map((tool) => tool.name);
  expect(await toolNames()).toEqual(
    expect.arrayContaining(["prepare_action", "confirm_action"]),
  );
  const request = { action: "arm_away", location_id: "owned" };
  const preview = await call("prepare_action", request);
  expect(preview.structuredContent).toMatchObject({
    data: { status: "awaiting_confirmation" },
  });
  const {
    data: { token },
  } = preview.structuredContent as { data: { token: string } };
  await stopHome();
  await eventually(() => links.pairedSession === undefined);
  // Omitting the optional handlers sends the hello used before controls shipped.
  await linkTestHome(core, cleanups, {
    locations: [
      {
        location_id: "owned",
        name: "Replacement fixture",
        time_zone: "UTC",
        ownership: "owned",
        alarm_mode: "home",
      },
    ],
    devices: [],
  });
  await eventually(
    async () =>
      links.pairedSession?.isOpen === true &&
      (await state.location("owned", signal))?.name === "Replacement fixture",
  );
  const replacement = links.pairedSession;
  if (!replacement)
    throw new Error("Expected the enrolled replacement session.");
  const dispatch = vi.spyOn(replacement, "sendControl");
  const names = await toolNames();
  expect(names).toContain("get_overview");
  expect(names).not.toContain("prepare_action");
  expect(names).not.toContain("confirm_action");
  expect(
    (await call("get_overview", { location_id: "owned" })).structuredContent,
  ).toMatchObject({ data: { alarm_mode: "home" } });
  await expect(call("prepare_action", request)).rejects.toThrow(
    /Tool prepare_action not found/,
  );
  await expect(call("confirm_action", { token })).rejects.toThrow(
    /Tool confirm_action not found/,
  );
  expect(dispatch).not.toHaveBeenCalled();
  expect(arm).not.toHaveBeenCalled();
  expect(
    await store.all(
      { sql: "SELECT command_id FROM control_command", params: {} },
      signal,
    ),
  ).toEqual([]);
}, 60_000);
it.each(["interactive", "automatic"] as const)(
  "records %s Arm as not done when the last check throws before dispatch",
  async (execution) => {
    const { core, store, arm, call, signal } = await setupArm(false);
    const { admin, links, state } = core.running.core;
    await vi.waitFor(
      async () => {
        expect((await state.health(signal))?.ring_session_status).toBe("ok");
      },
      { timeout: 25_000 },
    );
    const session = links.pairedSession;
    if (!session) throw new Error("Expected the simulated home session.");
    const send = session.sendControl.bind(session);
    const dispatch = vi
      .spyOn(session, "sendControl")
      .mockImplementationOnce((command, authorized, current, abort) => {
        const failure = new Error("Simulated store read failure");
        if (execution === "interactive") {
          vi.spyOn(admin, "connectorKey").mockRejectedValueOnce(failure);
          return send(command, authorized, current, abort);
        }
        return send(command, () => Promise.reject(failure), current, abort);
      });
    const preview = await call("prepare_action", {
      action: "arm_away",
      location_id: "owned",
      execution,
    });
    const reply =
      execution === "automatic"
        ? preview
        : await call("confirm_action", {
            token: (preview.structuredContent as { data: { token: string } })
              .data.token,
          });
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(arm).not.toHaveBeenCalled();
    expect(
      await store.all(
        {
          sql: "SELECT c.outcome, a.result FROM control_command c JOIN audit_entry a ON a.event_id=c.command_id WHERE a.kind='control' AND a.action='outcome'",
          params: {},
        },
        signal,
      ),
    ).toEqual([{ outcome: "not_done", result: "not_done" }]);
    expect(reply.structuredContent).toMatchObject({
      data: { outcome: "not_done" },
    });
    if (execution === "automatic") {
      const { data } = reply.structuredContent as {
        data: { command_id: string };
      };
      const history = await call("get_events", { location_id: "owned" });
      const { data: page } = history.structuredContent as {
        data: { events: { kind: string; control?: { command_id: string } }[] };
      };
      const notices = page.events.filter(
        (event) =>
          event.kind === "control.arm_outcome" &&
          event.control?.command_id === data.command_id,
      );
      expect(notices).toMatchObject([{ control: { outcome: "not_done" } }]);
    }
  },
  45_000,
);
it.each(["grant revocation", "lease loss"] as const)(
  "records a confirmed Arm as not done when %s occurs immediately before dispatch",
  async (cause) => {
    const { core, store, arm, agent, endpoint, call, signal, accessToken } =
      await setupArm(false);
    const { grants, lease, links, state } = core.running.core;
    await vi.waitFor(
      async () => {
        expect((await state.health(signal))?.ring_session_status).toBe("ok");
      },
      { timeout: 25_000 },
    );
    const preview = await call("prepare_action", {
      action: "arm_away",
      location_id: "owned",
    });
    expect(preview.structuredContent).toMatchObject({
      data: { status: "awaiting_confirmation" },
    });
    const {
      data: { token },
    } = preview.structuredContent as { data: { token: string } };
    const session = links.pairedSession;
    if (!session) throw new Error("Expected the simulated home session.");
    const send = session.sendControl.bind(session);
    const dispatch = vi
      .spyOn(session, "sendControl")
      .mockImplementationOnce(async (...args) => {
        if (cause === "lease loss") {
          await lease.stop();
        } else {
          const grant = await grants.find("AccessToken", accessToken, signal);
          if (typeof grant?.grantId !== "string")
            throw new Error("Missing simulated client grant.");
          await grants.revokeGrant(grant.grantId, signal);
        }
        return send(...args);
      });
    const pending = new AbortController();
    const reply = agent.client.callTool(
      { name: "confirm_action", arguments: { token } },
      { signal: pending.signal },
    );
    // Revocation can close the response stream. Observe execution from the core.
    void reply.catch(() => undefined);
    try {
      const rows = () =>
        store.all(
          { sql: "SELECT outcome FROM control_command", params: {} },
          signal,
        );
      await vi.waitFor(
        async () => {
          expect((await rows())[0]?.outcome).toMatch(/^(done|not_done)$/);
        },
        { timeout: 5000 },
      );
      expect(dispatch).toHaveBeenCalledTimes(1);
      expect(arm).not.toHaveBeenCalled();
      expect(await rows()).toEqual([{ outcome: "not_done" }]);
      if (cause === "lease loss") {
        expect((await reply).structuredContent).toMatchObject({
          data: { outcome: "not_done" },
        });
      } else {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { authorization: "Bearer " + accessToken },
        });
        expect(response.status).toBe(401);
      }
    } finally {
      pending.abort();
      await reply.catch(() => undefined);
    }
  },
  45_000,
);
it("sends no control once the lease is lost, and still answers reads (H01)", async () => {
  const { core, store, arm, call, signal } = await setupArm(false);
  const { lease, links, state } = core.running.core;
  await vi.waitFor(
    async () => {
      expect((await state.health(signal))?.ring_session_status).toBe("ok");
    },
    { timeout: 25_000 },
  );
  const request = { action: "arm_away", location_id: "owned" };
  const preview = await call("prepare_action", request);
  const {
    data: { token },
  } = preview.structuredContent as { data: { token: string } };
  const session = links.pairedSession;
  if (!session) throw new Error("Expected the simulated home session.");
  const dispatch = vi.spyOn(session, "sendControl");

  await lease.stop();

  // A refusal can be an error reply, or no such tool once the home's link has closed.
  const isRefused = (tool: string, args: Record<string, unknown>) =>
    call(tool, args).then(
      (reply) => reply.isError === true,
      () => true,
    );
  expect(
    await isRefused("prepare_action", { ...request, execution: "automatic" }),
  ).toBe(true);
  expect(await isRefused("confirm_action", { token })).toBe(true);
  expect(dispatch).not.toHaveBeenCalled();
  expect(arm).not.toHaveBeenCalled();
  expect(
    await store.all(
      { sql: "SELECT command_id FROM control_command", params: {} },
      signal,
    ),
  ).toEqual([]);
  const overview = await call("get_overview", { location_id: "owned" });
  expect(overview.structuredContent).toMatchObject({
    data: { alarm_mode: "disarmed" },
  });
}, 45_000);
it("requires control consent before a confirmed built-in light command reaches the enrolled connector", async () => {
  const { endpoint, call, setLight, signal, core } = await setupArm(
    false,
    true,
  );
  const request = { action: "light_on", device_id: "camera", auto_off_s: 60 };
  expect(
    (await call("prepare_action", request)).structuredContent,
  ).toMatchObject({ error: { code: "ACTION_DISABLED" } });
  const client = await connectOverHttp(endpoint, {
    accessToken: await linkAgent(endpoint, undefined, "read control"),
  });
  cleanups.push(() => client.close());
  await vi.waitFor(
    async () => {
      expect(
        (await core.running.core.state.health(signal))?.ring_session_status,
      ).toBe("ok");
    },
    { timeout: 25000 },
  );
  const invoke = (name: string, args: Record<string, unknown>) =>
    client.client.callTool({ name, arguments: args });
  expect(
    (await invoke("prepare_action", { ...request, location_id: "shared" }))
      .isError,
  ).toBe(true);
  const preview = await invoke("prepare_action", request);
  expect(preview.structuredContent).toMatchObject({
    data: {
      status: "awaiting_confirmation",
      plan: {
        action: "light_on",
        location_id: "owned",
        device: { device_id: "camera" },
        auto_off_s: 60,
      },
    },
  });
  expect(setLight).not.toHaveBeenCalled();
  const {
    data: { token },
  } = preview.structuredContent as { data: { token: string } };
  const result = (await invoke("confirm_action", { token }))
    .structuredContent as { data: { outcome: string; auto_off_at: string } };
  expect(result.data.outcome).toBe("done");
  expect(Number.isFinite(Date.parse(result.data.auto_off_at))).toBe(true);
  expect((await invoke("confirm_action", { token })).isError).toBe(true);
  expect(setLight.mock.calls.map((c) => c.slice(0, 3))).toEqual([
    ["owned", "camera", true],
  ]);
}, 45000);

it("previews one owned Arm Away over authenticated MCP and executes concurrent confirmations once at home", async () => {
  const { store, core, arm, signal, agent, endpoint, call } =
    await setupArm(false);
  const listed = (await agent.client.listTools({})).tools;
  for (const name of ["prepare_action", "confirm_action"]) {
    const tool = listed.find((entry) => entry.name === name);
    expect(tool?.outputSchema?.properties).toHaveProperty("data");
    expect(tool?.inputSchema.properties).toHaveProperty(
      name === "prepare_action" ? "execution" : "token",
    );
  }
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
  expect(
    (await call("prepare_action", { action: "arm_home", location_id: "owned" }))
      .structuredContent,
  ).toMatchObject({ error: { code: "ACTION_DISABLED" } });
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

it("delivers the eventual execution report after reconnect without sending another command", async () => {
  const { core, arm, call, store, signal } = await setupArm(false);
  await vi.waitFor(
    async () => {
      expect(
        (await core.running.core.state.health(signal))?.ring_session_status,
      ).toBe("ok");
    },
    { timeout: 25000 },
  );
  const command = await call("prepare_action", {
    action: "arm_away",
    location_id: "owned",
  });
  const {
    data: { token },
  } = command.structuredContent as { data: { token: string } };
  const release = Promise.withResolvers<undefined>();
  const began = Promise.withResolvers<undefined>();
  arm.mockImplementationOnce(() => {
    began.resolve(undefined);
    return release.promise;
  });
  try {
    const reply = call("confirm_action", { token });
    await began.promise;
    const original = core.running.core.links.pairedSession;
    if (!original) throw new Error("The simulated home has no session.");
    original.close("test_disconnect");
    const disconnected = await reply;
    expect(disconnected.structuredContent).toMatchObject({
      error: { code: "HOME_OFFLINE", outcome: "unknown", retryable: false },
    });
    const {
      error: {
        details: { command_id },
      },
    } = disconnected.structuredContent as {
      error: { details: { command_id: string } };
    };
    release.resolve(undefined);
    await vi.waitFor(
      async () => {
        const row = await store.get(
          {
            sql: "SELECT outcome,result_outcome FROM control_command WHERE command_id=@id",
            params: { id: command_id },
          },
          signal,
        );
        expect(row).toEqual({ outcome: "unknown", result_outcome: "done" });
        const audit = await store.all(
          {
            sql: "SELECT action,result FROM audit_entry WHERE event_id=@id AND kind='control' ORDER BY seq",
            params: { id: command_id },
          },
          signal,
        );
        expect(audit).toEqual(
          expect.arrayContaining([
            { action: "outcome", result: "unknown" },
            { action: "receipt.arm_away", result: "done" },
          ]),
        );
      },
      { timeout: 20000 },
    );
    expect(core.running.core.links.pairedSession).not.toBe(original);
    expect(arm).toHaveBeenCalledTimes(1);
    const overview = await call("get_overview", { location_id: "owned" });
    const observed = await core.running.core.state.location("owned", signal);
    if (!observed) throw new Error("The simulated household is missing.");
    expect(overview.structuredContent).toMatchObject({
      data: {
        alarm_mode: "disarmed",
        alarm_mode_as_of: new Date(observed.as_of).toISOString(),
      },
    });
  } finally {
    release.resolve(undefined);
  }
}, 55000);

it("requires an owner decision for this exact Away to Home transition", async () => {
  const { core, call, armHome, arm, signal } = await setupArm(true);
  await vi.waitFor(
    async () => {
      expect(
        (await core.running.core.state.health(signal))?.ring_session_status,
      ).toBe("ok");
    },
    { timeout: 25000 },
  );
  const prepare = async (
    locationId: string,
    execution: "interactive" | "automatic" = "interactive",
  ) => {
    const reply = await call("prepare_action", {
      action: "arm_home",
      location_id: locationId,
      execution,
    });
    expect(reply.structuredContent).toMatchObject({
      data: {
        status: "awaiting_confirmation",
        plan: { action: "arm_home", location_id: locationId },
      },
    });
    return (
      reply.structuredContent as {
        data: { token: string; confirmation_url?: string };
      }
    ).data;
  };
  const direct = await prepare("owned");
  expect(direct.confirmation_url).toBeUndefined();
  expect(
    (await call("confirm_action", { token: direct.token })).structuredContent,
  ).toMatchObject({ data: { outcome: "done" } });
  expect(armHome.mock.calls.map(([id]) => id)).toEqual(["owned"]);
  const first = await prepare("away", "automatic");
  const other = await prepare("away");
  const link = new URL(String(first.confirmation_url));
  expect(link.origin).toBe(core.url);
  const confirm = (token: string) => call("confirm_action", { token });
  expect((await confirm(first.token)).isError).toBe(true);
  const cookie = await browserOwnerSession(core, link.href);
  const page = await fetch(link, { headers: { cookie } });
  expect(page.status).toBe(200);
  const html = await page.text();
  expect(html).toContain("Test cottage");
  expect(html).toContain("Away to Home");
  expect((await confirm(first.token)).isError).toBe(true);
  const csrf = /name="form_token" value="([^"]+)"/.exec(html)?.[1];
  expect(csrf).toBeTruthy();
  const decide = (url: URL, formToken: string, decision: string) =>
    fetch(url, {
      method: "POST",
      headers: { cookie, origin: core.url },
      body: new URLSearchParams({ form_token: formToken, decision }),
      redirect: "manual",
    });
  expect((await decide(link, "wrong", "approve")).ok).toBe(false);
  expect(
    (
      await decide(
        new URL(String(other.confirmation_url)),
        String(csrf),
        "approve",
      )
    ).ok,
  ).toBe(false);
  expect((await decide(link, String(csrf), "approve")).ok).toBe(true);
  expect((await confirm(other.token)).isError).toBe(true);
  const results = await Promise.all([
    confirm(first.token),
    confirm(first.token),
  ]);
  expect(results.filter((r) => !r.isError)).toHaveLength(1);
  expect(results.find((r) => !r.isError)?.structuredContent).toMatchObject({
    data: {
      outcome: "done",
      advance_notice: "unconfirmed",
      outcome_notice: "unconfirmed",
    },
  });
  expect(armHome.mock.calls.map(([id]) => id)).toEqual(["owned", "away"]);
  expect(arm).not.toHaveBeenCalled();
}, 40000);

it("lets read, media and control clients request automatic arming while preserving Away to Home approval and readable notices", async () => {
  const { core, endpoint, armHome, signal, call } = await setupArm(
    true,
    false,
    true,
  );
  await vi.waitFor(
    async () => {
      expect(
        (await core.running.core.state.health(signal))?.ring_session_status,
      ).toBe("ok");
    },
    { timeout: 25000 },
  );
  const request = {
    action: "arm_home",
    execution: "automatic",
    location_id: "owned",
  };
  expect((await fetch(endpoint, { method: "POST" })).status).toBe(401);
  for (const scope of ["read", "media", "control"]) {
    const connection = await connectOverHttp(endpoint, {
      accessToken: await linkAgent(endpoint, undefined, scope),
    });
    cleanups.push(() => connection.close());
    const invoke = (args: Record<string, unknown>) =>
      connection.client.callTool({ name: "prepare_action", arguments: args });
    const before = armHome.mock.calls.length;
    expect((await invoke({ ...request, location_id: "shared" })).isError).toBe(
      true,
    );
    expect(
      (await invoke({ ...request, execution: "interactive" }))
        .structuredContent,
    ).toMatchObject({ data: { status: "awaiting_confirmation" } });
    for (const execution of ["automatic", "interactive"]) {
      const pending = await invoke({
        ...request,
        location_id: "away",
        execution,
      });
      expect(pending.structuredContent).toMatchObject({
        data: {
          status: "awaiting_confirmation",
        },
      });
      const { data } = pending.structuredContent as {
        data: { token: string; confirmation_url: string };
      };
      expect(data.confirmation_url).toContain("/admin/confirm/");
      const refused = await connection.client.callTool({
        name: "confirm_action",
        arguments: { token: data.token },
      });
      expect(refused.structuredContent).toMatchObject({
        error: { code: "CONFIRMATION_INVALID" },
      });
    }
    expect(armHome.mock.calls.length).toBe(before);
    const result = await invoke(request);
    expect(result.structuredContent).toMatchObject({
      data: {
        status: "executed",
        outcome: "done",
        advance_notice: "unconfirmed",
        outcome_notice: "unconfirmed",
      },
    });
    expect(armHome.mock.calls.length).toBe(before + 1);
    const { data } = result.structuredContent as {
      data: { command_id: string };
    };
    const history = await call("get_events", { location_id: "owned" });
    const { data: page } = history.structuredContent as {
      data: { events: { kind: string; control?: { command_id: string } }[] };
    };
    const notices = page.events.filter(
      (e) => e.control?.command_id === data.command_id,
    );
    expect(notices.map((e) => e.kind)).toEqual([
      "control.arm_advance",
      "control.arm_outcome",
    ]);
    expect(notices[1]?.control).toMatchObject({
      action: "arm_home",
      outcome: "done",
      advance_notice: "unconfirmed",
    });
  }
}, 60000);

it("resumes a modern Away to Home prompt only with independent approval on the owner page", async () => {
  const { core, endpoint, accessToken, armHome, signal } = await setupArm(true);
  const client = new Client(
    { name: "approval-test", version: "1" },
    {
      ...eraOptions("modern"),
      capabilities: { elicitation: { url: {} } },
    },
  );
  let decision: "accept-only" | "decline" | "approve" = "accept-only";
  const urls: string[] = [];
  client.setRequestHandler("elicitation/create", async (request) => {
    if (request.params.mode !== "url") throw new Error("Expected URL mode");
    const link = new URL(request.params.url);
    expect(link.origin).toBe(core.url);
    expect(link.pathname).toMatch(/^\/admin\/confirm\//);
    urls.push(link.href);
    if (decision === "decline") return { action: "decline" as const };
    if (decision === "approve") {
      const cookie = await browserOwnerSession(core, link.href);
      const page = await fetch(link, { headers: { cookie } });
      const html = await page.text();
      expect(html).toContain("Test cottage");
      expect(html).toContain("Away to Home");
      const csrf = /name="form_token" value="([^"]+)"/.exec(html)?.[1];
      if (!csrf) throw new Error("Missing form token");
      const submission = await fetch(link, {
        method: "POST",
        headers: { cookie, origin: core.url },
        body: new URLSearchParams({ form_token: csrf, decision: "approve" }),
        redirect: "manual",
      });
      expect(submission.ok).toBe(true);
      expect(armHome).not.toHaveBeenCalled();
    }
    return { action: "accept" as const };
  });
  await client.connect(
    new StreamableHTTPClientTransport(endpoint, {
      requestInit: { headers: { authorization: "Bearer " + accessToken } },
    }),
  );
  cleanups.push(() => client.close());
  await vi.waitFor(
    async () => {
      expect(
        (await core.running.core.state.health(signal))?.ring_session_status,
      ).toBe("ok");
    },
    { timeout: 25000 },
  );
  const request = () =>
    client.callTool({
      name: "prepare_action",
      arguments: {
        action: "arm_home",
        location_id: "away",
        execution: "automatic",
      },
    });
  const pending = await request();
  expect(urls).toHaveLength(1);
  expect(pending.structuredContent).toMatchObject({
    data: { status: "awaiting_confirmation", confirmation_url: urls[0] },
  });
  decision = "decline";
  expect((await request()).structuredContent).toMatchObject({
    error: { code: "HUMAN_DECLINED" },
  });
  expect(armHome).not.toHaveBeenCalled();
  decision = "approve";
  expect((await request()).structuredContent).toMatchObject({
    data: {
      status: "executed",
      outcome: "done",
      plan: { action: "arm_home", source_mode: "away", location_id: "away" },
    },
  });
  expect(new Set(urls).size).toBe(3);
  expect(armHome.mock.calls.map(([id]) => id)).toEqual(["away"]);
}, 60000);

it("requires an enabled owned home, control, fresh private page and PIN for a single Disarm", async () => {
  const { core, endpoint, call, disarm, signal } = await setupArm(
    true,
    false,
    true,
  );
  await vi.waitFor(
    async () => {
      expect(
        (await core.running.core.state.health(signal))?.ring_session_status,
      ).toBe("ok");
    },
    { timeout: 25000 },
  );
  const request = {
    name: "prepare_action",
    arguments: { action: "disarm", location_id: "away" },
  };
  const disabled = { error: { code: "ACTION_DISABLED" } };
  const client = new Client(
    { name: "disarm-test", version: "1" },
    { ...eraOptions("modern"), capabilities: { elicitation: { url: {} } } },
  );
  const token = await linkAgent(endpoint, undefined, "control");
  const pin = String(randomInt(10000000, 100000000));
  const csrf = (html: string) => {
    const field = /name="form_token"\s+value="([^"]+)"/.exec(html)?.[1];
    if (!field) throw new Error("Missing session token");
    return field;
  };
  const post = (
    url: string,
    cookie: string,
    fields: Record<string, string>,
    origin = core.url,
  ) =>
    fetch(url, {
      method: "POST",
      headers: { cookie, origin },
      body: new URLSearchParams(fields),
      redirect: "manual",
    });
  let prompts = 0;
  let emptyPinResponse: Response | undefined;
  client.setRequestHandler("elicitation/create", async (challenge) => {
    prompts++;
    if (challenge.params.mode !== "url") throw new Error("Expected URL");
    const url = challenge.params.url;
    const cookie = await browserOwnerSession(core, url);
    const html = await (await fetch(url, { headers: { cookie } })).text();
    expect(html).toContain("Disarm this household?");
    expect(html).toContain("data-remaining-ms");
    expect(html).toContain("Requested by");
    expect(html).toContain('type="password"');
    const fields = { form_token: csrf(html), decision: "approve", pin };
    if (prompts === 2) {
      for (let tries = 1; tries <= 5; tries++) {
        const response = await post(url, cookie, { ...fields, pin: "000000" });
        expect(response.status).toBe(403);
        if (tries === 5) expect(await response.text()).toContain("locked");
      }
      return { action: "accept" as const };
    }
    expect(
      (await post(url, cookie, { ...fields, form_token: "wrong" })).status,
    ).toBe(403);
    expect((await post(url, cookie, fields, "https://other.test")).status).toBe(
      403,
    );
    const stale = vi
      .spyOn(SystemClock.prototype, "now")
      .mockReturnValue(Date.now() + 300001);
    try {
      expect((await post(url, cookie, fields)).status).toBe(403);
    } finally {
      stale.mockRestore();
    }
    emptyPinResponse = await post(url, cookie, { ...fields, pin: "" });
    const wrong = await post(url, cookie, { ...fields, pin: "000000" });
    expect(wrong.status).toBe(403);
    expect(await wrong.text()).toContain("remaining: 4");
    const response = await post(url, cookie, fields);
    expect(response.status).toBe(200);
    expect((await response.text()).includes(pin)).toBe(false);
    expect((await post(url, cookie, fields)).status).toBe(410);
    expect(disarm).not.toHaveBeenCalled();
    return { action: "accept" as const };
  });
  await client.connect(
    new StreamableHTTPClientTransport(endpoint, {
      requestInit: { headers: { authorization: "Bearer " + token } },
    }),
  );
  cleanups.push(() => client.close());
  expect((await client.callTool(request)).structuredContent).toMatchObject(
    disabled,
  );
  const start = await fetch(core.url + "/admin/sign-in", {
    redirect: "manual",
  });
  const callback = await core.standIn.signInAsOwner(
    start.headers.get("location") ?? "",
  );
  const cookieOf = (response: Response, name: string) =>
    response.headers
      .getSetCookie()
      .find((c) => c.startsWith(name + "="))
      ?.split(";")[0] ?? "";
  const end = await fetch(core.url + "/sign-in/return?" + callback.toString(), {
    headers: { cookie: cookieOf(start, "admin_sign_in") },
    redirect: "manual",
  });
  const cookie = cookieOf(end, "admin_session");
  const admin = async () =>
    (await fetch(core.url + "/admin", { headers: { cookie } })).text();
  const initial = await admin();
  expect(initial).toContain("Shared · Read only");
  const formToken = csrf(initial);
  const management = core.url + "/admin/disarm";
  const setup = {
    form_token: formToken,
    operation: "pin",
    confirmation: "PIN",
    pin,
    repeat: pin,
  };
  expect(
    (await post(management, cookie, { ...setup, form_token: "wrong" })).status,
  ).toBe(403);
  expect(
    (await post(management, cookie, setup, "https://other.test")).status,
  ).toBe(403);
  expect(
    (await post(management, cookie, { ...setup, confirmation: "" })).status,
  ).toBe(403);
  expect((await admin()).includes("Bridge PIN · Not set")).toBe(true);
  const stale = vi
    .spyOn(SystemClock.prototype, "now")
    .mockReturnValue(Date.now() + 300001);
  try {
    expect((await post(management, cookie, setup)).status).toBe(403);
  } finally {
    stale.mockRestore();
  }
  expect((await post(management, cookie, setup)).status).toBe(303);
  const enable = {
    form_token: formToken,
    operation: "enable",
    confirmation: "ENABLE",
    home: "away",
  };
  expect(
    (await post(management, cookie, { ...enable, home: "shared" })).status,
  ).toBe(403);
  expect((await post(management, cookie, enable)).status).toBe(303);
  expect(
    (await call(request.name, request.arguments)).structuredContent,
  ).toMatchObject(disabled);
  expect(
    (
      await client.callTool({
        ...request,
        arguments: { ...request.arguments, execution: "automatic" },
      })
    ).structuredContent,
  ).toMatchObject(disabled);
  const result = await client.callTool(request);
  expect(emptyPinResponse?.status).toBe(400);
  expect(await emptyPinResponse?.text()).toContain("Enter your bridge PIN");
  expect(JSON.stringify(result).includes(pin)).toBe(false);
  expect(result.structuredContent).toMatchObject({
    data: { status: "executed", outcome: "done", plan: { action: "disarm" } },
  });
  expect(prompts).toBe(1);
  expect(disarm.mock.calls.map(([id]) => id)).toEqual(["away"]);
  expect((await client.callTool(request)).structuredContent).toMatchObject(
    disabled,
  );
  expect(prompts).toBe(2);
  expect(core.logLines.some((line) => line.includes(pin))).toBe(false);
  expect(disarm).toHaveBeenCalledTimes(1);
  const history = await call("get_events", { location_id: "away" });
  const page = history.structuredContent as {
    data: { events: { kind: string; priority: string }[] };
  };
  expect(
    page.data.events
      .filter((e) => e.kind === "security.disarm_locked")
      .map((e) => e.priority),
  ).toEqual(["HIGH"]);
}, 60000);
