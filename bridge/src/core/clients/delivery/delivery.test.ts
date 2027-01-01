// Delivery (T048) against a stub receiver, on the fake clock: subscribing with verification, what
// is pushed (HIGH and MEDIUM, never LOW or late), the Standard Webhooks signature, retries with
// the same event id and a fresh signature, 410 and 413, one subscription never holding another,
// expiry, and a log of identifiers and the delay only.
import { createHmac, randomUUID } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DELIVERY_KEY_NAME,
  DeliveryKeySource,
  SubscriptionsStore,
} from "../../access/subscriptions/index.ts";
import type { CoreSecrets, SecretLookup } from "../../access/secrets/index.ts";
import type { StoredEvent } from "../../access/event-log/index.ts";
import { FakeClock } from "../../../utilities/clock/index.ts";
import { Logger } from "../../../utilities/logging/index.ts";
import {
  CORE_MIGRATIONS,
  openSqliteQueryLayer,
  runMigrations,
} from "../../../utilities/query-layer/index.ts";
import {
  generateSealingKey,
  Secret,
} from "../../../utilities/security/index.ts";
import {
  CallbackError,
  Delivery,
  DeliveryError,
  RETRY_DELAYS_MS,
  SUBSCRIPTION_TTL_MS,
} from "./index.ts";
import type {
  CallbackRequest,
  CallbackResponse,
  DeliveryOptions,
  SubscribeRequest,
} from "./index.ts";

const START = Date.UTC(2026, 10, 18, 9, 0, 0);
const HOST = "connectors.api.openai.com";
const KEY = Buffer.alloc(32, 7);
const SECRET = `whsec_${KEY.toString("base64")}`;
const DOOR_NAME = "דלת כניסה";
const never = new AbortController().signal;

type Answer = (
  request: CallbackRequest,
  signal: AbortSignal,
) => Promise<CallbackResponse>;

function echo(request: CallbackRequest): Promise<CallbackResponse> {
  const body = JSON.parse(request.body) as {
    type?: string;
    challenge?: string;
  };
  return Promise.resolve(
    body.type === "verification"
      ? { status: 200, body: JSON.stringify({ challenge: body.challenge }) }
      : { status: 200, body: "" },
  );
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

interface Harness {
  readonly clock: FakeClock;
  readonly delivery: Delivery;
  readonly subscriptions: SubscriptionsStore;
  readonly sent: CallbackRequest[];
  readonly lines: string[];
  /** How each callback, by its path, answers; `echo` unless a test says otherwise. */
  readonly answers: Map<string, Answer>;
  /** The locations State holds as owned; `loc-1` unless a test changes it. */
  readonly owned: Set<string>;
  /** The clients no longer allowed, as a revoked or unlisted agent's are. */
  readonly disallowed: Set<string>;
  subscribe(path: string, changes?: Partial<SubscribeRequest>): Promise<string>;
  eventsTo(path: string): CallbackRequest[];
}

const stops: (() => Promise<void>)[] = [];

afterEach(async () => {
  for (const stop of stops.splice(0).reverse()) {
    await stop();
  }
});

async function harness(
  options: Partial<
    Pick<
      DeliveryOptions,
      | "pushedFrom"
      | "deviceLabel"
      | "clientAllowed"
      | "clientWants"
      | "pushFinished"
      | "leaseTerm"
    >
  > = {},
): Promise<Harness> {
  const clock = new FakeClock(START);
  const layer = openSqliteQueryLayer(":memory:", { clock });
  await runMigrations(layer, CORE_MIGRATIONS, { clock }, never);
  const lines: string[] = [];
  const sent: CallbackRequest[] = [];
  const answers = new Map<string, Answer>();
  const owned = new Set(["loc-1"]);
  const disallowed = new Set<string>();
  const subscriptions = new SubscriptionsStore({
    store: layer,
    key: new DeliveryKeySource({ secrets: new MemorySecrets() }),
    clock,
  });
  const onlyTerm = {};
  const delivery = new Delivery({
    subscriptions,
    leaseTerm: () => onlyTerm,
    transport: (request, signal) => {
      sent.push(request);
      return (answers.get(request.url.pathname) ?? echo)(request, signal);
    },
    allowedHosts: [HOST],
    deviceLabel: (deviceId) =>
      Promise.resolve(
        deviceId === "d-door" ? { name: DOOR_NAME, room: "Hall" } : undefined,
      ),
    // As the core decides (core-service.ts): any kind from an owned location, and from the shared
    // one only its alarm (T063).
    pushedFrom: ({ locationId, kind }) =>
      Promise.resolve(
        owned.has(locationId) ||
          (locationId === "loc-shared" && kind === "alarm.triggered")
          ? "allowed"
          : "refused",
      ),
    clientAllowed: (clientId) => Promise.resolve(!disallowed.has(clientId)),
    ...options,
    clock,
    logger: new Logger({
      sink: (line) => lines.push(line),
      now: () => clock.now(),
      minLevel: "debug",
    }),
  });
  stops.push(async () => {
    await delivery.stop();
    await layer.close();
  });
  return {
    clock,
    delivery,
    subscriptions,
    sent,
    lines,
    answers,
    owned,
    disallowed,
    subscribe: async (path, changes = {}) =>
      (
        await delivery.subscribe(
          {
            clientId: `client-${path}`,
            name: "ring.event",
            mode: "webhook",
            url: `https://${HOST}${path}`,
            secret: new Secret(SECRET),
            ...changes,
          },
          never,
        )
      ).id,
    eventsTo: (path) =>
      sent.filter(
        (request) =>
          request.url.pathname === path &&
          !request.body.includes('"verification"'),
      ),
  };
}

function stored(changes: Partial<StoredEvent> = {}): StoredEvent {
  return {
    event_id: "7400000000000000001",
    location_id: "loc-1",
    seq: 1,
    kind: "doorbell.ding",
    priority: "HIGH",
    occurred_at: START - 1_500,
    received_at: START - 1_000,
    stored_at: START - 500,
    device_id: "d-door",
    summary: `The doorbell ${DOOR_NAME} was pressed.`,
    late: false,
    ...changes,
  };
}

function signatureOf(request: CallbackRequest): string {
  const signed = `${request.headers["webhook-id"] ?? ""}.${
    request.headers["webhook-timestamp"] ?? ""
  }.${request.body}`;
  return `v1,${createHmac("sha256", KEY).update(signed).digest("base64")}`;
}

async function settle(): Promise<void> {
  for (let round = 0; round < 20; round += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
}

describe("Delivery: subscribing", () => {
  it("verifies the callback with a signed challenge, then stores the subscription for a day", async () => {
    const test = await harness();

    const answer = await test.delivery.subscribe(
      {
        clientId: "client-1",
        name: "ring.event",
        mode: "webhook",
        url: `https://${HOST}/hook`,
        secret: new Secret(SECRET),
      },
      never,
    );

    expect(answer.refreshBefore).toBe(
      new Date(START + SUBSCRIPTION_TTL_MS).toISOString(),
    );
    const [verification] = test.sent;
    expect(verification?.headers["webhook-signature"]).toBe(
      verification === undefined ? "" : signatureOf(verification),
    );
    expect(verification?.headers["x-mcp-subscription-id"]).toBeDefined();
  });

  it("continues delivering when one live listener fails", async () => {
    const test = await harness();
    const received: string[] = [];
    await test.subscribe("/hook");
    test.delivery.listen(() => {
      throw new Error("Reader closed");
    });
    test.delivery.listen((event) => received.push(event.event_id));
    const event = stored();
    test.delivery.eventStored({ event, epoch: 1 });
    await expect.poll(() => test.eventsTo("/hook").length).toBe(1);
    expect(received).toEqual([event.event_id]);
  });

  it("carries one subscription id in the verification, the answer and every delivery", async () => {
    const test = await harness();

    const id = await test.subscribe("/hook");
    test.delivery.eventStored({ event: stored(), epoch: 1 });
    await expect.poll(() => test.eventsTo("/hook").length).toBe(1);

    const ids = test.sent.map(
      (request) => request.headers["x-mcp-subscription-id"],
    );
    expect(ids).toEqual([id, id]);
  });

  it.each([
    [{ ttlMs: 600_000 }, 600_000],
    [{ ttlMs: 1_000 }, 60_000],
    [{ ttlMs: null }, SUBSCRIPTION_TTL_MS],
    [{ ttlMs: 10 * SUBSCRIPTION_TTL_MS }, SUBSCRIPTION_TTL_MS],
  ])("grants %o as %i ms", async (changes, granted) => {
    const test = await harness();
    const delivery = test.delivery;

    const answer = await delivery.subscribe(
      {
        clientId: "client-1",
        name: "ring.event",
        mode: "webhook",
        url: `https://${HOST}/hook`,
        secret: new Secret(SECRET),
        ...changes,
      },
      never,
    );

    expect(answer.refreshBefore).toBe(new Date(START + granted).toISOString());
  });

  it.each([
    ["another event type", { name: "doorbell" }, "unknown_event"],
    ["another delivery mode", { mode: "poll" }, "unsupported_mode"],
    [
      "a callback on another host",
      { url: "https://hooks.example.test/h" },
      "callback_not_allowed",
    ],
    [
      "a callback without TLS",
      { url: `http://${HOST}/h` },
      "callback_not_allowed",
    ],
    [
      "a callback on another port",
      { url: `https://${HOST}:8443/h` },
      "callback_not_allowed",
    ],
    ["a secret in another form", { secret: new Secret("plain") }, "bad_secret"],
  ])("refuses %s, sending nothing", async (_title, changes, reason) => {
    const test = await harness();

    const error: unknown = await test
      .subscribe("/hook", changes as Partial<SubscribeRequest>)
      .catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(DeliveryError);
    expect(error).toMatchObject({ kind: "invalid", reason });
    expect(test.sent).toHaveLength(0);
  });

  it.each([
    [
      "answers with another challenge",
      (): Promise<CallbackResponse> =>
        Promise.resolve({ status: 200, body: '{"challenge":"x"}' }),
      "challenge_failed",
    ],
    [
      "times out",
      (): Promise<CallbackResponse> =>
        Promise.reject(new CallbackError("timeout")),
      "timeout",
    ],
    [
      "cannot be reached",
      (): Promise<CallbackResponse> =>
        Promise.reject(new CallbackError("unreachable")),
      "unreachable",
    ],
  ])(
    "refuses a callback that %s, storing nothing",
    async (_title, answer, reason) => {
      const test = await harness();
      test.answers.set("/hook", answer);

      const error: unknown = await test
        .subscribe("/hook")
        .catch((thrown: unknown) => thrown);

      expect(error).toMatchObject({ kind: "callback_failed", reason });
      test.delivery.eventStored({ event: stored(), epoch: 1 });
      await settle();
      expect(test.eventsTo("/hook")).toHaveLength(0);
    },
  );
});

describe("Delivery: a kept push (K12)", () => {
  const summary = {
    event: stored({
      event_id: "summary",
      kind: "bridge.events_recovered",
      data: {
        recovered: {
          count: 1,
          oldest_at: "2026-11-17T09:00:00Z",
          newest_at: "2026-11-17T09:00:00Z",
          seq_from: 1,
          seq_to: 1,
        },
      },
    }),
    epoch: 1,
    pushKept: true,
  } as const;

  async function keeping(options: Parameters<typeof harness>[0] = {}) {
    const finished: string[] = [];
    const test = await harness({
      ...options,
      pushFinished: (id) => {
        finished.push(id);
        return Promise.resolve();
      },
    });
    await test.subscribe("/hook");
    return { test, finished };
  }

  it("is not sent again when an offer read before it finished arrives afterwards", async () => {
    const { test, finished } = await keeping();
    const heard: unknown[] = [];
    test.delivery.listen((event) => heard.push(event));
    test.delivery.eventStored({ ...summary, action: "push" });
    await expect.poll(() => finished).toEqual(["summary"]);
    test.delivery.eventStored({ ...summary, action: "push" });
    await settle();
    await test.clock.advance(1_000);
    await settle();
    expect(test.eventsTo("/hook")).toHaveLength(1);
    expect(heard).toHaveLength(1);
  });

  it("ends when the subscription accepts it, and is not sent twice meanwhile", async () => {
    const { test, finished } = await keeping();
    let answer: (response: { status: number; body: string }) => void = () =>
      undefined;
    test.answers.set(
      "/hook",
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    test.delivery.eventStored(summary);
    await expect.poll(() => test.eventsTo("/hook").length).toBe(1);
    test.delivery.eventStored(summary);
    await settle();
    expect(test.eventsTo("/hook")).toHaveLength(1);
    expect(finished).toEqual([]);
    answer({ status: 200, body: "" });
    await expect.poll(() => finished).toEqual(["summary"]);
  });

  it("ends when the subscription finally refuses it", async () => {
    const { test, finished } = await keeping();
    test.answers.set("/hook", () => Promise.resolve({ status: 400, body: "" }));
    test.delivery.eventStored(summary);
    await expect.poll(() => finished).toEqual(["summary"]);
  });

  it("stays kept when the core stops before the callback answers", async () => {
    const { test, finished } = await keeping();
    test.answers.set(
      "/hook",
      (_request, signal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => {
            reject(new Error("The test's callback was cut off."));
          });
        }),
    );
    test.delivery.eventStored(summary);
    await expect.poll(() => test.eventsTo("/hook").length).toBe(1);
    await test.delivery.stop();
    expect(finished).toEqual([]);
  });

  it.each([
    ["another core has the lease", () => undefined],
    ["this core has it again", () => ({})],
  ])(
    "is not tried again when its lease term has ended and %s (006, RW)",
    async (_name, nextTerm) => {
      let term: object | undefined = {};
      const { test, finished } = await keeping({ leaseTerm: () => term });
      test.answers.set("/hook", () =>
        Promise.resolve({ status: 503, body: "" }),
      );
      test.delivery.eventStored(summary);
      await expect.poll(() => test.eventsTo("/hook").length).toBe(1);
      term = nextTerm();
      test.answers.set("/hook", echo);
      for (const delay of RETRY_DELAYS_MS) {
        await test.clock.advance(delay);
        await settle();
      }
      expect(test.eventsTo("/hook")).toHaveLength(1);
      expect(finished).toEqual([]);

      term = {};
      test.delivery.eventStored(summary);
      await expect.poll(() => finished).toEqual(["summary"]);
      expect(test.eventsTo("/hook")).toHaveLength(2);
    },
  );

  it("is finished when the callback accepts it just after the term ended (006, RW)", async () => {
    let term: object | undefined = {};
    const { test, finished } = await keeping({ leaseTerm: () => term });
    const answer = Promise.withResolvers<CallbackResponse>();
    test.answers.set("/hook", () => answer.promise);
    test.delivery.eventStored(summary);
    await expect.poll(() => test.eventsTo("/hook").length).toBe(1);
    term = undefined;
    answer.resolve({ status: 200, body: "" });
    await expect.poll(() => finished).toEqual(["summary"]);
  });

  it("reaches no stream and no webhook when the term ends during the last check (006, RW)", async () => {
    let term: object | undefined = {};
    let checks = 0;
    const { test, finished } = await keeping({
      leaseTerm: () => term,
      pushedFrom: () => {
        checks += 1;
        if (checks === 2) term = undefined;
        return Promise.resolve("allowed");
      },
    });
    const heard = vi.fn();
    test.delivery.listen(heard);
    test.delivery.eventStored({ ...summary, action: "push" });
    await settle();
    expect(checks).toBeGreaterThan(1);
    expect(heard).not.toHaveBeenCalled();
    expect(test.eventsTo("/hook")).toHaveLength(0);
    expect(finished).toEqual([]);
  });

  it("leaves a live press alone: no other core offers it, so its tries go on without the lease (006, RW)", async () => {
    let term: object | undefined = {};
    const test = await harness({ leaseTerm: () => term });
    await test.subscribe("/hook");
    test.answers.set("/hook", () => Promise.resolve({ status: 503, body: "" }));
    test.delivery.eventStored({ event: stored(), epoch: 1 });
    await expect.poll(() => test.eventsTo("/hook").length).toBe(1);
    term = undefined;
    test.answers.set("/hook", echo);
    await test.clock.advance(RETRY_DELAYS_MS[0] ?? 0);
    await expect.poll(() => test.eventsTo("/hook").length).toBe(2);
  });

  it("stays kept for the subscription that could not be looked up, and then arrives once everywhere", async () => {
    let down = false;
    const { test, finished } = await keeping({
      clientAllowed: (clientId) =>
        down && clientId === "client-/hook"
          ? Promise.reject(new Error("down"))
          : Promise.resolve(true),
    });
    await test.subscribe("/other");
    const heard: unknown[] = [];
    test.delivery.listen((event) => heard.push(event));
    down = true;
    test.delivery.eventStored({ ...summary, action: "push" });
    for (let second = 0; second < 16; second += 1) {
      await settle();
      await test.clock.advance(1_000);
    }
    await settle();
    expect(finished).toEqual([]);
    expect(test.eventsTo("/hook")).toHaveLength(0);
    down = false;
    test.delivery.eventStored({ ...summary, action: "push" });
    await expect.poll(() => finished).toEqual(["summary"]);
    expect(test.eventsTo("/hook")).toHaveLength(1);
    expect(test.eventsTo("/other")).toHaveLength(1);
    expect(heard).toHaveLength(1);
  });

  it("stays kept while the database cannot be read, and then arrives", async () => {
    let down = true;
    const { test, finished } = await keeping({
      pushedFrom: () =>
        down ? Promise.reject(new Error("down")) : Promise.resolve("allowed"),
    });
    test.delivery.eventStored(summary);
    for (let second = 0; second < 16; second += 1) {
      await settle();
      await test.clock.advance(1_000);
    }
    await settle();
    expect(finished).toEqual([]);
    down = false;
    test.delivery.eventStored(summary);
    await expect.poll(() => finished).toEqual(["summary"]);
    expect(test.eventsTo("/hook")).toHaveLength(1);
  });

  it("waits for a household that is missing from one inventory, and then arrives once (F01)", async () => {
    let known = true;
    const { test, finished } = await keeping({
      pushedFrom: () => Promise.resolve(known ? "allowed" : "unknown"),
    });
    test.answers.set("/hook", () => Promise.resolve({ status: 503, body: "" }));
    test.delivery.eventStored(summary);
    await settle();
    expect(test.eventsTo("/hook")).toHaveLength(1);
    known = false;
    for (let second = 0; second < 16; second += 1) {
      await test.clock.advance(1_000);
      await settle();
    }
    expect(finished).toEqual([]);
    test.answers.delete("/hook");
    known = true;
    test.delivery.eventStored(summary);
    await expect.poll(() => finished).toEqual(["summary"]);
    expect(test.eventsTo("/hook")).toHaveLength(2);
  });

  it("waits for the household before the first try too, and says that the push is saved", async () => {
    const origins: unknown[] = [];
    let known = false;
    const { test, finished } = await keeping({
      pushedFrom: (origin) => {
        origins.push(origin);
        return Promise.resolve(known ? "allowed" : "unknown");
      },
    });
    test.delivery.eventStored(summary);
    await settle();
    expect(finished).toEqual([]);
    expect(test.lines.join("\n")).toContain('"outcome":"location_unknown"');
    known = true;
    test.delivery.eventStored(summary);
    await expect.poll(() => finished).toEqual(["summary"]);
    expect(test.eventsTo("/hook")).toHaveLength(1);
    expect(origins[0]).toEqual({
      locationId: "loc-1",
      kind: "bridge.events_recovered",
      sharedAtIngest: false,
      isSaved: true,
    });
  });

  it("survives a restart while the household is missing, and then arrives once", async () => {
    const before = await keeping({
      pushedFrom: () => Promise.resolve("unknown"),
    });
    before.test.delivery.eventStored(summary);
    await settle();
    await before.test.delivery.stop();
    expect(before.finished).toEqual([]);
    expect(before.test.eventsTo("/hook")).toHaveLength(0);

    const after = await keeping();
    after.test.delivery.eventStored(summary);
    await expect.poll(() => after.finished).toEqual(["summary"]);
    expect(after.test.eventsTo("/hook")).toHaveLength(1);
  });

  it("ends without a send when the household comes back as one that may not receive pushes", async () => {
    let answer: "unknown" | "refused" = "unknown";
    const { test, finished } = await keeping({
      pushedFrom: () => Promise.resolve(answer),
    });
    test.delivery.eventStored(summary);
    await settle();
    expect(finished).toEqual([]);
    answer = "refused";
    test.delivery.eventStored(summary);
    await expect.poll(() => finished).toEqual(["summary"]);
    expect(test.eventsTo("/hook")).toHaveLength(0);
  });

  it("stays kept for a stream whose household goes missing just before the write", async () => {
    let known = true;
    const finished: string[] = [];
    const test = await harness({
      pushedFrom: () => Promise.resolve(known ? "allowed" : "unknown"),
      clientWants: () => {
        known = false;
        return Promise.resolve(true);
      },
      pushFinished: (id) => {
        finished.push(id);
        return Promise.resolve();
      },
    });
    const heard = vi.fn();
    test.delivery.listen(heard, "client");
    test.delivery.eventStored({ ...summary, action: "push" });
    await settle();
    expect(heard).not.toHaveBeenCalled();
    expect(finished).toEqual([]);
  });
});

describe("Delivery: pushing events", () => {
  it("says when a time is estimated, and measures no delay with it (P01)", async () => {
    const test = await harness();
    await test.subscribe("/hook");
    const recording = {
      started_at: "2026-11-17T08:59:58Z",
      ended_at: "2026-11-17T09:00:20Z",
    };
    test.delivery.eventStored({
      event: stored({
        data: { recording, recovery: { batch_id: "internal" } },
      }),
      epoch: 1,
    });
    await expect.poll(() => test.eventsTo("/hook").length).toBe(1);
    const body = test.eventsTo("/hook")[0]?.body ?? "{}";
    expect(JSON.parse(body)).toMatchObject({
      data: { time_estimated: true, recording },
    });
    expect(body).not.toContain("internal");
    await settle();
    const accepted = test.lines.filter((line) =>
      line.includes('"outcome":"accepted"'),
    );
    expect(accepted.join("")).not.toContain("delay_ms");
  });
  it("rejects an oversized outbound event without exposing its payload or delaying the next callback", async () => {
    const test = await harness();
    await test.subscribe("/hook");
    const summary = "private-size-fixture".repeat(16000);
    test.delivery.eventStored({
      event: stored({ event_id: "too-large", summary }),
      epoch: 1,
    });
    await expect
      .poll(() =>
        test.lines.some(
          (line) =>
            line.includes("delivery_event_not_sendable") &&
            line.includes("too-large"),
        ),
      )
      .toBe(true);
    test.delivery.eventStored({
      event: stored({ event_id: "normal" }),
      epoch: 1,
    });
    await expect
      .poll(() =>
        test.eventsTo("/hook").map((request) => request.headers["webhook-id"]),
      )
      .toEqual(["normal"]);
    expect(test.lines.join(" ")).not.toContain("private-size-fixture");
  });
  it("pushes a HIGH event to the callback, signed, with the contract's event and the device's name", async () => {
    const test = await harness();
    await test.subscribe("/hook");

    test.delivery.eventStored({ event: stored(), epoch: 1 });

    await expect.poll(() => test.eventsTo("/hook").length).toBe(1);
    const [webhook] = test.eventsTo("/hook");
    expect(webhook?.headers["webhook-id"]).toBe("7400000000000000001");
    expect(webhook?.headers["webhook-signature"]).toBe(
      webhook === undefined ? "" : signatureOf(webhook),
    );
    expect(JSON.parse(webhook?.body ?? "{}")).toMatchObject({
      eventId: "7400000000000000001",
      name: "ring.event",
      cursor: null,
      data: {
        event_id: "7400000000000000001",
        location_id: "loc-1",
        seq: 1,
        priority: "HIGH",
        kind: "doorbell.ding",
        device: { id: "d-door", name: DOOR_NAME, room: "Hall" },
      },
    });
    await expect
      .poll(() =>
        test.lines.find(
          (line) =>
            line.includes('"outcome":"accepted"') &&
            line.includes("delivery_webhook"),
        ),
      )
      .toContain('"delay_ms":1500');
    const logged = test.lines.join("\n");
    expect(logged).not.toContain(DOOR_NAME);
    expect(logged).not.toContain("/hook");
    expect(logged).not.toContain("client-/hook");
  });

  it.each([
    ["a LOW event", { priority: "LOW" as const }],
    ["a late event", { late: true }],
  ])("does not push %s", async (_title, changes) => {
    const test = await harness();
    await test.subscribe("/hook");

    test.delivery.eventStored({ event: stored(changes), epoch: 1 });
    await settle();

    expect(test.eventsTo("/hook")).toHaveLength(0);
  });

  it("pushes one household summary even when every recovered event has LOW priority", async () => {
    const test = await harness();
    await test.subscribe("/hook");
    const recovered = {
      count: 2,
      oldest_at: new Date(START - 3000).toISOString(),
      newest_at: new Date(START).toISOString(),
      seq_from: 3,
      seq_to: 4,
    };
    test.delivery.eventStored({
      event: stored({
        kind: "bridge.events_recovered",
        priority: "LOW",
        data: { recovered },
      }),
      epoch: 1,
      action: "push",
    });
    await expect.poll(() => test.eventsTo("/hook").length).toBe(1);
    expect(JSON.parse(test.eventsTo("/hook")[0]?.body ?? "{}")).toMatchObject({
      data: { location_id: "loc-1", priority: "LOW", recovered },
    });
  });

  it("pushes a MEDIUM event", async () => {
    const test = await harness();
    await test.subscribe("/hook");

    test.delivery.eventStored({
      event: stored({ priority: "MEDIUM", kind: "motion" }),
      epoch: 1,
    });

    await expect.poll(() => test.eventsTo("/hook").length).toBe(1);
  });

  it("tries a receiver that times out again, with the same event id and a fresh signature, until it accepts", async () => {
    const test = await harness();
    await test.subscribe("/hook");
    let calls = 0;
    test.answers.set("/hook", (request) => {
      calls += 1;
      return calls <= 2
        ? Promise.reject(new CallbackError("timeout"))
        : echo(request);
    });

    test.delivery.eventStored({ event: stored(), epoch: 1 });
    await expect.poll(() => test.eventsTo("/hook").length).toBe(1);
    await test.clock.advance(RETRY_DELAYS_MS[0] ?? 0);
    await expect.poll(() => test.eventsTo("/hook").length).toBe(2);
    await test.clock.advance(RETRY_DELAYS_MS[1] ?? 0);
    await expect.poll(() => test.eventsTo("/hook").length).toBe(3);

    const attempts = test.eventsTo("/hook");
    expect(new Set(attempts.map((r) => r.headers["webhook-id"]))).toEqual(
      new Set(["7400000000000000001"]),
    );
    expect(attempts[2]?.headers["webhook-timestamp"]).not.toBe(
      attempts[0]?.headers["webhook-timestamp"],
    );
    for (const attempt of attempts) {
      expect(attempt.headers["webhook-signature"]).toBe(signatureOf(attempt));
    }
    await test.clock.advance(60_000);
    expect(test.eventsTo("/hook")).toHaveLength(3);
  });

  it("rechecks a failed client lookup without delaying another subscription", async () => {
    let fail = true;
    const test = await harness({
      clientAllowed: (id) => {
        if (id === "client-/one" && fail)
          return Promise.reject(new Error("lookup unavailable"));
        return Promise.resolve(true);
      },
    });
    await test.subscribe("/one");
    await test.subscribe("/two");
    test.delivery.eventStored({ event: stored(), epoch: 1 });
    await expect.poll(() => test.eventsTo("/two").length).toBe(1);
    expect(test.eventsTo("/one")).toHaveLength(0);
    expect(test.lines.some((line) => line.includes("lookup_failed"))).toBe(
      true,
    );
    fail = false;
    await test.clock.advance(RETRY_DELAYS_MS[0] ?? 0);
    await expect.poll(() => test.eventsTo("/one").length).toBe(1);
    expect(test.eventsTo("/two")).toHaveLength(1);
  });

  it.each(["household", "subscriptions"] as const)(
    "recovers from a transient %s lookup and delivers exactly once to both receivers",
    async (lookup) => {
      const pushed = vi
        .fn<DeliveryOptions["pushedFrom"]>()
        .mockResolvedValue("allowed");
      const test = await harness({ pushedFrom: pushed });
      await test.subscribe("/one");
      await test.subscribe("/two");
      if (lookup === "household")
        pushed.mockRejectedValueOnce(new Error("unavailable"));
      else
        vi.spyOn(test.subscriptions, "active").mockRejectedValueOnce(
          new Error("unavailable"),
        );
      const stream = vi.fn();
      test.delivery.listen(stream);
      test.delivery.eventStored({ event: stored(), epoch: 1 });
      await settle();
      expect(test.eventsTo("/one")).toHaveLength(0);
      expect(test.eventsTo("/two")).toHaveLength(0);
      expect(stream).toHaveBeenCalledTimes(lookup === "household" ? 0 : 1);
      await test.clock.advance(RETRY_DELAYS_MS[0] ?? 0);
      await settle();
      expect(test.eventsTo("/one")).toHaveLength(1);
      expect(test.eventsTo("/two")).toHaveLength(1);
      expect(stream).toHaveBeenCalledTimes(1);
    },
  );

  it("delivers an authorized event once when its optional label stays unavailable", async () => {
    const label = vi
      .fn<DeliveryOptions["deviceLabel"]>()
      .mockRejectedValue(new Error("Label unavailable"));
    const test = await harness({ deviceLabel: label });
    await test.subscribe("/hook");
    const hint = vi.fn();
    test.delivery.listen(hint);
    const event = stored();
    test.delivery.eventStored({ event, epoch: 1 });
    await settle();
    for (const delay of RETRY_DELAYS_MS) {
      await test.clock.advance(delay);
      await settle();
    }
    expect(
      test.eventsTo("/hook").map((request) => request.headers["webhook-id"]),
    ).toEqual([event.event_id]);
    expect(hint).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ event_id: event.event_id }),
    );
  });

  it.each(["recover", "withdraw"] as const)(
    "rechecks household and device label before fan-out (%s)",
    async (outcome) => {
      const label = vi
        .fn<DeliveryOptions["deviceLabel"]>()
        .mockRejectedValueOnce(new Error("state unavailable"))
        .mockResolvedValue({ name: DOOR_NAME });
      const test = await harness({ deviceLabel: label });
      await test.subscribe("/hook");
      const hint = vi.fn();
      test.delivery.listen(hint);
      const event = stored();
      test.delivery.eventStored({ event, epoch: 1 });
      await settle();
      expect(label).toHaveBeenCalledTimes(1);
      expect(hint).not.toHaveBeenCalled();
      expect(test.eventsTo("/hook")).toHaveLength(0);
      if (outcome === "withdraw") test.owned.clear();
      await test.clock.advance(RETRY_DELAYS_MS[0] ?? 0);
      await settle();
      if (outcome === "withdraw") {
        expect(test.eventsTo("/hook")).toHaveLength(0);
        expect(hint).not.toHaveBeenCalled();
        expect(label).toHaveBeenCalledTimes(1);
      } else {
        expect(label).toHaveBeenCalledTimes(2);
        expect(hint).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({
            event_id: event.event_id,
            device: { id: event.device_id, name: DOOR_NAME },
          }),
        );
        const callbacks = test.eventsTo("/hook");
        expect(callbacks).toHaveLength(1);
        expect(callbacks[0]?.headers["webhook-id"]).toBe(event.event_id);
        expect(JSON.parse(callbacks[0]?.body ?? "{}")).toMatchObject({
          data: { device: { name: DOOR_NAME } },
        });
      }
    },
  );

  it.each([
    "recover",
    "filtered",
    "household withdrawn",
    "revoked",
    "disconnected",
    "reconnected",
    "exhausted",
  ] as const)(
    "retries a failed stream preference independently (%s)",
    async (outcome) => {
      let attempts = 0;
      const test = await harness({
        clientWants: (id) => {
          if (id !== "slow") return Promise.resolve(true);
          attempts++;
          if (attempts === 1 || outcome === "exhausted")
            return Promise.reject(new Error("preference unavailable"));
          return Promise.resolve(outcome !== "filtered");
        },
      });
      await test.subscribe("/hook");
      const slow = vi.fn();
      const fast = vi.fn();
      const disconnect = test.delivery.listen(slow, "slow");
      test.delivery.listen(fast, "fast");
      test.delivery.eventStored({ event: stored(), epoch: 1 });
      await settle();
      expect(attempts).toBe(1);
      expect(slow).not.toHaveBeenCalled();
      expect(fast).toHaveBeenCalledTimes(1);
      expect(test.eventsTo("/hook")).toHaveLength(1);
      if (outcome === "household withdrawn") test.owned.clear();
      if (outcome === "revoked") test.disallowed.add("slow");
      if (outcome === "disconnected" || outcome === "reconnected") disconnect();
      if (outcome === "reconnected") test.delivery.listen(slow, "slow");
      for (const wait of RETRY_DELAYS_MS) {
        await test.clock.advance(wait);
        await settle();
      }
      const expectedAttempts = {
        recover: 2,
        filtered: 2,
        "household withdrawn": 1,
        revoked: 1,
        disconnected: 1,
        reconnected: 1,
        exhausted: RETRY_DELAYS_MS.length + 1,
      };
      expect(attempts).toBe(expectedAttempts[outcome]);
      expect(slow).toHaveBeenCalledTimes(outcome === "recover" ? 1 : 0);
      expect(fast).toHaveBeenCalledTimes(1);
      expect(test.eventsTo("/hook")).toHaveLength(1);
    },
  );

  it("respects a household withdrawal while retrying the subscription list", async () => {
    const test = await harness();
    await test.subscribe("/one");
    const active = vi
      .spyOn(test.subscriptions, "active")
      .mockRejectedValueOnce(new Error("unavailable"));
    test.delivery.eventStored({ event: stored(), epoch: 1 });
    await settle();
    expect(active).toHaveBeenCalledTimes(1);
    test.owned.clear();
    await test.clock.advance(RETRY_DELAYS_MS[0] ?? 0);
    await settle();
    expect(test.eventsTo("/one")).toHaveLength(0);
  });

  it("bounds persistent household lookup failures without sending", async () => {
    const pushed = vi
      .fn<DeliveryOptions["pushedFrom"]>()
      .mockRejectedValue(new Error("unavailable"));
    const test = await harness({ pushedFrom: pushed });
    await test.subscribe("/hook");
    test.delivery.eventStored({ event: stored(), epoch: 1 });
    for (const wait of RETRY_DELAYS_MS) {
      await settle();
      await test.clock.advance(wait);
    }
    await settle();
    await test.clock.advance(60_000);
    expect(pushed).toHaveBeenCalledTimes(RETRY_DELAYS_MS.length + 1);
    expect(test.eventsTo("/hook")).toHaveLength(0);
  });

  it.each([
    "recover",
    "ended",
    "revoked",
    "filtered",
    "household withdrawn",
  ] as const)(
    "rechecks receiver eligibility after a lookup failure (%s)",
    async (outcome) => {
      let wanted = true;
      const wants = vi.fn<NonNullable<DeliveryOptions["clientWants"]>>((id) =>
        Promise.resolve(id !== "client-/one" || wanted),
      );
      const test = await harness({ clientWants: wants });
      const one = await test.subscribe("/one");
      await test.subscribe("/two");
      // Exercise both the subscription lookup and the preference lookup before recovery.
      const readCurrent = test.subscriptions.current.bind(test.subscriptions);
      let first = true;
      vi.spyOn(test.subscriptions, "current").mockImplementation(
        (id, signal) => {
          if (id === one && first) {
            first = false;
            return Promise.reject(new Error("subscription lookup unavailable"));
          }
          return readCurrent(id, signal);
        },
      );
      test.delivery.eventStored({ event: stored(), epoch: 1 });
      await settle();
      expect(test.eventsTo("/two")).toHaveLength(1);
      expect(test.eventsTo("/one")).toHaveLength(0);
      wants.mockRejectedValueOnce(new Error("preference lookup unavailable"));
      await test.clock.advance(RETRY_DELAYS_MS[0] ?? 0);
      await settle();
      expect(test.eventsTo("/one")).toHaveLength(0);
      if (outcome === "ended")
        await test.delivery.unsubscribe("client-/one", one, never);
      if (outcome === "revoked") test.disallowed.add("client-/one");
      if (outcome === "household withdrawn") test.owned.clear();
      if (outcome === "filtered") wanted = false;
      await test.clock.advance(RETRY_DELAYS_MS[1] ?? 0);
      await settle();
      expect(test.eventsTo("/one")).toHaveLength(outcome === "recover" ? 1 : 0);
      expect(test.eventsTo("/two")).toHaveLength(1);
    },
  );

  it.each(["503", "timeout"] as const)(
    "stops retrying a webhook after %s when household permission is withdrawn",
    async (failure) => {
      const test = await harness();
      await test.subscribe("/hook");
      test.answers.set("/hook", () =>
        failure === "503"
          ? Promise.resolve({ status: 503, body: "" })
          : Promise.reject(new CallbackError("timeout")),
      );
      test.delivery.eventStored({ event: stored(), epoch: 1 });
      await settle();
      expect(test.eventsTo("/hook")).toHaveLength(1);

      test.owned.clear();
      await test.clock.advance(RETRY_DELAYS_MS[0] ?? 0);
      await settle();
      expect(test.eventsTo("/hook")).toHaveLength(1);
      // Restoring permission later does not resurrect a cancelled retry.
      test.owned.add("loc-1");
      await test.clock.advance(60_000);
      expect(test.eventsTo("/hook")).toHaveLength(1);
    },
  );

  it("checks the household directly before the first webhook and the first stream write", async () => {
    const test = await harness({
      clientWants: () => {
        // The household is withdrawn after the event's own check.
        test.owned.clear();
        return Promise.resolve(true);
      },
    });
    await test.subscribe("/hook");
    const heard = vi.fn();
    test.delivery.listen(heard, "client");
    test.delivery.eventStored({ event: stored(), epoch: 1 });
    await settle();
    expect(test.eventsTo("/hook")).toHaveLength(0);
    expect(heard).not.toHaveBeenCalled();
  });

  it.each(["not known", "not readable"] as const)(
    "sends a live press that was just allowed, when its household is %s at the last check",
    async (gap) => {
      let isMissing = false;
      const test = await harness({
        pushedFrom: () => {
          if (!isMissing) return Promise.resolve("allowed");
          return gap === "not known"
            ? Promise.resolve("unknown")
            : Promise.reject(new Error("unavailable"));
        },
        clientWants: () => {
          // One inventory leaves the household out after the event's own check.
          isMissing = true;
          return Promise.resolve(true);
        },
      });
      await test.subscribe("/hook");
      const heard = vi.fn();
      test.delivery.listen(heard, "client");
      test.delivery.eventStored({ event: stored(), epoch: 1 });
      await settle();
      expect(test.eventsTo("/hook")).toHaveLength(1);
      expect(heard).toHaveBeenCalledTimes(1);
      await test.clock.advance(60_000);
      await settle();
      expect(test.eventsTo("/hook")).toHaveLength(1);
      expect(heard).toHaveBeenCalledTimes(1);
    },
  );

  // The first read fails. The second one works, and an inventory leaves the household out just then.
  it.each(["stream", "webhook"] as const)(
    "sends a live press to a %s when the household was allowed at the repeated lookup",
    async (path) => {
      let isMissing = false;
      let reads = 0;
      const read = () => {
        reads += 1;
        if (reads === 1) return Promise.reject(new Error("unavailable"));
        isMissing = true;
        return Promise.resolve();
      };
      const test = await harness({
        pushedFrom: () => Promise.resolve(isMissing ? "unknown" : "allowed"),
        clientWants: async () => {
          if (path === "stream") await read();
          return true;
        },
      });
      const heard = vi.fn();
      if (path === "stream") {
        test.delivery.listen(heard, "client");
      } else {
        await test.subscribe("/hook");
        const active = test.subscriptions.active.bind(test.subscriptions);
        vi.spyOn(test.subscriptions, "active").mockImplementation(
          async (name, signal) => {
            await read();
            return active(name, signal);
          },
        );
      }
      const sent = () =>
        heard.mock.calls.length + test.eventsTo("/hook").length;
      test.delivery.eventStored({ event: stored(), epoch: 1 });
      await settle();
      expect(sent()).toBe(0);
      await test.clock.advance(RETRY_DELAYS_MS[0] ?? 0);
      await settle();
      expect(sent()).toBe(1);
      expect(reads).toBe(2);
    },
  );

  it.each(["a refused webhook", "a late subscription list"] as const)(
    "does not send a live press to a household that is not known after %s",
    async (delay) => {
      let isMissing = false;
      const test = await harness({
        pushedFrom: () => Promise.resolve(isMissing ? "unknown" : "allowed"),
      });
      await test.subscribe("/hook");
      const isListLate = delay === "a late subscription list";
      if (isListLate)
        vi.spyOn(test.subscriptions, "active").mockRejectedValueOnce(
          new Error("unavailable"),
        );
      test.answers.set("/hook", () =>
        Promise.resolve({ status: 503, body: "" }),
      );
      test.delivery.eventStored({ event: stored(), epoch: 1 });
      await settle();
      const sentBefore = isListLate ? 0 : 1;
      expect(test.eventsTo("/hook")).toHaveLength(sentBefore);
      isMissing = true;
      for (const wait of RETRY_DELAYS_MS) {
        await test.clock.advance(wait);
        await settle();
      }
      expect(test.eventsTo("/hook")).toHaveLength(sentBefore);
    },
  );

  it("withholds a retry until the shared household check recovers", async () => {
    const event = stored({
      location_id: "loc-shared",
      kind: "alarm.triggered",
    });
    const pushed = vi.fn<DeliveryOptions["pushedFrom"]>(
      ({ locationId, kind, sharedAtIngest }) =>
        Promise.resolve(
          locationId === event.location_id &&
            kind === event.kind &&
            sharedAtIngest
            ? "allowed"
            : "refused",
        ),
    );
    const test = await harness({ pushedFrom: pushed });
    await test.subscribe("/hook");
    test.answers.set("/hook", () => Promise.resolve({ status: 503, body: "" }));
    test.delivery.eventStored({ event, epoch: 1, shared: true });
    await settle();
    expect(test.eventsTo("/hook")).toHaveLength(1);

    test.answers.delete("/hook");
    pushed.mockRejectedValueOnce(new Error("household lookup unavailable"));
    await test.clock.advance(RETRY_DELAYS_MS[0] ?? 0);
    await settle();
    expect(test.eventsTo("/hook")).toHaveLength(1);
    await test.clock.advance(RETRY_DELAYS_MS[1] ?? 0);
    await settle();
    expect(
      test.eventsTo("/hook").map((request) => request.headers["webhook-id"]),
    ).toEqual([event.event_id, event.event_id]);
  });

  it("gives up after its last retry", async () => {
    const test = await harness();
    await test.subscribe("/hook");
    test.answers.set("/hook", () => Promise.resolve({ status: 503, body: "" }));

    test.delivery.eventStored({ event: stored(), epoch: 1 });
    for (const wait of RETRY_DELAYS_MS) {
      await expect.poll(() => test.eventsTo("/hook").length).toBeGreaterThan(0);
      await test.clock.advance(wait);
    }
    await test.clock.advance(60_000);

    await expect
      .poll(() => test.eventsTo("/hook").length)
      .toBe(RETRY_DELAYS_MS.length + 1);
  });

  it("ends a subscription whose callback answers 410, and does not try a 413 again", async () => {
    const test = await harness();
    await test.subscribe("/gone");
    await test.subscribe("/large");
    test.answers.set("/gone", () => Promise.resolve({ status: 410, body: "" }));
    test.answers.set("/large", () =>
      Promise.resolve({ status: 413, body: "" }),
    );

    test.delivery.eventStored({ event: stored(), epoch: 1 });
    await expect.poll(() => test.eventsTo("/large").length).toBe(1);
    await test.clock.advance(60_000);
    test.delivery.eventStored({
      event: stored({ event_id: "e-2", seq: 2 }),
      epoch: 1,
    });
    await expect.poll(() => test.eventsTo("/large").length).toBe(2);

    expect(test.eventsTo("/gone")).toHaveLength(1);
    expect(test.eventsTo("/large")).toHaveLength(2);
  });

  it("never lets one slow callback hold another, or the next event", async () => {
    const test = await harness();
    await test.subscribe("/slow");
    await test.subscribe("/fast");
    // As the real transport does, it settles only when its time limit or Delivery's stop ends it.
    test.answers.set(
      "/slow",
      (_request, signal) =>
        new Promise<never>((_resolve, reject) => {
          signal.addEventListener("abort", () => {
            reject(new CallbackError("unreachable"));
          });
        }),
    );

    test.delivery.eventStored({ event: stored(), epoch: 1 });
    test.delivery.eventStored({
      event: stored({ event_id: "e-2", seq: 2 }),
      epoch: 1,
    });

    await expect.poll(() => test.eventsTo("/fast").length).toBe(2);
  });

  it("sends nothing to a subscription after its expiry", async () => {
    const test = await harness();
    await test.subscribe("/hook", { ttlMs: 60_000 });

    await test.clock.advance(60_000);
    test.delivery.eventStored({ event: stored(), epoch: 1 });
    await settle();

    expect(test.eventsTo("/hook")).toHaveLength(0);
  });

  // T050's review (DRIFT-002-19): shared locations stay off for push as for reads (FR-036, US8),
  // and a location State does not hold is not pushed: the check fails closed.
  it("does not push an event from a shared location, nor from one State does not hold", async () => {
    const test = await harness();
    await test.subscribe("/hook");

    test.delivery.eventStored({
      event: stored({ location_id: "loc-shared" }),
      epoch: 1,
    });
    test.owned.delete("loc-1");
    test.delivery.eventStored({ event: stored({ event_id: "e-2" }), epoch: 1 });
    await settle();

    expect(test.eventsTo("/hook")).toHaveLength(0);
    expect(test.lines.join("\n")).toContain('"outcome":"location_not_pushed"');
  });

  // T063: the location rule is asked with the event's kind, so a shared home's alarm goes out.
  it("honors explicit push and store-only choices independently of priority", async () => {
    const test = await harness();
    await test.subscribe("/hook");
    test.delivery.eventStored({
      event: stored({ priority: "HIGH", kind: "flood" }),
      epoch: 1,
      action: "store_only",
    });
    test.delivery.eventStored({
      event: stored({ priority: "LOW", event_id: "chosen" }),
      epoch: 1,
      action: "push",
    });
    await settle();
    expect(
      test.eventsTo("/hook").map((req) => req.headers["webhook-id"]),
    ).toEqual(["chosen"]);
  });

  it("pushes a shared home's event of a kind the location rule allows", async () => {
    const test = await harness();
    await test.subscribe("/hook");

    test.delivery.eventStored({
      event: stored({
        event_id: "alarm-1",
        location_id: "loc-shared",
        kind: "alarm.triggered",
        summary: "The burglar alarm is going off.",
      }),
      epoch: 1,
    });
    await settle();

    expect(test.eventsTo("/hook")).toHaveLength(1);
  });

  // T050's review (DRIFT-002-19): revoking or unlisting an agent ends its deliveries at once.
  it("sends nothing to a client that is no longer allowed", async () => {
    const test = await harness();
    await test.subscribe("/revoked");
    await test.subscribe("/kept");
    test.disallowed.add("client-/revoked");

    test.delivery.eventStored({ event: stored(), epoch: 1 });

    await expect.poll(() => test.eventsTo("/kept").length).toBe(1);
    expect(test.eventsTo("/revoked")).toHaveLength(0);
  });

  it("stops retrying a client that is no longer allowed during the wait", async () => {
    const test = await harness();
    await test.subscribe("/hook");
    test.answers.set("/hook", () => Promise.resolve({ status: 503, body: "" }));

    test.delivery.eventStored({ event: stored(), epoch: 1 });
    await expect.poll(() => test.eventsTo("/hook").length).toBe(1);
    test.disallowed.add("client-/hook");
    await test.clock.advance(60_000);
    await settle();

    expect(test.eventsTo("/hook")).toHaveLength(1);
  });

  // T050's review (DRIFT-002-19): nothing is delivered after a subscription ends, retries included.
  it("stops retrying when the subscription is ended during the wait", async () => {
    const test = await harness();
    const id = await test.subscribe("/hook");
    test.answers.set("/hook", () => Promise.resolve({ status: 503, body: "" }));

    test.delivery.eventStored({ event: stored(), epoch: 1 });
    await expect.poll(() => test.eventsTo("/hook").length).toBe(1);
    await test.delivery.unsubscribe("client-/hook", id, never);
    await test.clock.advance(60_000);
    await settle();

    expect(test.eventsTo("/hook")).toHaveLength(1);
  });

  it("stops retrying when the subscription expires during the wait", async () => {
    const test = await harness();
    await test.subscribe("/hook", { ttlMs: 60_000 });
    test.answers.set("/hook", () => Promise.resolve({ status: 503, body: "" }));
    await test.clock.advance(59_500);

    test.delivery.eventStored({ event: stored(), epoch: 1 });
    await expect.poll(() => test.eventsTo("/hook").length).toBe(1);
    await test.clock.advance(60_000);
    await settle();

    expect(test.eventsTo("/hook")).toHaveLength(1);
  });

  it("ends a client's subscription on unsubscribe", async () => {
    const test = await harness();
    const id = await test.subscribe("/hook");

    await test.delivery.unsubscribe("client-/hook", id, never);
    test.delivery.eventStored({ event: stored(), epoch: 1 });
    await settle();

    expect(test.eventsTo("/hook")).toHaveLength(0);
  });
});

it("fans out an automatic arm notice to eligible mediators and counts only acknowledged webhooks as accepted", async () => {
  const h = await harness();
  await h.subscribe("/first");
  await h.subscribe("/second");
  await h.subscribe("/revoked");
  h.disallowed.add("client-/revoked");
  h.answers.set("/first", () => Promise.resolve({ status: 403, body: "" }));
  const listener = vi.fn();
  const stop = h.delivery.listen(listener, "reader");
  const event = stored({
    kind: "control.arm_advance",
    priority: "MEDIUM",
    data: {
      command_id: randomUUID(),
      action: "arm_home",
    },
  });
  expect(await h.delivery.armNotice(event, never)).toBe("accepted");
  expect(h.eventsTo("/first")).toHaveLength(1);
  expect(h.eventsTo("/second")).toHaveLength(1);
  expect(h.eventsTo("/revoked")).toHaveLength(0);
  expect(listener).toHaveBeenCalledWith(
    expect.objectContaining({ control: event.data }),
  );
  h.disallowed.add("client-/second");
  expect(await h.delivery.armNotice(event, never)).toBe("unconfirmed");
  stop();
  expect(await h.delivery.armNotice(event, never)).toBe("failed");
  h.owned.clear();
  expect(await h.delivery.armNotice(event, never)).toBe("failed");
  expect(h.eventsTo("/first")).toHaveLength(3);
});
