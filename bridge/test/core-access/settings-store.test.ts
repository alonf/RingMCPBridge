// Settings (T022) on SQLite and on SQL Server: the agent listing seeded from configuration, the
// enrollment keys (SC2, PT-32, FR-032) and the battery threshold.
import { createHash } from "node:crypto";
import { MediaPermissions } from "../../src/core/access/settings/index.ts";
import { expect, it } from "vitest";
import {
  ENROLLMENT_REQUEST_TTL_MS,
  SettingsStore,
  SettingsStoreError,
} from "../../src/core/access/settings/index.ts";
import type {
  AgentSeed,
  SettingsStoreErrorKind,
} from "../../src/core/access/settings/index.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import {
  CORE_MIGRATIONS,
  QueryLayerError,
  runMigrations,
} from "../../src/utilities/query-layer/index.ts";
import type {
  QueryLayer,
  SqlParams,
} from "../../src/utilities/query-layer/index.ts";
import {
  generateSigningKeyPair,
  signingKeyId,
} from "../../src/utilities/security/index.ts";
import type { PublicSigningKey } from "../../src/utilities/security/index.ts";
import { describeStoreMatrix, requireSqlServerInCi } from "../support/index.ts";

const START = Date.UTC(2026, 10, 7, 9, 0, 0);
const DEFAULT_THRESHOLD = 25;

const CHAT_AGENT: AgentSeed = {
  client_id: "https://chat.example/client.json",
  platform: "Chat",
  scopes: ["read"],
  redirect_uris: ["https://chat.example/callback"],
};
const RELAY: AgentSeed = {
  client_id: "desktop-relay",
  scopes: ["read"],
  redirect_uris: ["http://127.0.0.1/callback"],
};

function never(): AbortSignal {
  return new AbortController().signal;
}

async function newKey(): Promise<PublicSigningKey> {
  return (await generateSigningKeyPair()).publicKey;
}

async function failureOf(work: Promise<unknown>): Promise<unknown> {
  try {
    await work;
  } catch (error) {
    return error;
  }
  throw new Error("expected the work to fail");
}

async function expectStoreError(
  work: Promise<unknown>,
  kind: SettingsStoreErrorKind,
): Promise<SettingsStoreError> {
  const error = await failureOf(work);
  if (!(error instanceof SettingsStoreError)) {
    throw new Error("expected a SettingsStoreError", { cause: error });
  }
  expect(error.kind).toBe(kind);
  return error;
}

requireSqlServerInCi();

describeStoreMatrix("Settings", (store) => {
  async function setUp(): Promise<{
    settings: SettingsStore;
    layer: QueryLayer;
    clock: FakeClock;
  }> {
    const clock = new FakeClock(START);
    const layer = await store.emptyDatabase();
    await runMigrations(layer, CORE_MIGRATIONS, { clock }, never());
    const settings = new SettingsStore({
      store: layer,
      clock,
      defaultBatteryThresholdPct: DEFAULT_THRESHOLD,
    });
    return { settings, layer, clock };
  }

  async function exec(
    layer: QueryLayer,
    sql: string,
    params: SqlParams = {},
  ): Promise<void> {
    await layer.run({ sql, params }, never());
  }

  it("limits control to listed scopes and preserves individual and all-client revocation after reseeding", async () => {
    const { settings, layer } = await setUp();
    const agents = [
      { ...CHAT_AGENT, scopes: ["read", "control"] as const },
      RELAY,
    ];
    try {
      await settings.seedAgents(agents, never());
      const change = (id: string, enabled: boolean) =>
        settings.manageAccess(
          { kind: "control", client: id, enabled },
          never(),
        );
      expect(await change(RELAY.client_id, true)).toBe(false);
      expect(await change(CHAT_AGENT.client_id, false)).toBe(true);
      await settings.seedAgents(agents, never());
      expect(
        (await settings.agent(CHAT_AGENT.client_id, never()))?.scopes,
      ).toEqual(["read"]);
      expect(await change(CHAT_AGENT.client_id, true)).toBe(true);
      expect(
        (await settings.agent(CHAT_AGENT.client_id, never()))?.scopes,
      ).toContain("control");
      expect(
        await settings.manageAccess(
          { kind: "revoke", client: CHAT_AGENT.client_id },
          never(),
        ),
      ).toBe(true);
      expect(await change(CHAT_AGENT.client_id, true)).toBe(false);
      expect(
        (await settings.agent(RELAY.client_id, never()))?.revoked_at,
      ).toBeUndefined();
      expect(await settings.manageAccess({ kind: "all" }, never())).toBe(true);
      await settings.seedAgents(agents, never());
      expect((await settings.agents(never())).map((a) => a.revoked_at)).toEqual(
        [START, START],
      );
    } finally {
      await layer.close();
    }
  });
  it("keeps the owner's mark of an external service across reseeding, and ends it with its media access (K17)", async () => {
    const { settings, layer } = await setUp();
    const receiver = { ...CHAT_AGENT, scopes: ["read", "media"] as const };
    const isService = async () =>
      (await settings.agent(receiver.client_id, never()))?.externalService ===
      true;
    const mark = (client: string, enabled = true) =>
      settings.manageAccess({ kind: "service", client, enabled }, never());
    try {
      await settings.seedAgents([receiver, RELAY], never());
      expect(await isService()).toBe(false);
      expect(await mark(RELAY.client_id)).toBe(false);
      expect(await mark(receiver.client_id)).toBe(true);
      await settings.seedAgents([receiver, RELAY], never());
      expect(await isService()).toBe(true);
      expect(await mark(receiver.client_id, false)).toBe(true);
      expect(await isService()).toBe(false);

      await mark(receiver.client_id);
      await settings.seedAgents([CHAT_AGENT, RELAY], never());
      await settings.seedAgents([receiver, RELAY], never());
      expect(await isService()).toBe(false);

      await mark(receiver.client_id);
      const revoke = { kind: "revoke", client: receiver.client_id } as const;
      expect(await settings.manageAccess(revoke, never())).toBe(true);
      expect(await isService()).toBe(false);
    } finally {
      await layer.close();
    }
  });
  it("lists the configured agents, each scope once in a fixed order", async () => {
    const { settings } = await setUp();

    await expect(
      settings.seedAgents(
        [{ ...CHAT_AGENT, scopes: ["control", "read", "control"] }, RELAY],
        never(),
      ),
    ).resolves.toEqual({ removed: [] });

    await expect(
      settings.agent(CHAT_AGENT.client_id, never()),
    ).resolves.toEqual({ ...CHAT_AGENT, scopes: ["read", "control"] });
    await expect(settings.agent(RELAY.client_id, never())).resolves.toEqual(
      RELAY,
    );
    await expect(
      settings.agent("not-listed", never()),
    ).resolves.toBeUndefined();
  });

  it("lists every agent in client-id order, revoked ones included, for the Issuer's match (T023)", async () => {
    const { settings, layer } = await setUp();
    await expect(settings.agents(never())).resolves.toEqual([]);
    await settings.seedAgents([CHAT_AGENT, RELAY], never());
    await exec(
      layer,
      "UPDATE agent SET revoked_at = @revoked_at WHERE client_id = @client_id",
      { revoked_at: START + 1, client_id: RELAY.client_id },
    );

    await expect(settings.agents(never())).resolves.toEqual([
      { ...RELAY, revoked_at: START + 1 },
      CHAT_AGENT,
    ]);
  });

  it("replaces the listing on the next seed, keeping a listed agent's revocation and last-seen time", async () => {
    const { settings, layer } = await setUp();
    await settings.seedAgents([CHAT_AGENT, RELAY], never());
    await exec(
      layer,
      "UPDATE agent SET revoked_at = @revoked_at, last_seen_at = @last_seen_at WHERE client_id = @client_id",
      {
        revoked_at: START + 1,
        last_seen_at: START + 2,
        client_id: CHAT_AGENT.client_id,
      },
    );
    const changed: AgentSeed = {
      client_id: CHAT_AGENT.client_id,
      scopes: ["read", "media"],
      redirect_uris: ["https://chat.example/new-callback"],
    };

    await expect(settings.seedAgents([changed], never())).resolves.toEqual({
      removed: [RELAY.client_id],
    });

    await expect(
      settings.agent(CHAT_AGENT.client_id, never()),
    ).resolves.toEqual({
      ...changed,
      revoked_at: START + 1,
      last_seen_at: START + 2,
    });
    await expect(
      settings.agent(RELAY.client_id, never()),
    ).resolves.toBeUndefined();
  });

  it("audits each affected camera when configuration removes a receiver or its media scope", async () => {
    const { settings, layer } = await setUp();
    const media = new MediaPermissions(layer);
    const signal = never();
    await settings.seedAgents(
      [CHAT_AGENT, RELAY].map((seed) => ({ ...seed, scopes: ["media"] })),
      signal,
    );
    for (const id of [CHAT_AGENT.client_id, RELAY.client_id])
      await media.save(
        "home",
        "door",
        id,
        { enabled: true, sound: false, approved: true },
        signal,
      );
    await media.save(
      "old-home",
      "old-device",
      RELAY.client_id,
      { enabled: true, sound: false, approved: true },
      signal,
    );
    await exec(
      layer,
      "DELETE FROM owner_media_change WHERE device_id='old-device'",
    );
    // Simulate an approval written by v15: its prior audit can resolve the camera hash.
    await exec(
      layer,
      "UPDATE camera_media_approval SET location_id=NULL,device_id=NULL WHERE receiver_id=@id",
      { id: RELAY.client_id },
    );
    const before = await media.camera("home", "door", signal);
    await settings.seedAgents([CHAT_AGENT], signal);
    const after = await media.camera("home", "door", signal);
    expect(after.approvalRevision).not.toBe(before.approvalRevision);
    expect(after.generation).toBe(before.generation);
    await settings.seedAgents([CHAT_AGENT], signal);
    expect((await media.camera("home", "door", signal)).approvalRevision).toBe(
      after.approvalRevision,
    );
    const removed = await layer.all(
      {
        sql: "SELECT receiver_id,location_id,device_id,camera_key FROM owner_media_change WHERE action='approval_removed'",
        params: {},
      },
      signal,
    );
    const cameraKey = (home: string, camera: string) =>
      createHash("sha256")
        .update(JSON.stringify([home, camera]))
        .digest("hex");
    expect(removed).toHaveLength(3);
    expect(removed).toContainEqual({
      receiver_id: RELAY.client_id,
      location_id: null,
      device_id: null,
      camera_key: cameraKey("old-home", "old-device"),
    });
    for (const id of [CHAT_AGENT.client_id, RELAY.client_id])
      expect(removed).toContainEqual({
        receiver_id: id,
        location_id: "home",
        device_id: "door",
        camera_key: cameraKey("home", "door"),
      });
  });
  it("refuses a seed that lists a client twice or holds a value it cannot store, changing nothing", async () => {
    const { settings } = await setUp();
    await settings.seedAgents([RELAY], never());

    for (const seeds of [
      [CHAT_AGENT, { ...CHAT_AGENT, platform: "Other" }],
      [{ ...CHAT_AGENT, client_id: "" }],
      [{ ...CHAT_AGENT, client_id: "c".repeat(401) }],
      [{ ...CHAT_AGENT, platform: "" }],
      [{ ...CHAT_AGENT, platform: "p".repeat(65) }],
      [{ ...CHAT_AGENT, redirect_uris: [""] }],
    ]) {
      await expect(settings.seedAgents(seeds, never())).rejects.toThrow(
        RangeError,
      );
    }

    await expect(settings.agent(RELAY.client_id, never())).resolves.toEqual(
      RELAY,
    );
    await expect(
      settings.agent(CHAT_AGENT.client_id, never()),
    ).resolves.toBeUndefined();
  });

  it("keeps an enrollment request with its code for 10 minutes", async () => {
    const { settings, clock } = await setUp();
    const publicKey = await newKey();
    const keyId = signingKeyId(publicKey);

    await expect(
      settings.requestEnrollment(
        { public_key: publicKey, code: "7Q4K-29XM" },
        never(),
      ),
    ).resolves.toEqual({
      kind: "pending",
      key_id: keyId,
      expires_at: START + ENROLLMENT_REQUEST_TTL_MS,
    });
    await expect(settings.pendingEnrollment(never())).resolves.toEqual({
      key_id: keyId,
      enrollment_code: "7Q4K-29XM",
      requested_at: START,
      expires_at: START + ENROLLMENT_REQUEST_TTL_MS,
    });
    await expect(settings.connectorKey(keyId, never())).resolves.toEqual({
      kind: "not_enrolled",
    });

    await clock.advance(ENROLLMENT_REQUEST_TTL_MS - 1);
    await expect(settings.pendingEnrollment(never())).resolves.toMatchObject({
      key_id: keyId,
    });
    await clock.advance(1);
    await expect(settings.pendingEnrollment(never())).resolves.toBeUndefined();
    await expect(settings.approveEnrollment(keyId, never())).resolves.toEqual({
      kind: "not_pending",
    });
  });

  it("refuses a second waiting request in the database itself (round 4)", async () => {
    const { layer } = await setUp();
    const insert = (keyId: string): Promise<number> =>
      layer.run(
        {
          sql: "INSERT INTO connector (key_id, public_key, status, requested_at, expires_at) VALUES (@key_id, 'p', 'pending', 0, 1)",
          params: { key_id: keyId },
        },
        never(),
      );
    await insert("first");

    await expect(insert("second")).rejects.toMatchObject({
      kind: "constraint_violated",
    });
  });

  it("tries once more when another request won the race, and replaces it (round 4)", async () => {
    const { layer, clock } = await setUp();
    let refusals = 1;
    const racing = new Proxy(layer, {
      get(target, property) {
        if (property === "transaction" && refusals > 0) {
          refusals -= 1;
          return () =>
            Promise.reject(
              new QueryLayerError(
                "constraint_violated",
                "Another request was recorded at the same instant.",
              ),
            );
        }
        const value: unknown = Reflect.get(target, property, target);
        if (typeof value !== "function") {
          return value;
        }
        const method = value as (...args: unknown[]) => unknown;
        return method.bind(target);
      },
    });
    const settings = new SettingsStore({
      store: racing,
      clock,
      defaultBatteryThresholdPct: DEFAULT_THRESHOLD,
    });
    const publicKey = await newKey();

    await expect(
      settings.requestEnrollment(
        { public_key: publicKey, code: "AAAA" },
        never(),
      ),
    ).resolves.toMatchObject({ kind: "pending" });
    await expect(settings.pendingEnrollment(never())).resolves.toMatchObject({
      key_id: signingKeyId(publicKey),
    });
  });

  it("leaves one waiting request when several arrive at once (round 4)", async () => {
    const { settings, layer } = await setUp();
    const keys = await Promise.all(Array.from({ length: 5 }, () => newKey()));

    const outcomes = await Promise.all(
      keys.map((publicKey, index) =>
        settings.requestEnrollment(
          { public_key: publicKey, code: `CODE-${String(index)}` },
          never(),
        ),
      ),
    );

    expect(outcomes.map((outcome) => outcome.kind)).toEqual(
      Array.from({ length: 5 }, () => "pending"),
    );
    await expect(
      layer.all(
        {
          sql: "SELECT key_id FROM connector WHERE status = 'pending'",
          params: {},
        },
        never(),
      ),
    ).resolves.toHaveLength(1);
  });

  it("keeps one request at a time: a new one replaces the one waiting", async () => {
    const { settings, clock } = await setUp();
    const first = await newKey();
    const second = await newKey();
    await settings.requestEnrollment(
      { public_key: first, code: "AAAA" },
      never(),
    );
    await clock.advance(1_000);

    await settings.requestEnrollment(
      { public_key: second, code: "BBBB" },
      never(),
    );

    await expect(settings.pendingEnrollment(never())).resolves.toEqual({
      key_id: signingKeyId(second),
      enrollment_code: "BBBB",
      requested_at: START + 1_000,
      expires_at: START + 1_000 + ENROLLMENT_REQUEST_TTL_MS,
    });
    await expect(
      settings.approveEnrollment(signingKeyId(first), never()),
    ).resolves.toEqual({ kind: "not_pending" });
  });

  it("asks again with a fresh 10 minutes when the same key repeats its request", async () => {
    const { settings, clock } = await setUp();
    const publicKey = await newKey();
    await settings.requestEnrollment(
      { public_key: publicKey, code: "AAAA" },
      never(),
    );
    await clock.advance(ENROLLMENT_REQUEST_TTL_MS - 1);

    await settings.requestEnrollment(
      { public_key: publicKey, code: "CCCC" },
      never(),
    );

    await clock.advance(ENROLLMENT_REQUEST_TTL_MS - 1);
    await expect(settings.pendingEnrollment(never())).resolves.toMatchObject({
      enrollment_code: "CCCC",
    });
  });

  it("approves a waiting request: its key becomes the one active key and every older key is revoked", async () => {
    const { settings, clock, layer } = await setUp();
    const oldestKey = await newKey();
    const olderKey = await newKey();
    const newestKey = await newKey();
    for (const publicKey of [oldestKey, olderKey]) {
      await settings.requestEnrollment(
        { public_key: publicKey, code: "AAAA" },
        never(),
      );
      await settings.approveEnrollment(signingKeyId(publicKey), never());
    }
    await settings.requestEnrollment(
      { public_key: newestKey, code: "NEW1" },
      never(),
    );
    await clock.advance(5_000);
    const newest = signingKeyId(newestKey);

    await expect(settings.approveEnrollment(newest, never())).resolves.toEqual({
      kind: "approved",
      revokedKeyIds: [signingKeyId(olderKey)],
    });

    await expect(settings.connectorKey(newest, never())).resolves.toEqual({
      kind: "active",
      public_key: newestKey,
    });
    for (const publicKey of [oldestKey, olderKey]) {
      await expect(
        settings.connectorKey(signingKeyId(publicKey), never()),
      ).resolves.toEqual({ kind: "revoked" });
    }
    await expect(settings.pendingEnrollment(never())).resolves.toBeUndefined();
    await expect(
      layer.all(
        {
          sql: "SELECT enrolled_at, revoked_at, expires_at, enrollment_code FROM connector WHERE key_id = @key_id",
          params: { key_id: newest },
        },
        never(),
      ),
    ).resolves.toEqual([
      {
        enrolled_at: START + 5_000,
        revoked_at: null,
        expires_at: null,
        enrollment_code: null,
      },
    ]);
  });

  it("reports a request from an active or a revoked key, and leaves the waiting request alone", async () => {
    const { settings } = await setUp();
    const revoked = await newKey();
    const active = await newKey();
    const waiting = await newKey();
    for (const publicKey of [revoked, active]) {
      await settings.requestEnrollment(
        { public_key: publicKey, code: "AAAA" },
        never(),
      );
      await settings.approveEnrollment(signingKeyId(publicKey), never());
    }
    await settings.requestEnrollment(
      { public_key: waiting, code: "WAIT" },
      never(),
    );

    await expect(
      settings.requestEnrollment({ public_key: active, code: "BBBB" }, never()),
    ).resolves.toEqual({
      kind: "already_active",
      key_id: signingKeyId(active),
    });
    await expect(
      settings.requestEnrollment(
        { public_key: revoked, code: "CCCC" },
        never(),
      ),
    ).resolves.toEqual({ kind: "revoked", key_id: signingKeyId(revoked) });

    await expect(settings.pendingEnrollment(never())).resolves.toMatchObject({
      key_id: signingKeyId(waiting),
      enrollment_code: "WAIT",
    });
  });

  it("does not know a key that never asked", async () => {
    const { settings } = await setUp();

    await expect(
      settings.connectorKey(signingKeyId(await newKey()), never()),
    ).resolves.toEqual({ kind: "not_enrolled" });
  });

  it("refuses an empty or overlong enrollment code, changing nothing", async () => {
    const { settings } = await setUp();
    const publicKey = await newKey();

    for (const code of ["", "x".repeat(65)]) {
      await expect(
        settings.requestEnrollment({ public_key: publicKey, code }, never()),
      ).rejects.toThrow(RangeError);
    }
    await expect(
      settings.requestEnrollment(
        { public_key: publicKey, code: "x".repeat(64) },
        never(),
      ),
    ).resolves.toMatchObject({ kind: "pending" });
  });

  it("holds the owner's battery threshold, or the configured default", async () => {
    const { settings } = await setUp();
    await expect(settings.batteryThresholdPct(never())).resolves.toBe(
      DEFAULT_THRESHOLD,
    );

    await settings.setBatteryThresholdPct(35, never());
    await settings.setBatteryThresholdPct(0, never());
    await expect(settings.batteryThresholdPct(never())).resolves.toBe(0);

    for (const refused of [-1, 101, 12.5, Number.NaN]) {
      await expect(
        settings.setBatteryThresholdPct(refused, never()),
      ).rejects.toThrow(RangeError);
    }
    await expect(settings.batteryThresholdPct(never())).resolves.toBe(0);
  });

  // DRIFT-001-81: the owner's time zone per location, one row holding them all.
  it("holds the owner's time zone for each location, keeping the others when one is set", async () => {
    const { settings } = await setUp();
    await expect(settings.locationTimeZones(never())).resolves.toEqual(
      new Map(),
    );

    await settings.setLocationTimeZone("loc-1", "Asia/Jerusalem", never());
    await settings.setLocationTimeZone("loc-2", "Europe/Athens", never());
    await settings.setLocationTimeZone("loc-1", "Asia/Tokyo", never());

    await expect(settings.locationTimeZones(never())).resolves.toEqual(
      new Map([
        ["loc-1", "Asia/Tokyo"],
        ["loc-2", "Europe/Athens"],
      ]),
    );
  });

  it("refuses a time zone Intl does not know, or a location id it cannot store, changing nothing", async () => {
    const { settings } = await setUp();
    await settings.setLocationTimeZone("loc-1", "Asia/Jerusalem", never());

    for (const [locationId, timeZone] of [
      ["loc-1", "Mars/Olympus_Mons"],
      ["loc-1", ""],
      ["loc-1", `Asia/${"x".repeat(64)}`],
      ["", "Asia/Tokyo"],
      ["x".repeat(129), "Asia/Tokyo"],
    ] as const) {
      await expect(
        settings.setLocationTimeZone(locationId, timeZone, never()),
      ).rejects.toThrow(RangeError);
    }
    await expect(settings.locationTimeZones(never())).resolves.toEqual(
      new Map([["loc-1", "Asia/Jerusalem"]]),
    );
  });

  it("leaves out a stored time zone Intl does not know, so no reply uses it", async () => {
    const { settings, layer } = await setUp();
    await exec(
      layer,
      "INSERT INTO setting (name, value, updated_at) VALUES ('location_time_zones', @value, 0)",
      {
        value: JSON.stringify({
          "loc-1": "Asia/Jerusalem",
          "loc-2": "Mars/Olympus_Mons",
          "loc-3": 7,
        }),
      },
    );

    await expect(settings.locationTimeZones(never())).resolves.toEqual(
      new Map([["loc-1", "Asia/Jerusalem"]]),
    );
  });

  it("reports a row it did not write as failed, quoting nothing from it", async () => {
    const { settings, layer } = await setUp();
    const stored = "UNTRUSTED-ROW-TEXT";
    await exec(
      layer,
      "INSERT INTO agent (client_id, scopes, redirect_uris) VALUES ('a', @scopes, '[]')",
      { scopes: `["${stored}"]` },
    );
    await exec(
      layer,
      "INSERT INTO connector (key_id, public_key, status, requested_at) VALUES ('k', 'p', @status, 0)",
      { status: stored },
    );
    await exec(
      layer,
      "INSERT INTO connector (key_id, public_key, status, requested_at) VALUES ('bad-key', @public_key, 'active', 0)",
      { public_key: stored },
    );
    await exec(
      layer,
      "INSERT INTO setting (name, value, updated_at) VALUES ('battery_threshold_pct', @value, 0)",
      { value: stored },
    );
    await exec(
      layer,
      "INSERT INTO setting (name, value, updated_at) VALUES ('location_time_zones', @value, 0)",
      { value: stored },
    );

    for (const work of [
      () => settings.agent("a", never()),
      () => settings.connectorKey("k", never()),
      () => settings.connectorKey("bad-key", never()),
      () => settings.batteryThresholdPct(never()),
      () => settings.locationTimeZones(never()),
    ]) {
      const error = await expectStoreError(work(), "failed");
      expect(error.cause).toBeUndefined();
      expect(error.message).not.toContain(stored);
    }
  });

  it("reports a database it cannot reach as unavailable", async () => {
    const { settings, layer } = await setUp();
    const publicKey = await newKey();
    await layer.close();

    for (const work of [
      () => settings.seedAgents([RELAY], never()),
      () => settings.agent(RELAY.client_id, never()),
      () =>
        settings.requestEnrollment(
          { public_key: publicKey, code: "A" },
          never(),
        ),
      () => settings.pendingEnrollment(never()),
      () => settings.approveEnrollment("k", never()),
      () => settings.connectorKey("k", never()),
      () => settings.batteryThresholdPct(never()),
      () => settings.setBatteryThresholdPct(30, never()),
    ]) {
      const error = await expectStoreError(work(), "unavailable");
      expect(error.cause).toMatchObject({ kind: "store_down" });
    }
  });

  it("lets the caller's abort through unchanged", async () => {
    const { settings } = await setUp();
    const controller = new AbortController();
    const reason = new Error("caller left");
    controller.abort(reason);

    await expect(
      settings.agent(RELAY.client_id, controller.signal),
    ).rejects.toBe(reason);
  });
});

it("refuses a configured default threshold outside 0 to 100", () => {
  expect(
    () =>
      new SettingsStore({
        store: {} as QueryLayer,
        clock: new FakeClock(START),
        defaultBatteryThresholdPct: 101,
      }),
  ).toThrow(RangeError);
});
