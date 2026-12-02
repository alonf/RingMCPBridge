// The MCP Endpoint (T024, T025) as agents reach it: the SDK client in both protocol eras over HTTP, a real
// Inquiry over the 100-device home in SQLite State, and a token checker standing in for the Issuer.
// The real Issuer's tokens reach the endpoint in bridge/test/issuer/. Also mode A's stdio, and the
// completeness check: every iteration 001 tool answers in both eras, and every iteration 001 error
// code that contracts/errors.md lists is seen by a test.
import { readFileSync } from "node:fs";
import { request as httpRequest } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import {
  Client,
  InsufficientScopeError,
  SdkHttpError,
} from "@modelcontextprotocol/client";
import type { CallToolResult } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { errorEnvelope, TOOL_CATALOG } from "../../src/contract/index.ts";
import type { ErrorCode } from "../../src/contract/index.ts";
import {
  McpEndpoint,
  TOKEN_CHECK_TIMEOUT_MS,
  TOOL_DEADLINE_MS,
  UNAVAILABLE_RETRY_AFTER_S,
} from "../../src/core/clients/mcp-endpoint/index.ts";
import type {
  InquiryReads,
  TokenCheck,
} from "../../src/core/clients/mcp-endpoint/index.ts";
import {
  estimateTokens,
  TOKEN_BUDGET,
} from "../../src/core/engines/summary/index.ts";
import { InquiryError } from "../../src/core/managers/inquiry/index.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import { Logger } from "../../src/utilities/logging/index.ts";
import { HEBREW_DEVICE_ID, HEBREW_DEVICE_NAME } from "../scenarios/index.ts";
import { connectOverHttp, eraOptions } from "../support/index.ts";
import type { ConnectedClient, ProtocolEra } from "../support/index.ts";
import { HOME_AS_OF, startCoreReads } from "./core-fixture.ts";
import type { CoreReads } from "./core-fixture.ts";

const ERAS: readonly ProtocolEra[] = ["legacy", "modern"];
const ISSUER = "https://core.example.test/oauth";
const AGENT = "agent-1";
const OTHER_AGENT = "agent-2";
const READS_PER_HOUR = 600;
/** The read latency budget inside the bridge, at the 95th percentile (plan "Performance Goals"). */
const LATENCY_BUDGET_MS = 500;
const LATENCY_SAMPLES_PER_TOOL = 25;
const HOUR_MS = 3_600_000;
const ERRORS_CONTRACT = fileURLToPath(
  new URL(
    "../../../specs/001-ring-mcp-bridge/contracts/errors.md",
    import.meta.url,
  ),
);
const PUBLISHED = fileURLToPath(new URL("../../../schemas/", import.meta.url));

/** What the tests saw: each tool answering in each era, and each error code. */
const seenTools = new Set<string>();
const seenCodes = new Set<ErrorCode>();

function hourFromNow(): number {
  return Math.floor(Date.now() / 1000) + 3600;
}

/** The clock the token checker moves for a check that never answers. */
let tokenClock: FakeClock | undefined;

/** The token checker standing in for the Issuer: what each token value means. */
function tokenCheck(token: string): Promise<TokenCheck> {
  switch (token) {
    case "issuer-slow":
      void tokenClock?.advance(TOKEN_CHECK_TIMEOUT_MS);
      return new Promise<never>(() => undefined);
    case "good-other":
      return Promise.resolve({
        kind: "valid",
        clientId: OTHER_AGENT,
        subject: "owner-sub",
        scopes: ["read"],
        expiresAt: hourFromNow(),
      });
    case "good":
      return Promise.resolve({
        kind: "valid",
        clientId: AGENT,
        subject: "owner-sub",
        scopes: ["read"],
        expiresAt: hourFromNow(),
      });
    case "no-read":
      return Promise.resolve({
        kind: "valid",
        clientId: AGENT,
        subject: "owner-sub",
        scopes: ["openid"],
        expiresAt: hourFromNow(),
      });
    case "issuer-down":
      return Promise.resolve({ kind: "unavailable" });
    case "issuer-broken":
      return Promise.reject(new Error("token-check-secret-detail"));
    default:
      return Promise.resolve({ kind: "invalid" });
  }
}

interface Harness {
  readonly url: URL;
  readonly endpoint: McpEndpoint;
  readonly clock: FakeClock;
  readonly lines: string[];
  /** Makes every Inquiry read do this instead, until `restore`. */
  answerWith(read: () => Promise<never>): void;
  /** Adds a field the contract does not declare to every Inquiry reply, until `restore`. */
  addUndeclaredField(): void;
  /**
   * Cuts the overview's offline list to one device while its count says 40, as the Summary engine
   * cuts a home too large for the budget, until `restore`.
   */
  cutOverview(): void;
  restore(): void;
  close(): Promise<void>;
}

async function startEndpoint(readsPerHour = READS_PER_HOUR): Promise<Harness> {
  const clock = new FakeClock(HOME_AS_OF + 30_000);
  tokenClock = clock;
  const lines: string[] = [];
  const core: CoreReads = await startCoreReads(clock);
  let instead: (() => Promise<never>) | undefined;
  let undeclared = false;
  let cut = false;
  const cutOffline = async <Reply extends object>(
    reply: Promise<Reply>,
  ): Promise<Reply> => {
    const whole = await reply;
    if (!cut) {
      return whole;
    }
    const { data } = whole as unknown as {
      data: { offline_devices: unknown[]; counts: object };
    };
    return {
      ...whole,
      data: {
        ...data,
        offline_devices: data.offline_devices.slice(0, 1),
        counts: { ...data.counts, offline_devices: 40 },
      },
    };
  };
  const decorate = async <Reply extends object>(
    reply: Promise<Reply>,
  ): Promise<Reply> =>
    undeclared ? { ...(await reply), undeclared_field: "extra" } : reply;
  const inquiry: InquiryReads = {
    getOverview: (request, signal) =>
      instead?.() ??
      cutOffline(decorate(core.inquiry.getOverview(request, signal))),
    listDevices: (request, signal) =>
      instead?.() ?? decorate(core.inquiry.listDevices(request, signal)),
    getDevice: (request, signal) =>
      instead?.() ?? decorate(core.inquiry.getDevice(request, signal)),
    setPushFilter: (r, id, s) =>
      instead?.() ?? decorate(core.inquiry.setPushFilter(r, id, s)),
    getHistory: (request, signal) =>
      instead?.() ?? decorate(core.inquiry.getHistory(request, signal)),
    getMotion: (request, signal) =>
      instead?.() ?? decorate(core.inquiry.getMotion(request, signal)),
    getHealth: (signal) =>
      instead?.() ?? decorate(core.inquiry.getHealth(signal)),
    getEvents: (request, clientId, signal) =>
      instead?.() ??
      decorate(core.inquiry.getEvents(request, clientId, signal)),
  };
  // The endpoint needs its own URL, so it is built once the server listens, before any request.
  const routes: { endpoint?: McpEndpoint } = {};
  const server = serve({
    fetch: (request) =>
      routes.endpoint === undefined
        ? new Response("starting", { status: 503 })
        : routes.endpoint.fetch(request),
    port: 0,
    hostname: "127.0.0.1",
  });
  await new Promise<void>((resolve) => {
    server.once("listening", resolve);
  });
  const url = new URL(
    `http://127.0.0.1:${String((server.address() as AddressInfo).port)}/mcp`,
  );
  const endpoint = new McpEndpoint(
    {
      resource: url.href,
      issuer: ISSUER,
      allowedHosts: ["127.0.0.1"],
      readsPerHour,
    },
    {
      inquiry,
      tokens: { checkAccessToken: tokenCheck },
      clock,
      logger: new Logger({
        sink: (line) => lines.push(line),
        now: () => clock.now(),
        minLevel: "debug",
      }),
    },
  );
  routes.endpoint = endpoint;
  return {
    url,
    endpoint,
    clock,
    lines,
    answerWith: (read) => {
      instead = read;
    },
    addUndeclaredField: () => {
      undeclared = true;
    },
    cutOverview: () => {
      cut = true;
    },
    restore: () => {
      instead = undefined;
      undeclared = false;
      cut = false;
    },
    close: async () => {
      await new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      });
      await core.close();
    },
  };
}

function argumentsFor(tool: string): Record<string, unknown> {
  if (tool === "get_history")
    return { from: new Date(HOME_AS_OF - 3600000).toISOString() };
  if (tool === "set_push_filter") return { enabled: true, priority: "LOW" };
  return tool === "get_device" ? { device_id: HEBREW_DEVICE_ID } : {};
}

/** The reply's line of words: its second text block, after the JSON (DRIFT-001-82). */
function textOf(result: CallToolResult): string {
  const [, line] = result.content;
  return line?.type === "text" ? line.text : "";
}

/** The reply's first text block, parsed: the structured content as JSON (DRIFT-001-82). */
function jsonOf(result: CallToolResult): unknown {
  const [first] = result.content;
  return first?.type === "text" ? JSON.parse(first.text) : undefined;
}

/** What a model is given: the text blocks alone, or the structured content alone. */
function textView(result: CallToolResult): readonly unknown[] {
  return result.content;
}

/** The error envelope a failed call carries, after checking it against the contract. */
function failureOf(result: CallToolResult, code: ErrorCode) {
  expect(result.isError).toBe(true);
  const envelope = errorEnvelope.parse(result.structuredContent);
  expect(envelope.error.code).toBe(code);
  expect(jsonOf(result)).toEqual(result.structuredContent);
  expect(textOf(result)).toBe(envelope.error.message);
  seenCodes.add(envelope.error.code);
  return envelope.error;
}

function published(document: string): Readonly<Record<string, unknown>> {
  const parsed = JSON.parse(
    readFileSync(`${PUBLISHED}${document}`, "utf8"),
  ) as { readonly $defs: Readonly<Record<string, unknown>> };
  return parsed.$defs;
}

function withoutDialect(schema: unknown): unknown {
  if (typeof schema !== "object" || schema === null) {
    return schema;
  }
  return Object.fromEntries(
    Object.entries(schema).filter(([key]) => key !== "$schema"),
  );
}

describe.each(ERAS)("the MCP endpoint in the %s era", (era) => {
  let harness: Harness;
  let agent: ConnectedClient;

  beforeAll(async () => {
    harness = await startEndpoint();
    agent = await connectOverHttp(harness.url, { accessToken: "good", era });
    expect(agent.client.getProtocolEra()).toBe(era);
  });

  afterAll(async () => {
    await agent.close();
    await harness.close();
  });

  function call(tool: string, args: Record<string, unknown>) {
    return agent.client.callTool({ name: tool, arguments: args });
  }

  it("lists the read tools, read-only, with the inputs and replies the contract publishes", async () => {
    const { tools } = await agent.client.listTools();
    const inputs = published("tool-inputs.schema.json");
    const replies = published("tool-replies.schema.json");

    expect(tools.map((tool) => tool.name)).toEqual(
      TOOL_CATALOG.map((tool) => tool.name),
    );
    for (const tool of tools) {
      expect(withoutDialect(tool.inputSchema)).toEqual(inputs[tool.name]);
      expect(withoutDialect(tool.outputSchema)).toEqual(replies[tool.name]);
      expect(tool.annotations?.readOnlyHint).toBe(
        tool.name !== "set_push_filter",
      );
    }
  });

  it.each(TOOL_CATALOG.map((tool) => [tool.name, tool] as const))(
    "answers %s with a reply its contract accepts, in its text as JSON too, and a line of words without Ring's",
    async (name, tool) => {
      const result = await call(name, argumentsFor(name));

      expect(result.isError).toBeFalsy();
      const reply = tool.reply.parse(result.structuredContent) as {
        readonly as_of: string;
        readonly freshness: string;
      };
      expect(reply).toMatchObject({
        as_of: new Date(
          name === "set_push_filter" ? HOME_AS_OF + 30000 : HOME_AS_OF,
        ).toISOString(),
        freshness: name === "set_push_filter" ? "live" : "cached",
      });
      // claude.ai shows its model the text alone: the whole reply must be in it (DRIFT-001-82).
      expect(jsonOf(result)).toEqual(result.structuredContent);
      expect(textOf(result)).toContain(reply.as_of);
      expect(textOf(result)).not.toContain(HEBREW_DEVICE_NAME);
      seenTools.add(`${era}:${name}`);
    },
  );

  it("keeps the 100-device home's overview and device list within 8,000 tokens, as agents receive them", async () => {
    const overview = await call("get_overview", {});
    const list = await call("list_devices", {});

    // What a model is given: the text blocks (the JSON and its line), or the structured reply. A
    // client hands its model one of the two: claude.ai the text, ChatGPT and Claude Code the
    // structured reply (DRIFT-001-82). Each must fit.
    for (const result of [overview, list]) {
      expect(estimateTokens(textView(result))).toBeLessThanOrEqual(
        TOKEN_BUDGET,
      );
      expect(estimateTokens(result.structuredContent)).toBeLessThanOrEqual(
        TOKEN_BUDGET,
      );
    }
    expect(list.structuredContent).toMatchObject({ data: { count: 100 } });
  });

  it("leaves out a reply field the contract does not declare, which the agent's client would refuse", async () => {
    harness.addUndeclaredField();
    try {
      const result = await call("get_health", {});

      expect(result.isError).toBeFalsy();
      expect(result.structuredContent).not.toHaveProperty("undeclared_field");
    } finally {
      harness.restore();
    }
  });

  it("answers an input the contract does not allow with INVALID_ARGUMENT, naming the field", async () => {
    const unknownField = failureOf(
      await call("list_devices", { colour: "red" }),
      "INVALID_ARGUMENT",
    );
    const missing = failureOf(await call("get_device", {}), "INVALID_ARGUMENT");
    const wrongType = failureOf(
      await call("list_devices", { type: "toaster" }),
      "INVALID_ARGUMENT",
    );

    expect(unknownField).toMatchObject({ retryable: false });
    expect(unknownField.message).toContain("colour");
    expect(missing.message).toContain("device_id");
    expect(wrongType.message).toContain("type");
    expect(wrongType.message).not.toContain("toaster");
  });

  it("answers INVALID_ARGUMENT with the owned locations' ids when no location is named among several", async () => {
    harness.answerWith(() =>
      Promise.reject(
        new InquiryError(
          "invalid_argument",
          "Name the location: the bridge holds more than one.",
          { details: { location_ids: ["location-1", "location-2"] } },
        ),
      ),
    );
    try {
      const failure = failureOf(
        await call("get_overview", {}),
        "INVALID_ARGUMENT",
      );
      expect(failure.details).toEqual({
        location_ids: ["location-1", "location-2"],
      });
    } finally {
      harness.restore();
    }
  });

  it("answers NOT_FOUND for a device the bridge does not hold", async () => {
    const failure = failureOf(
      await call("get_device", { device_id: "no-such-device" }),
      "NOT_FOUND",
    );

    expect(failure.retryable).toBe(false);
  });

  // CP-10's review: a list cut to fit the budget is not the home's total.
  it("summarizes the overview with the whole home's counts, and says when a list was cut", async () => {
    const whole = textOf(await call("get_overview", {}));
    expect(whole).not.toContain("shortened");

    harness.cutOverview();
    try {
      const shortened = textOf(await call("get_overview", {}));
      expect(shortened).toContain("40 offline");
      expect(shortened).toContain(
        "Some lists are shortened to fit; the counts are the whole home's.",
      );
    } finally {
      harness.restore();
    }
  });

  it("answers BRIDGE_UNAVAILABLE, to try again in 30 s, while the store is down", async () => {
    harness.answerWith(() =>
      Promise.reject(
        new InquiryError("unavailable", "The home could not be read."),
      ),
    );
    try {
      const failure = failureOf(
        await call("get_health", {}),
        "BRIDGE_UNAVAILABLE",
      );
      expect(failure).toMatchObject({
        retryable: true,
        retry_after_s: UNAVAILABLE_RETRY_AFTER_S,
      });
    } finally {
      harness.restore();
    }
  });

  it("answers INTERNAL for a failure it did not expect, logging it and showing none of it", async () => {
    harness.answerWith(() =>
      Promise.reject(new Error("internal-secret-detail")),
    );
    try {
      const result = await call("list_devices", {});
      const failure = failureOf(result, "INTERNAL");
      expect(JSON.stringify(result)).not.toContain("internal-secret-detail");
      expect(failure.retryable).toBe(false);
      expect(harness.lines.join("\n")).toContain("mcp_tool_failed");
    } finally {
      harness.restore();
    }
  });

  it("answers TIMEOUT after 60 s, even for a read that never looks at its signal", async () => {
    harness.answerWith(() => {
      void harness.clock.advance(TOOL_DEADLINE_MS);
      return new Promise<never>(() => undefined);
    });
    try {
      const failure = failureOf(await call("get_overview", {}), "TIMEOUT");
      expect(failure.retryable).toBe(true);
    } finally {
      harness.restore();
    }
  });

  it("logs each call with its tool, outcome and agent, and never the token", async () => {
    await call("get_health", {});

    const line = harness.lines.findLast((entry) =>
      entry.includes("mcp_tool_called"),
    );
    expect(line).toContain('"tool":"get_health"');
    expect(line).toContain('"outcome":"ok"');
    expect(line).toContain(`"client_id":"${AGENT}"`);
    expect(harness.lines.join("\n")).not.toContain("good");
  });
});

describe("the MCP endpoint's door: tokens, metadata and hosts", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await startEndpoint();
  });

  afterAll(async () => {
    await harness.close();
  });

  function post(
    token: string | undefined,
    headers: Readonly<Record<string, string>> = {},
  ): Promise<Response> {
    return fetch(harness.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
        ...headers,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
        params: {},
      }),
    });
  }

  it.each([
    ["no token", undefined],
    ["an unknown token", "not-a-token"],
  ])(
    "refuses %s with 401, naming where to find how to link",
    async (_label, token) => {
      const response = await post(token);

      expect(response.status).toBe(401);
      const challenge = response.headers.get("www-authenticate") ?? "";
      expect(challenge).toContain('error="invalid_token"');
      expect(challenge).toContain(
        `resource_metadata="${harness.endpoint.metadataUrl}"`,
      );
    },
  );

  it("refuses a token without the read scope with 403", async () => {
    const response = await post("no-read");

    expect(response.status).toBe(403);
    expect(response.headers.get("www-authenticate")).toContain(
      'error="insufficient_scope"',
    );
  });

  it("answers 503 with Retry-After while the Issuer cannot check tokens, so the agent keeps its token", async () => {
    const response = await post("issuer-down");

    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("30");
    expect(response.headers.get("www-authenticate")).toBeNull();
  });

  it("answers 503 when the Issuer takes longer than 5 s to check a token, never 500", async () => {
    const response = await post("issuer-slow");

    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("30");
  });

  it("answers 500 when a token check fails unexpectedly, logging it without the detail reaching the agent", async () => {
    const response = await post("issuer-broken");

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("token-check-secret-detail");
    expect(harness.lines.join("\n")).toContain("mcp_token_check_failed");
  });

  it.each(ERAS)(
    "tells an SDK client in the %s era that it must link first, or lacks the read scope",
    async (era) => {
      const unlinked = connectOverHttp(harness.url, { era });
      const unscoped = connectOverHttp(harness.url, {
        accessToken: "no-read",
        era,
      });

      await expect(unlinked).rejects.toBeInstanceOf(SdkHttpError);
      await expect(unlinked).rejects.toMatchObject({ status: 401 });
      await expect(unscoped).rejects.toBeInstanceOf(InsufficientScopeError);
    },
  );

  it("serves the protected-resource metadata: the endpoint, its Issuer and the read scope", async () => {
    expect(harness.endpoint.metadataUrl).toBe(
      `${harness.url.origin}/.well-known/oauth-protected-resource/mcp`,
    );
    const response = await fetch(harness.endpoint.metadataUrl);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      resource: harness.url.href,
      authorization_servers: [ISSUER],
      scopes_supported: ["read"],
      bearer_methods_supported: ["header"],
      resource_name: "Ring MCP Bridge",
    });
  });

  it("refuses a Host it does not answer to, and a request from a web page", async () => {
    const foreignHost = await new Promise<number>((resolve, reject) => {
      const request = httpRequest(
        harness.url,
        {
          method: "POST",
          headers: {
            host: "bridge.attacker.example.test",
            authorization: "Bearer good",
            "content-type": "application/json",
          },
        },
        (response) => {
          response.resume();
          resolve(response.statusCode ?? 0);
        },
      );
      request.on("error", reject);
      request.end("{}");
    });
    const fromPage = await post("good", {
      origin: "https://page.example.test",
    });

    expect(foreignHost).toBe(403);
    expect(fromPage.status).toBe(403);
  });

  it("answers 404 for a path that is neither the endpoint nor its metadata", async () => {
    const response = await fetch(new URL("/elsewhere", harness.url));

    expect(response.status).toBe(404);
  });
});

// T025: the read rate limit, per agent, in memory.
describe.each(ERAS)("the read rate limit in the %s era", (era) => {
  const perHour = 3;
  let harness: Harness;

  beforeAll(async () => {
    harness = await startEndpoint(perHour);
  });

  afterAll(async () => {
    await harness.close();
  });

  it("refuses an agent's reads past its hourly limit with RATE_LIMITED and the seconds until one is free, counting each agent apart", async () => {
    const agent = await connectOverHttp(harness.url, {
      accessToken: "good",
      era,
    });
    const other = await connectOverHttp(harness.url, {
      accessToken: "good-other",
      era,
    });
    try {
      const health = () =>
        agent.client.callTool({ name: "get_health", arguments: {} });
      for (let read = 0; read < perHour; read += 1) {
        expect((await health()).isError).toBeFalsy();
        await harness.clock.advance(60_000);
      }

      const refused = failureOf(await health(), "RATE_LIMITED");
      expect(refused).toMatchObject({
        retryable: true,
        retry_after_s: (HOUR_MS - perHour * 60_000) / 1000,
      });
      expect(refused.message).toContain(String(perHour));
      const again = failureOf(await health(), "RATE_LIMITED");
      expect(again.retry_after_s).toBe(refused.retry_after_s);

      expect(
        (await other.client.callTool({ name: "get_health", arguments: {} }))
          .isError,
      ).toBeFalsy();

      await harness.clock.advance(HOUR_MS - perHour * 60_000);
      expect((await health()).isError).toBeFalsy();
    } finally {
      await agent.close();
      await other.close();
    }
  });
});

// The bridge-latency-budget gate (plan "Performance Goals", T025): tool reads take at most 0.5 s at
// the 95th percentile inside the bridge, measured around each call over loopback HTTP, so the
// SDK client's own work counts against the bridge.
describe("the read latency budget (bridge-latency-budget)", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await startEndpoint(100_000);
  });

  afterAll(async () => {
    await harness.close();
  });

  it.each(ERAS)(
    "answers the four read tools within 0.5 s at the 95th percentile on the 100-device home, in the %s era",
    async (era) => {
      const agent = await connectOverHttp(harness.url, {
        accessToken: "good",
        era,
      });
      const durations: number[] = [];
      try {
        for (const tool of TOOL_CATALOG) {
          for (let read = 0; read < LATENCY_SAMPLES_PER_TOOL; read += 1) {
            const started = performance.now();
            const result = await agent.client.callTool({
              name: tool.name,
              arguments: argumentsFor(tool.name),
            });
            durations.push(performance.now() - started);
            expect(result.isError).toBeFalsy();
          }
        }
      } finally {
        await agent.close();
      }
      durations.sort((left, right) => left - right);
      const p95 = durations[Math.ceil(durations.length * 0.95) - 1] ?? 0;

      expect(p95).toBeLessThanOrEqual(LATENCY_BUDGET_MS);
    },
    60_000,
  );
});

describe("the MCP endpoint over stdio, in mode A", () => {
  const fixture = fileURLToPath(new URL("./stdio-fixture.ts", import.meta.url));

  it.each(ERAS)(
    "serves the tools to the process that started it in the %s era, with the log on stderr",
    async (era) => {
      const transport = new StdioClientTransport({
        command: process.execPath,
        args: [fixture],
        stderr: "pipe",
      });
      const logged: string[] = [];
      transport.stderr?.on("data", (chunk: Buffer) => {
        logged.push(chunk.toString("utf8"));
      });
      const client = new Client(
        { name: "bridge-tests", version: "0.0.0" },
        eraOptions(era),
      );
      await client.connect(transport);
      try {
        expect(client.getProtocolEra()).toBe(era);
        const result = await client.callTool({
          name: "get_health",
          arguments: {},
        });

        expect(result.isError).toBeFalsy();
        expect(result.structuredContent).toMatchObject({
          data: { home_link: { status: "up" } },
        });
        expect(logged.join("")).toContain("mcp_tool_called");
      } finally {
        await client.close();
      }
    },
    30_000,
  );
});

// The codes errors.md lists for the iteration 001 tools, plus the two every tool can return.
function iteration001Codes(): {
  readonly tools: readonly string[];
  readonly codes: ReadonlySet<string>;
} {
  const lines = readFileSync(ERRORS_CONTRACT, "utf8").split("\n");
  const header = lines.find((line) => line.startsWith("| Tool |")) ?? "";
  const columns = header.split("|").map((cell) => cell.trim());
  const tools: string[] = [];
  const codes = new Set<string>(["INTERNAL", "BRIDGE_UNAVAILABLE"]);
  for (const line of lines) {
    const cells = line.split("|").map((cell) => cell.trim());
    const name = /^`([a-z_]+)` \(00[12]\)$/.exec(cells[1] ?? "")?.[1];
    if (name === undefined) {
      continue;
    }
    tools.push(name);
    cells.forEach((cell, index) => {
      if (cell === "x") {
        codes.add(columns[index] ?? "");
      }
    });
  }
  return { tools, codes };
}

/** Codes whose test comes with a later task: none may be seen yet, and each must be listed. */
const PENDING_CODES: ReadonlyMap<string, string> = new Map();

describe("the MCP endpoint's completeness check (T024)", () => {
  it("sees every iteration 001 and 002 tool answer in both eras, and every error code errors.md lists for them", () => {
    const contract = iteration001Codes();

    expect(TOOL_CATALOG.map((tool) => tool.name)).toEqual([
      ...contract.tools,
      "set_push_filter",
      "get_history",
      "get_motion",
    ]);
    expect([...seenTools].sort()).toEqual(
      ERAS.flatMap((era) =>
        TOOL_CATALOG.map((tool) => `${era}:${tool.name}`),
      ).sort(),
    );
    for (const code of PENDING_CODES.keys()) {
      expect(seenCodes.has(code as ErrorCode)).toBe(false);
    }
    expect(new Set([...seenCodes, ...PENDING_CODES.keys()])).toEqual(
      contract.codes,
    );
  });
});

// T052 (FR-011, FR-030, FR-047, FR-048): get_events through the endpoint, as every read tool is.
describe("get_events through the endpoint", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await startEndpoint(5);
  });

  afterAll(async () => {
    await harness.close();
  });

  it("counts against the agent's hourly reads like every read tool, and refuses an input the contract does not allow", async () => {
    const agent = await connectOverHttp(harness.url, {
      accessToken: "good",
      era: "modern",
    });
    try {
      const events = (args: Record<string, unknown>) =>
        agent.client.callTool({ name: "get_events", arguments: args });

      failureOf(await events({ limit: 0 }), "INVALID_ARGUMENT");
      failureOf(await events({ min_priority: "URGENT" }), "INVALID_ARGUMENT");
      failureOf(await events({ extra: true }), "INVALID_ARGUMENT");
      expect((await events({})).isError).toBeFalsy();
      expect((await events({ limit: 5 })).isError).toBeFalsy();

      failureOf(await events({}), "RATE_LIMITED");
    } finally {
      await agent.close();
    }
  });
});
