// MCP Events on the endpoint (T048) as an agent reaches it: the `events` capability and the event
// type in both protocol eras, a subscription verified and answered, the refusals mapped to the
// guide's errors (-32015 for a callback that fails verification), a client without the read scope
// refused before any method runs, and nothing served without Delivery.
import { createHmac } from "node:crypto";
import type { AddressInfo } from "node:net";
import { serve } from "@hono/node-server";
import { ProtocolError } from "@modelcontextprotocol/client";
import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import type {
  CoreSecrets,
  SecretLookup,
} from "../../src/core/access/secrets/index.ts";
import {
  DELIVERY_KEY_NAME,
  DeliveryKeySource,
  SubscriptionsStore,
} from "../../src/core/access/subscriptions/index.ts";
import { Delivery } from "../../src/core/clients/delivery/index.ts";
import type {
  CallbackRequest,
  CallbackResponse,
} from "../../src/core/clients/delivery/index.ts";
import {
  CALLBACK_ENDPOINT_ERROR,
  McpEndpoint,
} from "../../src/core/clients/mcp-endpoint/index.ts";
import type {
  InquiryReads,
  TokenCheck,
} from "../../src/core/clients/mcp-endpoint/index.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import { Logger } from "../../src/utilities/logging/index.ts";
import {
  CORE_MIGRATIONS,
  openSqliteQueryLayer,
  runMigrations,
} from "../../src/utilities/query-layer/index.ts";
import {
  generateSealingKey,
  Secret,
} from "../../src/utilities/security/index.ts";
import { startCoreReads } from "./core-fixture.ts";
import { STANDARD_LOCATION_ID } from "../scenarios/index.ts";
import { connectOverHttp } from "../support/index.ts";
import type { ConnectedClient, ProtocolEra } from "../support/index.ts";

const ERAS: readonly ProtocolEra[] = ["legacy", "modern"];
const START = Date.UTC(2026, 10, 18, 9, 0, 0);
const HOST = "connectors.api.openai.com";
const SECRET = `whsec_${Buffer.alloc(32, 7).toString("base64")}`;
const ANY = z.looseObject({});
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;
const HTTP_FORBIDDEN = 403;
const never = new AbortController().signal;

function notCalled(): Promise<never> {
  return Promise.reject(new Error("The events tests make no read."));
}

const NO_READS: InquiryReads = {
  getOverview: notCalled,
  listDevices: notCalled,
  getDevice: notCalled,
  setPushFilter: notCalled,
  getHistory: notCalled,
  getMotion: notCalled,
  getHealth: notCalled,
  getEvents: notCalled,
};

function hourFromNow(): number {
  return Math.floor(Date.now() / 1000) + 3600;
}

function tokenCheck(token: string): Promise<TokenCheck> {
  const scopes = token === "no-read" ? ["openid"] : ["read"];
  return Promise.resolve({
    kind: "valid",
    clientId: "https://chatgpt.example.test/client.json",
    subject: "owner-sub",
    scopes,
    expiresAt: hourFromNow(),
  });
}

class MemorySecrets implements CoreSecrets {
  readonly values = new Map<string, string>([
    [DELIVERY_KEY_NAME, Buffer.from(generateSealingKey()).toString("base64")],
  ]);

  read(name: string): Promise<SecretLookup> {
    const value = this.values.get(name);
    return Promise.resolve(
      value === undefined
        ? { kind: "missing" }
        : { kind: "found", value: new Secret(value) },
    );
  }

  write(name: string, value: Secret<string>): Promise<void> {
    this.values.set(name, value.reveal());
    return Promise.resolve();
  }
}

function echo(request: CallbackRequest): Promise<CallbackResponse> {
  const body = JSON.parse(request.body) as { challenge?: string };
  return Promise.resolve({
    status: 200,
    body: JSON.stringify({ challenge: body.challenge }),
  });
}

interface Harness {
  readonly delivery: Delivery;
  readonly url: URL;
  readonly sent: CallbackRequest[];
  answer: (request: CallbackRequest) => Promise<CallbackResponse>;
  connect(era: ProtocolEra): Promise<ConnectedClient>;
}

const cleanups: (() => Promise<void>)[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }
});

async function start(
  options: {
    withEvents?: boolean;
    withKey?: boolean;
    inquiry?: InquiryReads;
    checkToken?: typeof tokenCheck;
    clientWants?: NonNullable<
      ConstructorParameters<typeof Delivery>[0]["clientWants"]
    >;
  } = {},
): Promise<Harness> {
  const clock = new FakeClock(START);
  const layer = openSqliteQueryLayer(":memory:", { clock });
  await runMigrations(layer, CORE_MIGRATIONS, { clock }, never);
  const secrets = new MemorySecrets();
  if (options.withKey === false) {
    secrets.values.clear();
  }
  const logger = new Logger({
    sink: () => undefined,
    now: () => clock.now(),
    minLevel: "debug",
  });
  const sent: CallbackRequest[] = [];
  const harness: Partial<Harness> & {
    answer: Harness["answer"];
  } = { answer: echo };
  const delivery = new Delivery({
    leaseTerm: () => undefined,
    subscriptions: new SubscriptionsStore({
      store: layer,
      key: new DeliveryKeySource({ secrets }),
      clock,
    }),
    transport: (request) => {
      sent.push(request);
      return harness.answer(request);
    },
    allowedHosts: [HOST],
    deviceLabel: () => Promise.resolve(undefined),
    pushedFrom: () => Promise.resolve("allowed"),
    ...(options.clientWants && { clientWants: options.clientWants }),
    clientAllowed: () => Promise.resolve(true),
    clock,
    logger,
  });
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
  routes.endpoint = new McpEndpoint(
    {
      resource: url.href,
      issuer: "https://core.example.test/oauth",
      allowedHosts: ["127.0.0.1"],
      readsPerHour: 600,
    },
    {
      inquiry: options.inquiry ?? NO_READS,
      tokens: { checkAccessToken: options.checkToken ?? tokenCheck },
      clock,
      logger,
      ...(options.withEvents === false ? {} : { events: delivery }),
    },
  );
  cleanups.push(async () => {
    await routes.endpoint?.stop();
    await delivery.stop();
    await new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
    });
    await layer.close();
  });
  return Object.assign(harness, {
    delivery,
    url,
    sent,
    connect: async (era: ProtocolEra) => {
      const connected = await connectOverHttp(url, {
        accessToken: "good",
        era,
      });
      cleanups.push(() => connected.close());
      return connected;
    },
  });
}

function subscription(url = `https://${HOST}/hook`): {
  method: string;
  params: Record<string, unknown>;
} {
  return {
    method: "events/subscribe",
    params: {
      name: "ring.event",
      arguments: {},
      delivery: { mode: "webhook", url, secret: SECRET },
      cursor: null,
    },
  };
}

const MODERN_META = {
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientCapabilities": {},
  "io.modelcontextprotocol/clientInfo": { name: "events-test", version: "0" },
};

interface WireAnswer {
  readonly result?: Record<string, unknown>;
  readonly error?: { readonly code: number };
}

/** What the wire carries for one request. The SDK client drops capabilities it does not know. */
async function onTheWire(
  url: URL,
  era: ProtocolEra,
  method: string,
  token = "good",
  methodParams?: Record<string, unknown>,
): Promise<{ status: number; answer: WireAnswer }> {
  const legacy = era === "legacy";
  const initialize = {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: MODERN_META["io.modelcontextprotocol/clientInfo"],
  };
  const params =
    legacy && method === "initialize" ? initialize : { ["_meta"]: MODERN_META };
  const response = await fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...(legacy
        ? {}
        : { "mcp-protocol-version": "2026-07-28", "mcp-method": method }),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      ...(legacy && method !== "initialize" && !methodParams
        ? {}
        : { params: { ...params, ...methodParams } }),
    }),
  });
  const text = await response.text();
  const json = text.startsWith("{")
    ? text
    : (/^data: (.*)$/m.exec(text)?.[1] ?? "{}");
  return { status: response.status, answer: JSON.parse(json) as WireAnswer };
}

const CAPABILITIES_METHOD: Record<ProtocolEra, string> = {
  legacy: "initialize",
  modern: "server/discover",
};

async function refusal(request: Promise<unknown>): Promise<ProtocolError> {
  const error: unknown = await request.then(
    () => undefined,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ProtocolError)) {
    throw new Error("The request was not refused with a protocol error.");
  }
  return error;
}

async function openStream(url: URL, era: ProtocolEra, token = "good") {
  const method = "subscriptions/listen";
  const modern = era === "modern";
  const abort = new AbortController();
  cleanups.push(() => {
    abort.abort();
    return Promise.resolve();
  });
  return fetch(url, {
    method: modern ? "POST" : "GET",
    signal: abort.signal,
    headers: {
      authorization: "Bearer " + token,
      accept: "application/json, text/event-stream",
      ...(modern
        ? {
            "content-type": "application/json",
            "mcp-protocol-version": "2026-07-28",
            "mcp-method": method,
          }
        : { "mcp-protocol-version": "2025-06-18" }),
    },
    ...(modern
      ? {
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 17,
            method,
            params: {
              ["_meta"]: MODERN_META,
              notifications: {
                resourceSubscriptions: ["ring://bridge/events"],
              },
            },
          }),
        }
      : {}),
  });
}

it("shares 64 stream slots across protocol eras and reuses a disconnected slot", async () => {
  const harness = await start({
    checkToken: async (token) => {
      const checked = await tokenCheck(token);
      return checked.kind === "valid"
        ? { ...checked, clientId: token }
        : checked;
    },
  });
  const streams: Response[] = [];
  for (let client = 0; client < 4; client++) {
    const era = client % 2 === 0 ? "legacy" : "modern";
    for (let slot = 0; slot < 16; slot++) {
      const stream = await openStream(
        harness.url,
        era,
        `reader-${String(client)}`,
      );
      expect(stream.status).toBe(200);
      streams.push(stream);
    }
  }
  expect((await openStream(harness.url, "legacy", "fifth-reader")).status).toBe(
    429,
  );
  const disconnected = streams[0]?.body;
  if (!disconnected) throw new Error("Expected a live stream");
  await disconnected.cancel();
  await expect
    .poll(async () => {
      const next = await openStream(harness.url, "modern", "fifth-reader");
      await next.body?.cancel();
      return next.status;
    })
    .toBe(200);
}, 30_000);

describe.each(ERAS)("the %s listen stream", (era) => {
  it("delivers eligible events and keeps the cursor readable after disconnect", async () => {
    const core = await startCoreReads(new FakeClock(START));
    cleanups.push(() => core.close());
    const harness = await start({ inquiry: core.inquiry });
    const response = await openStream(harness.url, era);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const reader = response.body
      ?.pipeThrough(new TextDecoderStream())
      .getReader();
    if (!reader) throw new Error("Missing stream");
    const first = await reader.read();
    expect(first.value).toContain(
      era === "legacy"
        ? ": connected"
        : "notifications/subscriptions/acknowledged",
    );
    const event = {
      event_id: "stored-only",
      location_id: STANDARD_LOCATION_ID,
      kind: "motion",
      summary: "Motion",
      priority: "MEDIUM" as const,
      occurred_at: START,
      received_at: START,
      late: false,
    };
    harness.delivery.eventStored({
      event: await core.record(event),
      epoch: 1,
      action: "store_only",
    });
    const high = await core.record({
      ...event,
      event_id: "alarm-message",
      kind: "alarm.triggered",
      priority: "HIGH",
    });
    harness.delivery.eventStored({ event: high, epoch: 1 });
    const frame = (await reader.read()).value ?? "";
    expect(frame).toContain(
      era === "legacy"
        ? "notifications/message"
        : "notifications/resources/updated",
    );
    expect(frame).toContain('"event_id":"alarm-message"');
    expect(frame).toContain('"location_id":"' + STANDARD_LOCATION_ID + '"');
    const medium = await core.record({ ...event, event_id: "medium" });
    harness.delivery.eventStored({ event: medium, epoch: 1 });
    expect((await reader.read()).value).toContain('"event_id":"medium"');
    const page = z.object({
      data: z.object({
        next_cursor: z.string(),
        events: z.array(z.object({ event_id: z.string() })),
      }),
    });
    const { client } = await harness.connect(era);
    const initial = await client.callTool({
      name: "get_events",
      arguments: { location_id: STANDARD_LOCATION_ID },
    });
    const saved = page.parse(initial.structuredContent).data;
    expect(saved.events.map((item) => item.event_id)).toEqual([
      "stored-only",
      "alarm-message",
      "medium",
    ]);
    await reader.cancel();
    const after = await core.record({ ...event, event_id: "while-closed" });
    harness.delivery.eventStored({ event: after, epoch: 1 });
    const read = await client.callTool({
      name: "get_events",
      arguments: {
        location_id: STANDARD_LOCATION_ID,
        cursor: saved.next_cursor,
      },
    });
    expect(page.parse(read.structuredContent).data.events).toEqual([
      { event_id: "while-closed" },
    ]);
  });

  it("delivers a LOW opt-in only to the authenticated client on that stream", async () => {
    const core = await startCoreReads(new FakeClock(START));
    cleanups.push(() => core.close());
    const harness = await start({
      inquiry: core.inquiry,
      checkToken: async (token) => {
        const checked = await tokenCheck(token);
        return checked.kind === "valid"
          ? { ...checked, clientId: token }
          : checked;
      },
      clientWants: core.clientWants,
    });
    const subscribed = await connectOverHttp(harness.url, {
      accessToken: "client-one",
      era,
    });
    cleanups.push(() => subscribed.close());
    const rule = await subscribed.client.callTool({
      name: "set_push_filter",
      arguments: {
        location_id: STANDARD_LOCATION_ID,
        priority: "LOW",
        enabled: true,
      },
    });
    expect(rule.isError).not.toBe(true);
    const readers = await Promise.all(
      ["client-one", "client-two"].map(async (token) => {
        const stream = await openStream(harness.url, era, token);
        const reader = stream.body
          ?.pipeThrough(new TextDecoderStream())
          .getReader();
        if (!reader) throw new Error("Missing stream");
        await reader.read();
        return reader;
      }),
    );
    const [one, two] = readers;
    if (!one || !two) throw new Error("Expected two streams.");
    const push = async (
      id: string,
      priority: "HIGH" | "LOW",
      storedOnly = false,
    ) => {
      const event = await core.record({
        event_id: id,
        location_id: STANDARD_LOCATION_ID,
        kind: "motion",
        summary: id,
        priority,
        occurred_at: START,
        received_at: START,
        late: false,
      });
      harness.delivery.eventStored({
        event,
        epoch: 1,
        ...(storedOnly && { action: "store_only" as const }),
      });
    };
    await push("retained", "LOW", true);
    await push("subscribed-low", "LOW");
    expect((await one.read()).value).toContain('"event_id":"subscribed-low"');
    await push("everyone", "HIGH");
    expect((await two.read()).value).toContain('"event_id":"everyone"');
    await Promise.all(readers.map((reader) => reader.cancel()));
  });
  it("ends an open stream when its bearer grant is revoked", async () => {
    let revoked = false;
    const harness = await start({
      checkToken: (token) =>
        revoked ? Promise.resolve({ kind: "invalid" }) : tokenCheck(token),
    });
    const response = await openStream(harness.url, era);
    const reader = response.body?.getReader();
    if (!reader) throw new Error("Missing stream");
    await reader.read();
    revoked = true;
    harness.delivery.eventStored({
      epoch: 1,
      event: {
        event_id: "private",
        location_id: STANDARD_LOCATION_ID,
        kind: "alarm.triggered",
        summary: "Alarm",
        priority: "HIGH",
        occurred_at: START,
        received_at: START,
        stored_at: START,
        seq: 1,
        late: false,
      },
    });
    expect((await reader.read()).done).toBe(true);
    expect((await openStream(harness.url, era, "no-read")).status).toBe(401);
  });
});

describe("MCP Events on the endpoint", () => {
  it.each(ERAS)(
    "declares the events capability and lists ring.event, its Ring text marked untrusted (%s era)",
    async (era) => {
      const harness = await start();
      const { client } = await harness.connect(era);

      const declared = await onTheWire(
        harness.url,
        era,
        CAPABILITIES_METHOD[era],
      );
      expect(declared.answer.result?.capabilities).toMatchObject({
        events: {},
      });
      const listed = await client.request({ method: "events/list" }, ANY);
      expect(listed).toMatchObject({
        events: [
          {
            name: "ring.event",
            delivery: ["webhook"],
            payloadSchema: {
              properties: { summary: { "x-untrusted": true } },
            },
          },
        ],
      });
    },
  );

  it.each(ERAS)(
    "serves no events method and declares nothing without Delivery (%s era)",
    async (era) => {
      const harness = await start({ withEvents: false });

      const declared = await onTheWire(
        harness.url,
        era,
        CAPABILITIES_METHOD[era],
      );
      expect(declared.answer.result?.capabilities).not.toHaveProperty("events");
      const listed = await onTheWire(harness.url, era, "events/list");
      expect(listed.answer.error?.code).toBe(METHOD_NOT_FOUND);
    },
  );

  it.each(ERAS)(
    "verifies the callback and answers the subscription (%s era)",
    async (era) => {
      const harness = await start();
      const { client } = await harness.connect(era);

      const answer = await client.request(subscription(), ANY);

      expect(answer).toMatchObject({
        id: expect.any(String) as string,
        refreshBefore: expect.any(String) as string,
        cursor: null,
        truncated: false,
      });
      expect(harness.sent).toHaveLength(1);
      expect(JSON.parse(harness.sent[0]?.body ?? "{}")).toMatchObject({
        type: "verification",
      });
    },
  );

  it("answers -32015 with its reason for a callback that fails verification", async () => {
    const harness = await start();
    harness.answer = () => Promise.resolve({ status: 200, body: "{}" });
    const { client } = await harness.connect("legacy");

    const error = await refusal(client.request(subscription(), ANY));

    expect(error.code).toBe(CALLBACK_ENDPOINT_ERROR);
    expect(error.data).toEqual({ reason: "challenge_failed" });
  });

  it("refuses a callback outside the allowed hosts as invalid, sending nothing", async () => {
    const harness = await start();
    const { client } = await harness.connect("legacy");

    const error = await refusal(
      client.request(subscription("https://hooks.example.test/hook"), ANY),
    );

    expect(error.code).toBe(INVALID_PARAMS);
    expect(error.data).toEqual({ reason: "callback_not_allowed" });
    expect(harness.sent).toHaveLength(0);
  });

  it("refuses a subscription while the delivery key is not set, saying so", async () => {
    const harness = await start({ withKey: false });
    const { client } = await harness.connect("legacy");

    const error = await refusal(client.request(subscription(), ANY));

    expect(error.code).toBe(INTERNAL_ERROR);
    expect(error.data).toEqual({ reason: "not_set_up" });
  });

  it("refuses a client without the read scope before any method runs", async () => {
    const harness = await start();

    const { status } = await onTheWire(
      harness.url,
      "legacy",
      "events/list",
      "no-read",
    );

    expect(status).toBe(HTTP_FORBIDDEN);
    expect(harness.sent).toHaveLength(0);
  });

  it.each(ERAS)(
    "denies a valid subscribe without household read scope before attempting a callback (%s)",
    async (era) => {
      const harness = await start();
      const sub = subscription();
      const result = await onTheWire(
        harness.url,
        era,
        sub.method,
        "no-read",
        sub.params,
      );
      expect(result.status).toBe(HTTP_FORBIDDEN);
      expect(harness.sent).toEqual([]);
    },
  );

  it("delivers signed events until the MCP client unsubscribes", async () => {
    const harness = await start();
    const { client } = await harness.connect("legacy");
    const answer = await client.request(subscription(), ANY);
    await client.request(subscription("https://" + HOST + "/control"), ANY);
    const publish = (id: string, seq: number) => {
      harness.delivery.eventStored({
        event: {
          event_id: id,
          location_id: STANDARD_LOCATION_ID,
          kind: "alarm.triggered",
          priority: "HIGH",
          summary: "Test alarm",
          occurred_at: START,
          stored_at: START,
          received_at: START,
          late: false,
          seq,
        },
        epoch: 1,
      });
    };
    const calls = (id: string) =>
      harness.sent.filter((r) => r.headers["webhook-id"] === id);
    publish("before-unsubscribe", 1);
    await expect.poll(() => calls("before-unsubscribe").length).toBe(2);
    await client.request(
      { method: "events/unsubscribe", params: { id: answer.id } },
      ANY,
    );
    publish("after-unsubscribe", 2);
    await expect
      .poll(() =>
        calls("after-unsubscribe").map((r) => new URL(r.url).pathname),
      )
      .toEqual(["/control"]);
    for (const r of [
      ...calls("before-unsubscribe"),
      ...calls("after-unsubscribe"),
    ]) {
      const signed = [
        r.headers["webhook-id"],
        r.headers["webhook-timestamp"],
        r.body,
      ].join(".");
      expect(r.headers["webhook-signature"]).toBe(
        "v1," +
          createHmac("sha256", Buffer.from(SECRET.slice(6), "base64"))
            .update(signed)
            .digest("base64"),
      );
    }
  });

  it("ends a subscription, and ends it again without complaint", async () => {
    const harness = await start();
    const { client } = await harness.connect("legacy");
    const answer = await client.request(subscription(), ANY);
    const end = { method: "events/unsubscribe", params: { id: answer.id } };

    await expect(client.request(end, ANY)).resolves.toBeDefined();
    await expect(client.request(end, ANY)).resolves.toBeDefined();
  });
});
