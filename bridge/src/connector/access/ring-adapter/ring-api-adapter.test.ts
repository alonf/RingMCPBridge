// The Ring Adapter over a fake ring-client-api (T013): mapping through the gate, failures in the
// bridge's own words, the deadline, the lost session, token rotation, and watching for changes.
// Since DRIFT-001-35, also how it notices Ring going away and coming back with no read running, and
// since DRIFT-001-41, how it follows alarm devices added and removed in Ring; since DRIFT-001-80,
// how it reads each hub's rooms.
import type { EventRule } from "../../../utilities/config/index.ts";
import { describe, expect, it, vi } from "vitest";
import { FakeClock } from "../../../utilities/clock/index.ts";
import { Logger } from "../../../utilities/logging/index.ts";
import type { RingClientCameraEvent } from "./ring-client.ts";
import type { Secret } from "../../../utilities/security/index.ts";
import { RING_CALL_LIMITS, RingCallGate } from "./call-limits.ts";
import {
  RING_CALL_TIMEOUT_MS,
  RING_CONNECTION_GRACE_MS,
  RING_CONNECTION_STUCK_MS,
  RING_RECOVERY_PROBE_MS,
  RingApiAdapter,
  ROOM_LIST_WAIT_MS,
} from "./ring-api-adapter.ts";
import {
  driveFakeClock,
  FAKE_DOORBELL,
  FAKE_HUB,
  FAKE_RING_BODY,
  FakeCamera,
  FakeRingClient,
  fakeDevice,
  hubSession,
  noAnswer,
  ringHttpError,
} from "../../../../test/support/fake-ring-client.ts";
import type {
  FakeDevice,
  FakeLocation,
} from "../../../../test/support/fake-ring-client.ts";
import { RingAdapterError } from "./ring-adapter-error.ts";
import type {
  HistoryStart,
  RingChange,
  RingDevice,
  RingPush,
} from "./ring-port.ts";

const START = Date.UTC(2026, 10, 6, 9, 0, 0);
const TOKEN = "rotated-token-for-the-test";
const SIGN_IN_REFUSED = "Refresh token is not valid.";
const STEP_MS = 1_000;

interface Setup {
  readonly clock: FakeClock;
  readonly client: FakeRingClient;
  readonly adapter: RingApiAdapter;
  readonly lines: string[];
  readonly saved: Secret<string>[];
  readonly changes: RingChange[];
}

function setup(
  save: (token: Secret<string>) => Promise<void> = () => Promise.resolve(),
  onConnectionStuck?: () => void,
  eventRules?: readonly EventRule[],
): Setup {
  const clock = new FakeClock(START);
  const client = new FakeRingClient();
  const lines: string[] = [];
  const saved: Secret<string>[] = [];
  const changes: RingChange[] = [];
  const adapter = new RingApiAdapter({
    eventRules,
    client,
    gate: new RingCallGate(clock, RING_CALL_LIMITS, () => 1),
    clock,
    logger: new Logger({
      sink: (line) => lines.push(line),
      now: () => clock.now(),
      minLevel: "debug",
    }),
    saveRefreshToken: (token) => {
      saved.push(token);
      return save(token);
    },
    ...(onConnectionStuck === undefined ? {} : { onConnectionStuck }),
  });
  adapter.watch((change) => changes.push(change));
  return { clock, client, adapter, lines, saved, changes };
}

async function failureOf(
  clock: FakeClock,
  work: Promise<unknown>,
): Promise<RingAdapterError> {
  const error: unknown = await driveFakeClock(clock, work).then(
    () => undefined,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(RingAdapterError);
  return error as RingAdapterError;
}

function never(): AbortSignal {
  return new AbortController().signal;
}

describe("owned-home Ring writes", () => {
  it("sends one mode command without bypass, observes its mode, and refuses stale targets", async () => {
    const { adapter, clock, client } = setup();
    const home = client.locationsList[0];
    if (!home) throw new Error("Missing home fixture");
    const panel = home.devicesStream.value?.find(
      (d) => d.data.deviceType === "security-panel",
    ) as FakeDevice;
    const source = panel.data;
    const write = vi.fn(
      (body: { command: { v1: { data: { mode: string } }[] } }) => {
        panel.stream.emit({
          ...source,
          mode: body.command.v1[0]?.data.mode ?? "none",
        });
        return Promise.resolve();
      },
    );
    Object.assign(panel, { setInfo: write });
    Object.assign(home, {
      securityPanel: panel,
      offlineAssets: [],
      receivedAssetDeviceLists: [panel.assetId],
    });
    home.connectedStream.emit(true);
    await driveFakeClock(clock, adapter.locations(never()));
    const run = (
      id: string,
      mode: "home" | "away" | "disarmed",
      from: "disarmed" | "home" | "away",
      deadline = clock.now() + 60000,
    ) => driveFakeClock(clock, adapter.arm(id, mode, never(), from, deadline));
    expect(await run(home.id, "home", "disarmed")).toBe(true);
    expect(await run(home.id, "away", "home")).toBe(true);
    expect(write.mock.calls.map(([body]) => body.command.v1)).toEqual([
      [{ commandType: "security-panel.switch-mode", data: { mode: "some" } }],
      [{ commandType: "security-panel.switch-mode", data: { mode: "all" } }],
    ]);
    expect(await run(home.id, "home", "disarmed")).toBe(false);
    expect(await run(home.id, "disarmed", "home")).toBe(false);
    expect(await run(home.id, "disarmed", "away")).toBe(true);
    expect(write.mock.calls[2]?.[0].command.v1).toEqual([
      { commandType: "security-panel.switch-mode", data: { mode: "none" } },
    ]);
    panel.stream.emit(source);
    expect(await run(home.id, "home", "disarmed", clock.now())).toBe(false);
    expect(await run("loc-2", "home", "disarmed")).toBe(false);
    home.connectedStream.emit(false);
    expect(await run(home.id, "home", "disarmed")).toBe(false);
    expect(write).toHaveBeenCalledTimes(3);
    adapter.close();
  });

  it("limits light writes to a current owned capable camera and preserves upstream outcomes", async () => {
    const { adapter, clock, client } = setup();
    const home = client.locationsList[0];
    if (!home) throw new Error("Missing home fixture");
    const camera = home.cameras[0];
    if (!camera) throw new Error("Missing camera fixture");
    Object.assign(camera, { hasLight: true, data: { led_status: "off" } });
    client.upstreamCameras = [{ ...FAKE_DOORBELL, location_id: home.id }];
    const write = vi.fn<() => Promise<boolean>>().mockResolvedValue(true);
    Object.assign(client, { prepareLightWrite: () => Promise.resolve(write) });
    await driveFakeClock(clock, adapter.locations(never()));
    const run = (id = home.id) =>
      driveFakeClock(
        clock,
        adapter.setCameraLight(id, String(camera.id), true, never()),
      );
    expect(await run()).toBe(true);
    write.mockResolvedValueOnce(false);
    expect(await run()).toBe(false);
    write.mockRejectedValueOnce(ringHttpError(429));
    expect(await run()).toBe(false);
    write.mockRejectedValueOnce(new Error("Lost response"));
    await expect(run()).rejects.toBeInstanceOf(RingAdapterError);
    expect(await run("loc-2")).toBe(false);
    Object.assign(camera, { hasLight: false });
    expect(await run()).toBe(false);
    Object.assign(camera, { hasLight: true });
    client.upstreamCameras = [{ ...FAKE_DOORBELL, location_id: "loc-2" }];
    expect(await run()).toBe(false);
    expect(write).toHaveBeenCalledTimes(4);
    adapter.close();
  });
});

describe("RingApiAdapter reads", () => {
  it("maps locations, telling owned from shared, with the alarm mode where there is an alarm", async () => {
    const { clock, adapter } = setup();
    const locations = await driveFakeClock(clock, adapter.locations(never()));
    expect(locations).toEqual([
      {
        location_id: "loc-1",
        name: "Home loc-1",
        time_zone: "Europe/Athens",
        alarm_mode: "home",
        ownership: "owned",
      },
      {
        location_id: "loc-2",
        name: "Home loc-2",
        time_zone: "Europe/Athens",
        ownership: "shared",
      },
    ]);
    expect(JSON.parse(JSON.stringify(locations))).toEqual(locations);
    expect(adapter.sessionStatus()).toBe("ok");
  });

  it("requires a current household match before a direct camera capture", async () => {
    const { clock, client, adapter } = setup();
    const id = String(FAKE_DOORBELL.id);
    const lookup = () =>
      driveFakeClock(clock, adapter.directCamera("loc-1", id, never()));
    expect(await lookup()).toBeUndefined();
    const owned = { ...FAKE_DOORBELL, location_id: "loc-1" };
    client.upstreamCameras = [owned];
    expect((await lookup())?.id).toBe(FAKE_DOORBELL.id);
    const moved = { ...owned, location_id: "loc-2" };
    client.upstreamCameras = [moved];
    expect(await lookup()).toBeUndefined();
  });

  it("maps alarm devices and cameras, leaves out the alarm panel, and keeps names exactly", async () => {
    const { clock, adapter } = setup();
    const devices = await driveFakeClock(
      clock,
      adapter.devices("loc-1", never()),
    );
    expect(
      devices.map((device) => [device.device_id, device.type, device.name]),
    ).toEqual([
      ["z-contact", "contact", "דלת כניסה"],
      ["42", "doorbell", "Doorbell"],
    ]);
    for (const device of devices) {
      expect(Object.getPrototypeOf(device)).toBe(Object.prototype);
    }
    expect(JSON.parse(JSON.stringify(devices))).toEqual(devices);
  });

  // ring-client-api builds its cameras once and, with its polling off, never refreshes them; a
  // later read must not return the first read's copy as current (external review, 2026-11-07).
  it("reads each camera's battery and online state fresh from Ring on every read", async () => {
    const { clock, client, adapter } = setup();
    const doorbellOf = async (): Promise<RingDevice | undefined> =>
      (await driveFakeClock(clock, adapter.devices("loc-1", never()))).find(
        (device) => device.device_id === String(FAKE_DOORBELL.id),
      );
    expect(await doorbellOf()).toMatchObject({ battery_pct: 60, online: true });

    client.upstreamCameras = [
      {
        ...FAKE_DOORBELL,
        batteryLevel: 5,
        hasLowBattery: true,
        isOffline: true,
      },
    ];
    expect(await doorbellOf()).toMatchObject({
      battery_pct: 5,
      battery_low: true,
      online: false,
    });
    expect(client.getLocationsCalls).toBe(1);
    expect(client.fetchRingDevicesCalls).toBe(2);
  });

  it("leaves out a camera Ring no longer lists, and asks for no cameras where there are none", async () => {
    const { clock, client, adapter } = setup();
    client.upstreamCameras = [];
    const devices = await driveFakeClock(
      clock,
      adapter.devices("loc-1", never()),
    );
    expect(devices.map((device) => device.device_id)).toEqual(["z-contact"]);

    const calls = client.fetchRingDevicesCalls;
    for (const location of client.locationsList) {
      location.cameras = [];
    }
    await driveFakeClock(clock, adapter.devices("loc-2", never()));
    expect(client.fetchRingDevicesCalls).toBe(calls);
  });

  it("returns no devices for a location Ring does not know", async () => {
    const { clock, client, adapter } = setup();
    await expect(
      driveFakeClock(clock, adapter.devices("nowhere", never())),
    ).resolves.toEqual([]);
    expect(client.getLocationsCalls).toBe(1);
  });
});

describe("RingApiAdapter failures", () => {
  it("reports a 406 as Ring unavailable, in its own words, and recovers", async () => {
    const { clock, client, adapter, changes } = setup();
    client.nextFailure = () => Promise.reject(ringHttpError(406));
    const error = await failureOf(clock, adapter.locations(never()));
    expect(error.kind).toBe("ring_unavailable");
    expect(error.message).toContain("406");
    expect(error.message).not.toContain(FAKE_RING_BODY);
    expect(error.cause).toBeUndefined();
    expect(adapter.sessionStatus()).toBe("unavailable");

    client.nextFailure = undefined;
    await driveFakeClock(clock, adapter.locations(never()));
    expect(adapter.sessionStatus()).toBe("ok");
    expect(changes.filter((change) => change.kind === "session")).toEqual([
      { kind: "session", status: "unavailable" },
      { kind: "session", status: "ok" },
    ]);
  });

  it("names 429, a server error, another status and no answer", async () => {
    const { clock, client, adapter } = setup();
    const cases: readonly [() => Promise<never>, string][] = [
      [() => Promise.reject(ringHttpError(429)), "429"],
      [() => Promise.reject(ringHttpError(503)), "503"],
      [() => Promise.reject(ringHttpError(404)), "404"],
      [
        () => Promise.reject(new Error(`fetch failed ${FAKE_RING_BODY}`)),
        "could not be reached",
      ],
    ];
    for (const [failure, words] of cases) {
      client.nextFailure = failure;
      const error = await failureOf(clock, adapter.locations(never()));
      expect(error.kind).toBe("ring_unavailable");
      expect(error.message).toContain(words);
      expect(error.message).not.toContain(FAKE_RING_BODY);
    }
  });

  it("treats a refused sign-in as a lost session, and refuses later calls without calling Ring", async () => {
    const { clock, client, adapter, changes } = setup();
    client.nextFailure = () =>
      Promise.reject(
        new Error(
          "Refresh token is not valid.  Unable to authenticate with Ring servers.",
        ),
      );
    expect((await failureOf(clock, adapter.locations(never()))).kind).toBe(
      "session_lost",
    );
    expect(adapter.sessionStatus()).toBe("lost");
    client.nextFailure = undefined;
    const calls = client.getLocationsCalls;
    expect((await failureOf(clock, adapter.locations(never()))).kind).toBe(
      "session_lost",
    );
    expect(client.getLocationsCalls).toBe(calls);
    expect(changes).toContainEqual({ kind: "session", status: "lost" });
  });

  it("treats a 401 after the library's own refresh as a lost session", async () => {
    const { clock, client, adapter } = setup();
    client.nextFailure = () => Promise.reject(ringHttpError(401));
    expect((await failureOf(clock, adapter.locations(never()))).kind).toBe(
      "session_lost",
    );
  });

  it("gives up after the deadline, and a late failure is dropped quietly", async () => {
    const { clock, client, adapter } = setup();
    let failLate: (error: Error) => void = () => undefined;
    client.nextFailure = () =>
      new Promise<never>((_resolve, reject) => {
        failLate = reject;
      });
    const error = await failureOf(clock, adapter.locations(never()));
    expect(error.message).toContain("did not answer in time");
    expect(clock.now() - START).toBeGreaterThanOrEqual(30_000);
    failLate(ringHttpError(503));
    await clock.advance(STEP_MS);
  });

  it("passes on the caller's abort and leaves the status as it was", async () => {
    const { clock, client, adapter } = setup();
    client.nextFailure = () => new Promise<never>(() => undefined);
    const controller = new AbortController();
    const reading = adapter.locations(controller.signal);
    reading.catch(() => undefined);
    await clock.advance(STEP_MS);
    controller.abort(new Error("caller stopped"));
    await expect(reading).rejects.toThrow("caller stopped");
    expect(adapter.sessionStatus()).toBe("ok");
  });

  it("stops calling Ring once the circuit opens", async () => {
    const { clock, client, adapter } = setup();
    client.nextFailure = () => Promise.reject(ringHttpError(503));
    for (let failure = 0; failure < 5; failure += 1) {
      await failureOf(clock, adapter.locations(never()));
    }
    const calls = client.getLocationsCalls;
    const refused = await failureOf(clock, adapter.locations(never()));
    expect(refused.message).toContain("paused");
    expect(client.getLocationsCalls).toBe(calls);
  });
});

// An inventory as Ingest reads it: the locations, then each location's devices.
async function inventoryOf(adapter: RingApiAdapter): Promise<void> {
  const locations = await adapter.locations(never());
  for (const location of locations) {
    await adapter.devices(location.location_id, never());
  }
}

describe("RingApiAdapter counts only requests that reach Ring (CP-09 review round 5)", () => {
  it("opens the circuit after five failed requests in a row, however much the library answers from memory", async () => {
    const { clock, client, adapter, changes } = setup();
    await driveFakeClock(clock, inventoryOf(adapter));
    changes.splice(0);
    client.nextFailure = () => Promise.reject(ringHttpError(503));

    for (let failure = 0; failure < 5; failure += 1) {
      const error = await failureOf(clock, inventoryOf(adapter));
      expect(error.kind).toBe("ring_unavailable");
    }
    const refused = await failureOf(clock, inventoryOf(adapter));

    expect(refused.message).toContain("paused");
    expect(changes).toEqual([{ kind: "session", status: "unavailable" }]);
    expect(adapter.sessionStatus()).toBe("unavailable");
    expect(client.getLocationsCalls).toBe(1);
  });

  it("keeps counting a location read's failures while its memory reads succeed", async () => {
    const { clock, client, adapter, changes } = setup();
    await driveFakeClock(clock, inventoryOf(adapter));
    changes.splice(0);
    client.nextFailure = () => Promise.reject(ringHttpError(503));

    for (let failure = 0; failure < 5; failure += 1) {
      await failureOf(clock, adapter.devices("loc-1", never()));
    }
    const refused = await failureOf(clock, adapter.devices("loc-1", never()));

    expect(refused.message).toContain("paused");
    expect(changes).toEqual([{ kind: "session", status: "unavailable" }]);
  });

  it("says the session is fine again only after a request reaches Ring and succeeds", async () => {
    const { clock, client, adapter, changes } = setup();
    await driveFakeClock(clock, inventoryOf(adapter));
    client.nextFailure = () => Promise.reject(ringHttpError(503));
    await failureOf(clock, inventoryOf(adapter));
    expect(adapter.sessionStatus()).toBe("unavailable");
    const profileCalls = client.getProfileCalls;

    client.nextFailure = undefined;
    await driveFakeClock(clock, inventoryOf(adapter));

    expect(adapter.sessionStatus()).toBe("ok");
    expect(client.getProfileCalls).toBe(profileCalls + 1);
    expect(changes.filter((change) => change.kind === "session")).toEqual([
      { kind: "session", status: "unavailable" },
      { kind: "session", status: "ok" },
    ]);
  });
});

// ring-client-api retries a call that gets no answer on its own, without end, and cannot be
// cancelled; a call the adapter gave up on can still be reaching Ring (CP-07 review round 1).
describe("RingApiAdapter calls Ring one at a time, counting the calls it gave up on", () => {
  function hangUntilAnswered(client: FakeRingClient): () => void {
    let answer: () => void = () => undefined;
    client.nextFailure = () =>
      new Promise<never>((_resolve, reject) => {
        answer = () => {
          reject(ringHttpError(503));
        };
      });
    return () => {
      answer();
    };
  }

  it("makes no new Ring call during an outage while the call it gave up on still runs", async () => {
    const { clock, client, adapter } = setup();
    client.nextFailure = () => new Promise<never>(() => undefined);
    for (let call = 0; call < 8; call += 1) {
      const error = await failureOf(clock, adapter.locations(never()));
      expect(error.kind).toBe("ring_unavailable");
      await clock.advance(RING_CALL_LIMITS.circuit.probeIntervalMs);
    }
    expect(client.getLocationsCalls).toBe(1);
  });

  it("waits for a call it gave up on at the deadline, then calls Ring once it has ended", async () => {
    const { clock, client, adapter } = setup();
    const answerLate = hangUntilAnswered(client);
    const first = await failureOf(clock, adapter.locations(never()));
    expect(first.message).toContain("did not answer in time");

    client.nextFailure = undefined;
    const second = await failureOf(clock, adapter.locations(never()));
    expect(second.kind).toBe("ring_unavailable");
    expect(second.message).toContain("earlier call");
    expect(client.getLocationsCalls).toBe(1);

    answerLate();
    await driveFakeClock(clock, adapter.locations(never()));
    expect(client.getLocationsCalls).toBe(2);
    expect(adapter.sessionStatus()).toBe("ok");
  });

  it("keeps the spacing after a call that reached Ring late, once the call it gave up on ended", async () => {
    const { clock, client, adapter } = setup();
    const answerLate = hangUntilAnswered(client);
    await failureOf(clock, adapter.locations(never()));

    client.nextFailure = undefined;
    const starts: number[] = [];
    const getLocations = client.getLocations.bind(client);
    const getProfile = client.getProfile.bind(client);
    client.getLocations = () => {
      starts.push(clock.now());
      return getLocations();
    };
    client.getProfile = () => {
      starts.push(clock.now());
      return getProfile();
    };
    const reading = adapter.locations(never());
    reading.catch(() => undefined);
    await clock.advance(5 * STEP_MS);
    answerLate();
    await driveFakeClock(clock, reading);
    expect(starts).toHaveLength(2);
    const [locationsAt = 0, profileAt = 0] = starts;
    expect(profileAt - locationsAt).toBeGreaterThanOrEqual(
      RING_CALL_LIMITS.spacingMs,
    );
  });

  it("waits for a call the caller aborted before calling Ring again", async () => {
    const { clock, client, adapter } = setup();
    const answerLate = hangUntilAnswered(client);
    const controller = new AbortController();
    const reading = adapter.locations(controller.signal);
    reading.catch(() => undefined);
    await clock.advance(STEP_MS);
    controller.abort(new Error("caller stopped"));
    await expect(reading).rejects.toThrow("caller stopped");

    client.nextFailure = undefined;
    const next = adapter.locations(never());
    next.catch(() => undefined);
    await clock.advance(5 * STEP_MS);
    expect(client.getLocationsCalls).toBe(1);
    answerLate();
    await driveFakeClock(clock, next);
    expect(client.getLocationsCalls).toBe(2);
  });

  it("does not call Ring when the caller aborted before its turn came", async () => {
    const { clock, client, adapter } = setup();
    const controller = new AbortController();
    controller.abort(new Error("caller stopped"));
    await expect(
      driveFakeClock(clock, adapter.locations(controller.signal)),
    ).rejects.toThrow("caller stopped");
    expect(client.getLocationsCalls).toBe(0);
  });

  it("keeps a lost session lost for a call already waiting its turn, without calling Ring", async () => {
    const { clock, client, adapter, changes } = setup();
    let refuse: () => void = () => undefined;
    client.nextFailure = () =>
      new Promise<never>((_resolve, reject) => {
        refuse = () => {
          reject(new Error(SIGN_IN_REFUSED));
        };
      });
    const first = adapter.locations(never());
    first.catch(() => undefined);
    await clock.advance(STEP_MS);
    client.nextFailure = undefined;
    const second = adapter.locations(never());
    second.catch(() => undefined);

    refuse();
    expect((await failureOf(clock, first)).kind).toBe("session_lost");
    expect((await failureOf(clock, second)).kind).toBe("session_lost");
    expect(client.getLocationsCalls).toBe(1);
    expect(adapter.sessionStatus()).toBe("lost");
    expect(changes).toEqual([{ kind: "session", status: "lost" }]);
  });
});

describe("RingApiAdapter token and changes", () => {
  it("saves a rotated token as a Secret", async () => {
    const { client, saved } = setup();
    client.onRefreshTokenUpdated.emit({ newRefreshToken: TOKEN });
    expect(saved.map((token) => token.reveal())).toEqual([TOKEN]);
    await Promise.resolve();
  });

  // CP-10's review: a shutdown during a save would lose the rotation, and Ring may refuse the old
  // token once it has rotated it.
  it("lets close's caller wait for a rotated token still being saved", async () => {
    let finishSave: () => void = () => undefined;
    const { client, adapter } = setup(
      () =>
        new Promise<void>((resolve) => {
          finishSave = resolve;
        }),
    );
    client.onRefreshTokenUpdated.emit({ newRefreshToken: TOKEN });
    adapter.close();
    let drained = false;
    const draining = adapter.drained().then(() => {
      drained = true;
    });

    await new Promise((resolve) => setImmediate(resolve));
    expect(drained).toBe(false);
    finishSave();
    await draining;

    expect(drained).toBe(true);
    await expect(adapter.drained()).resolves.toBeUndefined();
  });

  it("logs a failed save without the token", async () => {
    const { client, lines } = setup(() =>
      Promise.reject(new Error(`disk full ${TOKEN}`)),
    );
    client.onRefreshTokenUpdated.emit({ newRefreshToken: TOKEN });
    await new Promise((resolve) => setImmediate(resolve));
    expect(lines.join("\n")).toContain("ring_refresh_token_not_saved");
    expect(lines.join("\n")).not.toContain(TOKEN);
  });

  it("reports device and alarm-mode changes after a read, but not the data the read returned", async () => {
    const { clock, client, adapter, changes } = setup();
    await driveFakeClock(clock, adapter.locations(never()));
    expect(changes).toEqual([]);

    client.contact.stream.emit({ ...client.contact.data, faulted: true });
    client.panel.stream.emit({ ...client.panel.data, mode: "all" });
    expect(changes).toEqual([
      {
        kind: "device",
        device: expect.objectContaining({
          device_id: "z-contact",
          state: { open: true },
        }) as unknown,
      },
      {
        kind: "location",
        location: expect.objectContaining({
          location_id: "loc-1",
          alarm_mode: "away",
        }) as unknown,
      },
      {
        kind: "panel",
        panel: { location_id: "loc-1", faulted_device_ids: [] },
      },
    ]);
  });

  // T062: the panel's alarm state reaches Ingest, which makes the alarm's event from it. The field
  // names are ring-client-api 14.3's `RingDeviceData` (research.md, T062).
  it("reports the panel's alarm and its delay as Ring gives them, keeping only the fields it knows", async () => {
    const { clock, client, adapter, changes } = setup();
    await driveFakeClock(clock, adapter.locations(never()));

    client.panel.stream.emit({
      ...client.panel.data,
      mode: "all",
      transitionDelayEndTimestamp: 1_763_492_430_000,
      alarmInfo: {
        state: "burglar-alarm",
        faultedDevices: ["z-contact", 7],
        timestamp: 1_763_492_400,
        uuid: "alarm-uuid-1",
        extra: "ignored",
      },
    });

    expect(changes.filter((change) => change.kind === "panel")).toEqual([
      {
        kind: "panel",
        panel: {
          location_id: "loc-1",
          alarm_state: "burglar-alarm",
          alarm_id: "alarm-uuid-1",
          alarm_at: 1_763_492_400_000,
          faulted_device_ids: ["z-contact"],
          delay_until: 1_763_492_430_000,
        },
      },
    ]);
  });

  it("keeps telling other listeners when one throws, and stops on request and on close", async () => {
    const { clock, client, adapter, lines, changes } = setup();
    const stop = adapter.watch(() => {
      throw new Error("listener broke");
    });
    await driveFakeClock(clock, adapter.locations(never()));
    client.contact.stream.emit({ ...client.contact.data, faulted: true });
    expect(changes).toHaveLength(1);
    expect(lines.join("\n")).toContain("ring_change_listener_failed");

    stop();
    adapter.close();
    client.contact.stream.emit({ ...client.contact.data, faulted: false });
    expect(changes).toHaveLength(1);
    expect(client.contact.stream.listeners).toBe(0);
    expect(client.onRefreshTokenUpdated.listeners).toBe(0);
    expect(client.locationsList[0]?.devicesStream.listeners).toBe(0);
    expect(client.locationsList[0]?.deviceListStream.listeners).toBe(0);
    expect(client.disconnected).toBe(true);
  });
});

function motionSensor(hub?: string): FakeDevice {
  return fakeDevice(
    {
      zid: "z-motion",
      name: "מסדרון",
      deviceType: "sensor.motion",
      motionStatus: "clear",
    },
    hub,
  );
}

function listChanges(changes: readonly RingChange[]): RingChange[] {
  return changes.filter((change) => change.kind === "device_list");
}

function deviceChangesOf(
  changes: readonly RingChange[],
  deviceId: string,
): RingChange[] {
  return changes.filter(
    (change) =>
      change.kind === "device" && change.device.device_id === deviceId,
  );
}

async function alarmDeviceIds(
  clock: FakeClock,
  adapter: RingApiAdapter,
): Promise<string[]> {
  const devices = await driveFakeClock(
    clock,
    adapter.devices("loc-1", never()),
  );
  return devices
    .filter((device) => device.type !== "doorbell")
    .map((device) => device.device_id);
}

// ring-client-api's device list only grows, and Ring sends a hub's full list on each (re)connect
// (DRIFT-001-41): the fake takes a list in the same way.
describe("RingApiAdapter follows Ring's alarm device list (CP-16 review follow-up)", () => {
  async function watching(): Promise<Setup & { readonly home: FakeLocation }> {
    const setUp = setup();
    expect(await alarmDeviceIds(setUp.clock, setUp.adapter)).toEqual([
      "z-contact",
    ]);
    const home = setUp.client.locationsList[0];
    if (home === undefined) {
      throw new Error("The fake has no first location.");
    }
    return { ...setUp, home };
  }

  it("does not report the devices of the first list, which the read returns", async () => {
    const { client, home, changes } = await watching();
    home.sendDeviceList([client.contact, client.panel]);
    expect(listChanges(changes)).toEqual([]);
  });

  it("reports a device added after the first read as a change of the list, reads it, and reports its changes", async () => {
    const { clock, client, adapter, home, changes } = await watching();
    const motion = motionSensor();

    home.sendDeviceList([client.contact, client.panel, motion]);
    expect(listChanges(changes)).toEqual([
      { kind: "device_list", location_id: "loc-1" },
    ]);
    expect(deviceChangesOf(changes, "z-motion")).toEqual([]);
    expect(await alarmDeviceIds(clock, adapter)).toEqual([
      "z-contact",
      "z-motion",
    ]);

    motion.stream.emit({ ...motion.data, motionStatus: "faulted" });
    expect(deviceChangesOf(changes, "z-motion")).toEqual([
      {
        kind: "device",
        device: expect.objectContaining({
          device_id: "z-motion",
          state: { motion: true },
        }) as unknown,
      },
    ]);
  });

  it("leaves out a device its hub's list no longer names, stops watching it, and reports the change", async () => {
    const { clock, client, adapter, home, changes } = await watching();

    home.sendDeviceList([client.panel]);
    expect(listChanges(changes)).toEqual([
      { kind: "device_list", location_id: "loc-1" },
    ]);
    expect(client.contact.stream.listeners).toBe(0);
    expect(await alarmDeviceIds(clock, adapter)).toEqual([]);

    client.contact.stream.emit({ ...client.contact.data, faulted: true });
    expect(deviceChangesOf(changes, "z-contact")).toEqual([]);
    home.sendDeviceList([client.panel]);
    expect(listChanges(changes)).toHaveLength(1);
  });

  it("watches a removed device again once its hub lists it again", async () => {
    const { clock, client, adapter, home, changes } = await watching();
    home.sendDeviceList([client.panel]);

    home.sendDeviceList([client.contact, client.panel]);
    expect(listChanges(changes)).toHaveLength(2);
    expect(client.contact.stream.listeners).toBe(1);
    expect(await alarmDeviceIds(clock, adapter)).toEqual(["z-contact"]);

    const before = deviceChangesOf(changes, "z-contact").length;
    client.contact.stream.emit({ ...client.contact.data, faulted: true });
    expect(deviceChangesOf(changes, "z-contact")).toHaveLength(before + 1);
  });

  it("keeps a device that another hub's list leaves out", async () => {
    const { clock, client, adapter, home, changes } = await watching();
    const motion = motionSensor("hub-2");
    home.sendDeviceList([motion], "hub-2");
    expect(listChanges(changes)).toHaveLength(1);

    home.sendDeviceList([client.contact, client.panel]);
    expect(listChanges(changes)).toHaveLength(1);
    expect(await alarmDeviceIds(clock, adapter)).toEqual([
      "z-contact",
      "z-motion",
    ]);
  });

  it("takes a list that names no device as no list, never as every device gone", async () => {
    const { clock, adapter, home, changes } = await watching();

    home.sendDeviceList([]);
    home.deviceListStream.emit({ src: "hub-1", body: [{ general: {} }] });
    home.deviceListStream.emit({ src: "hub-1" });
    expect(listChanges(changes)).toEqual([]);
    expect(await alarmDeviceIds(clock, adapter)).toEqual(["z-contact"]);
  });
});

/** Moves the fake clock by `ms` in steps, letting the adapter's own work run between them. */
async function pass(clock: FakeClock, ms: number): Promise<void> {
  for (let waited = 0; waited < ms; waited += STEP_MS) {
    await clock.advance(STEP_MS);
  }
}

/** Moves the fake clock until `condition` holds, for at most `limitMs`. */
async function passUntil(
  clock: FakeClock,
  condition: () => boolean,
  limitMs: number,
): Promise<void> {
  for (let waited = 0; !condition(); waited += STEP_MS) {
    if (waited > limitMs) {
      throw new Error("It did not happen in time.");
    }
    await clock.advance(STEP_MS);
  }
}

function sessionChanges(changes: readonly RingChange[]): RingChange[] {
  return changes.filter((change) => change.kind === "session");
}

function probeLines(lines: readonly string[]): number {
  return lines.filter((line) => line.includes("ring_recovery_probe_failed"))
    .length;
}

function signInGone(): Promise<never> {
  return Promise.reject(
    new Error(
      "Refresh token is not valid.  Unable to authenticate with Ring servers.",
    ),
  );
}

// The owner's choice (c)+(a), DRIFT-001-35: a hub's live connection closing tells that Ring went
// away, and a probe once a minute, only while calls to Ring fail, tells that it is back (SC-005).
describe("RingApiAdapter notices Ring going away and coming back", () => {
  async function watching(
    onConnectionStuck?: () => void,
  ): Promise<Setup & { readonly hub: FakeLocation }> {
    const ready = setup(undefined, onConnectionStuck);
    await driveFakeClock(ready.clock, ready.adapter.locations(never()));
    const hub = ready.client.locationsList[0];
    if (hub === undefined) {
      throw new Error("The fake has no first location.");
    }
    hub.connectedStream.emit(true);
    return { ...ready, hub };
  }

  it("counts Ring unavailable once a hub's live connection stays closed past the grace, and ok once it opens again and its hub's list has come", async () => {
    const { clock, client, adapter, changes, hub } = await watching();

    hub.connectedStream.emit(false);
    await pass(clock, RING_CONNECTION_GRACE_MS - STEP_MS);
    expect(adapter.sessionStatus()).toBe("ok");
    await pass(clock, STEP_MS);
    expect(adapter.sessionStatus()).toBe("unavailable");
    hub.connectedStream.emit(true);
    hub.sendDeviceList([client.contact, client.panel]);

    expect(adapter.sessionStatus()).toBe("ok");
    expect(sessionChanges(changes)).toEqual([
      { kind: "session", status: "unavailable" },
      { kind: "session", status: "ok" },
    ]);
  });

  // DRIFT-001-89 (co-review round 4): the data each hub sent last is from before the closure, so
  // Ring stays unavailable from the reopen until the hub sends its list, which the library asks
  // every hub for then. The status never says ok in between.
  it("stays unavailable after a closure past the grace from the reopen until its hub's list comes, and reports no stuck connection meanwhile", async () => {
    let reports = 0;
    const { clock, client, adapter, changes, hub } = await watching(() => {
      reports += 1;
    });
    hub.connectedStream.emit(false);
    await pass(clock, RING_CONNECTION_GRACE_MS);

    hub.connectedStream.emit(true);
    await pass(clock, 2 * RING_CONNECTION_STUCK_MS);
    expect(adapter.sessionStatus()).toBe("unavailable");
    hub.sendDeviceList([client.contact], "hub-2");
    hub.sendDeviceList([]);
    expect(adapter.sessionStatus()).toBe("unavailable");
    hub.sendDeviceList([client.contact, client.panel]);

    expect(adapter.sessionStatus()).toBe("ok");
    expect(sessionChanges(changes)).toEqual([
      { kind: "session", status: "unavailable" },
      { kind: "session", status: "ok" },
    ]);
    expect(reports).toBe(0);
  });

  it("waits after a closure past the grace for the list of each hub the reopened connection serves", async () => {
    const { clock, client, adapter, hub } = await watching();
    hub.connectedStream.emit(false);
    await pass(clock, RING_CONNECTION_GRACE_MS);

    hub.assets = [{ uuid: FAKE_HUB }, { uuid: "hub-2" }];
    hub.connectedStream.emit(true);
    hub.sendDeviceList([client.contact, client.panel]);
    expect(adapter.sessionStatus()).toBe("unavailable");
    hub.sendDeviceList([client.contact], "hub-2");

    expect(adapter.sessionStatus()).toBe("ok");
  });

  it("ignores a reconnect shorter than the grace", async () => {
    const { clock, adapter, changes, hub } = await watching();

    hub.connectedStream.emit(false);
    await pass(clock, RING_CONNECTION_GRACE_MS / 2);
    hub.connectedStream.emit(true);
    await pass(clock, 2 * RING_CONNECTION_GRACE_MS);

    expect(adapter.sessionStatus()).toBe("ok");
    expect(sessionChanges(changes)).toEqual([]);
  });

  it("does not count the connection's first false, before it ever opened", async () => {
    const { clock, adapter, changes } = setup();
    await driveFakeClock(clock, adapter.locations(never()));

    await pass(clock, 2 * RING_CONNECTION_GRACE_MS);

    expect(adapter.sessionStatus()).toBe("ok");
    expect(sessionChanges(changes)).toEqual([]);
  });

  it("watches only locations with a hub, as one without never has a live connection", async () => {
    const { clock, client, adapter } = setup();
    await driveFakeClock(clock, adapter.locations(never()));

    // The connection's own watch, and the hubs' (DRIFT-001-86).
    expect(client.locationsList[0]?.connectedStream.listeners).toBe(2);
    expect(client.locationsList[0]?.sessionInfoStream.listeners).toBe(1);
    expect(client.locationsList[1]?.connectedStream.listeners).toBe(0);
    expect(client.locationsList[1]?.sessionInfoStream.listeners).toBe(0);

    adapter.close();
    expect(client.locationsList[0]?.connectedStream.listeners).toBe(0);
    expect(client.locationsList[0]?.sessionInfoStream.listeners).toBe(0);
  });

  it("asks Ring at most once a minute while calls fail, and says ok when it answers, with no read", async () => {
    const { clock, client, adapter, changes } = setup();
    await driveFakeClock(clock, adapter.locations(never()));
    client.nextFailure = () => Promise.reject(ringHttpError(503));
    await failureOf(clock, adapter.devices("loc-1", never()));
    expect(adapter.sessionStatus()).toBe("unavailable");
    const before = client.getProfileCalls;

    await pass(clock, 3 * RING_RECOVERY_PROBE_MS);
    const asked = client.getProfileCalls - before;
    expect(asked).toBeGreaterThanOrEqual(2);
    expect(asked).toBeLessThanOrEqual(3);
    expect(adapter.sessionStatus()).toBe("unavailable");

    client.nextFailure = undefined;
    await passUntil(
      clock,
      () => adapter.sessionStatus() === "ok",
      3 * RING_RECOVERY_PROBE_MS,
    );
    const afterBack = client.getProfileCalls;
    await pass(clock, 3 * RING_RECOVERY_PROBE_MS);

    expect(client.getProfileCalls).toBe(afterBack);
    expect(sessionChanges(changes).at(-1)).toEqual({
      kind: "session",
      status: "ok",
    });
  });

  it("makes no probe while Ring is fine", async () => {
    const { clock, client, adapter } = setup();
    await driveFakeClock(clock, adapter.locations(never()));
    const before = client.getProfileCalls;

    await pass(clock, 5 * RING_RECOVERY_PROBE_MS);

    expect(client.getProfileCalls).toBe(before);
  });

  it("does not say ok while a hub's connection is still closed, even when the probe gets through", async () => {
    const { clock, client, adapter, hub } = await watching();
    hub.connectedStream.emit(false);
    client.nextFailure = () => Promise.reject(ringHttpError(503));
    await failureOf(clock, adapter.devices("loc-1", never()));
    await pass(clock, RING_CONNECTION_GRACE_MS);
    client.nextFailure = undefined;
    const before = client.getProfileCalls;

    await pass(clock, 3 * RING_RECOVERY_PROBE_MS);

    expect(client.getProfileCalls).toBe(before + 1);
    expect(adapter.sessionStatus()).toBe("unavailable");
    hub.connectedStream.emit(true);
    hub.sendDeviceList([client.contact, client.panel]);
    expect(adapter.sessionStatus()).toBe("ok");
  });

  // The owner's choice (y): the library makes no further attempt once its reconnect fails, so a
  // connection still closed after 5 minutes, with Ring's calls working, means a restart.
  it("reports a hub's connection stuck once, after the grace and 5 minutes more with no call failing", async () => {
    let reports = 0;
    const { clock, adapter, hub, lines } = await watching(() => {
      reports += 1;
    });

    hub.connectedStream.emit(false);
    await pass(
      clock,
      RING_CONNECTION_GRACE_MS + RING_CONNECTION_STUCK_MS - STEP_MS,
    );
    expect(reports).toBe(0);
    await pass(clock, STEP_MS);
    expect(reports).toBe(1);
    // A call that works afterwards updates the status again, with the connection still closed.
    await driveFakeClock(clock, adapter.devices("loc-1", never()));
    await pass(clock, 2 * RING_CONNECTION_STUCK_MS);

    expect(reports).toBe(1);
    expect(lines.join("\n")).toContain("ring_connection_stuck");
  });

  it("does not report a stuck connection while calls to Ring fail, and does 5 minutes after they work again with it still closed", async () => {
    let reports = 0;
    const { clock, client, adapter, hub } = await watching(() => {
      reports += 1;
    });
    hub.connectedStream.emit(false);
    client.nextFailure = () => Promise.reject(ringHttpError(503));
    await failureOf(clock, adapter.devices("loc-1", never()));

    await pass(clock, RING_CONNECTION_GRACE_MS + 2 * RING_CONNECTION_STUCK_MS);
    expect(reports).toBe(0);

    // The probe gets through: calls work again, with the connection still closed. Ring's status
    // stays unavailable, so the wait starts without any change of status.
    client.nextFailure = undefined;
    await pass(clock, RING_RECOVERY_PROBE_MS);
    expect(adapter.sessionStatus()).toBe("unavailable");
    await pass(clock, RING_CONNECTION_STUCK_MS);

    expect(reports).toBe(1);
  });

  it("does not report a stuck connection once it opens again", async () => {
    let reports = 0;
    const { clock, hub } = await watching(() => {
      reports += 1;
    });

    hub.connectedStream.emit(false);
    await pass(clock, RING_CONNECTION_GRACE_MS + RING_CONNECTION_STUCK_MS / 2);
    hub.connectedStream.emit(true);
    await pass(clock, 2 * RING_CONNECTION_STUCK_MS);

    expect(reports).toBe(0);
  });

  it("stops probing once the session is lost", async () => {
    const { clock, client, adapter, lines } = setup();
    await driveFakeClock(clock, adapter.locations(never()));
    client.nextFailure = () => Promise.reject(ringHttpError(503));
    await failureOf(clock, adapter.devices("loc-1", never()));
    client.nextFailure = signInGone;
    await failureOf(clock, adapter.devices("loc-1", never()));
    expect(adapter.sessionStatus()).toBe("lost");
    const before = { calls: client.getProfileCalls, lines: probeLines(lines) };

    await pass(clock, 3 * RING_RECOVERY_PROBE_MS);

    expect(client.getProfileCalls).toBe(before.calls);
    expect(probeLines(lines)).toBe(before.lines);
  });

  it("stops probing on close", async () => {
    const { clock, client, adapter, lines } = setup();
    await driveFakeClock(clock, adapter.locations(never()));
    client.nextFailure = () => Promise.reject(ringHttpError(503));
    await failureOf(clock, adapter.devices("loc-1", never()));
    const before = { calls: client.getProfileCalls, lines: probeLines(lines) };

    adapter.close();
    await pass(clock, 3 * RING_RECOVERY_PROBE_MS);

    expect(client.getProfileCalls).toBe(before.calls);
    expect(probeLines(lines)).toBe(before.lines);
  });
});

// DRIFT-001-86 (a review of f3884bb): Ring's live connection can stay open while a hub behind it is
// offline. The hub then sends nothing, and the data it last sent read as current: Ring `ok`, and a
// door online and closed from the old picture. A hub Ring says is not online now counts Ring
// unavailable past the grace, which makes the core's replies stale, until its device list comes
// again after it is back.
describe("RingApiAdapter counts a hub Ring says is offline", () => {
  async function watching(
    onConnectionStuck?: () => void,
  ): Promise<Setup & { readonly home: FakeLocation }> {
    const ready = setup(undefined, onConnectionStuck);
    await driveFakeClock(ready.clock, ready.adapter.locations(never()));
    const home = ready.client.locationsList[0];
    if (home === undefined) {
      throw new Error("The fake has no first location.");
    }
    home.connectedStream.emit(true);
    return { ...ready, home };
  }

  async function offlinePastGrace(
    clock: FakeClock,
    home: FakeLocation,
    status = "unknown",
  ): Promise<void> {
    home.sessionInfoStream.emit([hubSession(status)]);
    await pass(clock, RING_CONNECTION_GRACE_MS);
  }

  it("counts Ring unavailable once a hub stays offline past the grace, with the live connection open", async () => {
    const { clock, adapter, changes, home, lines } = await watching();

    home.sessionInfoStream.emit([hubSession("unknown")]);
    await pass(clock, RING_CONNECTION_GRACE_MS - STEP_MS);
    expect(adapter.sessionStatus()).toBe("ok");
    await pass(clock, STEP_MS);

    expect(adapter.sessionStatus()).toBe("unavailable");
    expect(sessionChanges(changes)).toEqual([
      { kind: "session", status: "unavailable" },
    ]);
    expect(lines.join("\n")).toContain("ring_hub_offline");
    expect(lines.join("\n")).toContain('"kind":"offline"');
    expect(lines.join("\n")).not.toContain(FAKE_HUB);
  });

  it("stays unavailable once the hub is back until its device list comes again, then is ok", async () => {
    const { clock, client, adapter, changes, home, lines } = await watching();
    await offlinePastGrace(clock, home);

    home.sessionInfoStream.emit([hubSession("online")]);
    await pass(clock, 2 * RING_CONNECTION_GRACE_MS);
    expect(adapter.sessionStatus()).toBe("unavailable");
    home.sendDeviceList([client.contact, client.panel]);

    expect(adapter.sessionStatus()).toBe("ok");
    expect(sessionChanges(changes)).toEqual([
      { kind: "session", status: "unavailable" },
      { kind: "session", status: "ok" },
    ]);
    expect(lines.join("\n")).toContain("ring_hub_back");
  });

  it("does not take another hub's list, or a list that names no device, as the hub's", async () => {
    const { clock, client, adapter, home } = await watching();
    await offlinePastGrace(clock, home);
    home.sessionInfoStream.emit([hubSession("online")]);

    home.sendDeviceList([client.contact], "hub-2");
    home.sendDeviceList([]);

    expect(adapter.sessionStatus()).toBe("unavailable");
  });

  it("counts a hub on its cellular backup the same, and logs which it is", async () => {
    const { clock, adapter, home, lines } = await watching();

    await offlinePastGrace(clock, home, "cell-backup");

    expect(adapter.sessionStatus()).toBe("unavailable");
    expect(lines.join("\n")).toContain('"kind":"cell_backup"');
  });

  it("ignores a hub offline for less than the grace", async () => {
    const { clock, adapter, changes, home } = await watching();

    home.sessionInfoStream.emit([hubSession("unknown")]);
    await pass(clock, RING_CONNECTION_GRACE_MS / 2);
    home.sessionInfoStream.emit([hubSession("online")]);
    await pass(clock, 2 * RING_CONNECTION_GRACE_MS);

    expect(adapter.sessionStatus()).toBe("ok");
    expect(sessionChanges(changes)).toEqual([]);
  });

  it("ignores the session of an asset the live connection does not serve, and every session before it connects", async () => {
    const { clock, adapter, home } = await watching();

    home.sessionInfoStream.emit([hubSession("unknown", "hub-other")]);
    await pass(clock, 2 * RING_CONNECTION_GRACE_MS);
    expect(adapter.sessionStatus()).toBe("ok");
    home.assets = undefined;
    home.sessionInfoStream.emit([hubSession("unknown")]);
    await pass(clock, 2 * RING_CONNECTION_GRACE_MS);

    expect(adapter.sessionStatus()).toBe("ok");
  });

  it("goes back to offline at once when a hub that was back goes offline before its list came", async () => {
    const { clock, client, adapter, home } = await watching();
    await offlinePastGrace(clock, home);
    home.sessionInfoStream.emit([hubSession("online")]);

    home.sessionInfoStream.emit([hubSession("unknown")]);
    home.sendDeviceList([client.contact, client.panel]);

    expect(adapter.sessionStatus()).toBe("unavailable");
  });

  it("after the live connection reopens, waits for an offline hub's list, which the library asks for then", async () => {
    const { clock, client, adapter, home } = await watching();
    await offlinePastGrace(clock, home);

    home.connectedStream.emit(false);
    home.connectedStream.emit(true);
    expect(adapter.sessionStatus()).toBe("unavailable");
    home.sendDeviceList([client.contact, client.panel]);

    expect(adapter.sessionStatus()).toBe("ok");
  });

  it("never reports an offline hub as a stuck connection, which a restart would not mend", async () => {
    let reports = 0;
    const { clock, adapter, home } = await watching(() => {
      reports += 1;
    });

    await offlinePastGrace(clock, home);
    await pass(clock, 2 * RING_CONNECTION_STUCK_MS);

    expect(adapter.sessionStatus()).toBe("unavailable");
    expect(reports).toBe(0);
  });

  it("stops following the hubs' sessions on close", async () => {
    const { clock, adapter, home } = await watching();
    home.sessionInfoStream.emit([hubSession("unknown")]);

    adapter.close();
    await pass(clock, 2 * RING_CONNECTION_GRACE_MS);

    expect(home.sessionInfoStream.listeners).toBe(0);
    expect(adapter.sessionStatus()).toBe("ok");
  });
});

// DRIFT-001-80: each alarm device's room comes from its hub's room list, which the library fetches
// with no limit on its wait and does not type. The adapter bounds the wait, keeps what it knew, and
// logs counts only.
const KITCHEN = "מטבח";
const KITCHEN_ID = 3;

describe("RingApiAdapter reads rooms from each hub's room list", () => {
  function rooms(): Setup & { readonly home: FakeLocation } {
    const setUp = setup();
    const home = setUp.client.locationsList[0];
    if (home === undefined) {
      throw new Error("The fake has no first location.");
    }
    setUp.client.contact.stream.emit({
      ...setUp.client.contact.data,
      roomId: KITCHEN_ID,
    });
    home.roomListAnswers.set(FAKE_HUB, () =>
      Promise.resolve([{ id: KITCHEN_ID, name: KITCHEN }]),
    );
    return { ...setUp, home };
  }

  async function contactOf(setUp: Setup): Promise<RingDevice | undefined> {
    const devices = await driveFakeClock(
      setUp.clock,
      setUp.adapter.devices("loc-1", never()),
    );
    return devices.find((device) => device.device_id === "z-contact");
  }

  function roomLines(lines: readonly string[]): Record<string, unknown>[] {
    return lines
      .filter((line) => line.includes('"ring_rooms_read"'))
      .map((line) => JSON.parse(line) as Record<string, unknown>);
  }

  it("names each alarm device's room exactly as Ring wrote it, and logs counts, never names", async () => {
    const setUp = rooms();
    setUp.home.roomListAnswers.set(FAKE_HUB, () =>
      Promise.resolve([
        { id: KITCHEN_ID, name: KITCHEN },
        { id: "4", name: "Office" },
        { name: "a room with no id" },
        { id: 5, name: "" },
      ]),
    );

    expect(await contactOf(setUp)).toMatchObject({ room: KITCHEN });
    expect(roomLines(setUp.lines)).toEqual([
      expect.objectContaining({
        location_id: "loc-1",
        count: 2,
        listed: 4,
        matched: 1,
        unmatched: 0,
        unanswered: 0,
      }),
    ]);
    const log = setUp.lines.join("\n");
    expect(log).not.toContain(KITCHEN);
    expect(log).not.toContain("Office");
  });

  it("leaves the room out when the list does not name it, or is not a list, and the counts say so", async () => {
    const setUp = rooms();
    setUp.client.contact.stream.emit({
      ...setUp.client.contact.data,
      roomId: 9,
    });
    expect((await contactOf(setUp))?.room).toBeUndefined();

    setUp.home.roomListAnswers.set(FAKE_HUB, () =>
      Promise.resolve({ rooms: [{ id: 9, name: "Hall" }] }),
    );
    expect((await contactOf(setUp))?.room).toBeUndefined();
    expect(roomLines(setUp.lines)).toEqual([
      expect.objectContaining({
        count: 1,
        listed: 1,
        matched: 0,
        unmatched: 1,
      }),
      expect.objectContaining({
        count: 0,
        listed: 0,
        matched: 0,
        unmatched: 1,
      }),
    ]);
  });

  it("waits a bounded time for a hub that never answers: the read ends, Ring stays ok, and the next call is not held", async () => {
    const setUp = rooms();
    setUp.home.roomListAnswers.set(FAKE_HUB, noAnswer);
    const started = setUp.clock.now();

    expect((await contactOf(setUp))?.room).toBeUndefined();
    const waited = setUp.clock.now() - started;
    expect(waited).toBeGreaterThanOrEqual(ROOM_LIST_WAIT_MS);
    expect(waited).toBeLessThan(RING_CALL_TIMEOUT_MS);
    expect(setUp.adapter.sessionStatus()).toBe("ok");
    expect(sessionChanges(setUp.changes)).toEqual([]);

    // The next read is not held behind the unanswered request, and does not ask that hub again.
    const again = setUp.clock.now();
    expect(await contactOf(setUp)).toMatchObject({ device_id: "z-contact" });
    expect(setUp.clock.now() - again).toBeLessThan(ROOM_LIST_WAIT_MS);
    expect(setUp.home.roomListRequests).toEqual([FAKE_HUB]);
    expect(roomLines(setUp.lines).at(-1)).toMatchObject({ unanswered: 1 });
  });

  it("asks a hub that did not answer again once the location's device list changes", async () => {
    const setUp = rooms();
    setUp.home.roomListAnswers.set(FAKE_HUB, noAnswer);
    await contactOf(setUp);
    setUp.home.roomListAnswers.set(FAKE_HUB, () =>
      Promise.resolve([{ id: KITCHEN_ID, name: KITCHEN }]),
    );

    setUp.home.sendDeviceList([
      setUp.client.contact,
      setUp.client.panel,
      motionSensor(),
    ]);
    expect(await contactOf(setUp)).toMatchObject({ room: KITCHEN });
    expect(setUp.home.roomListRequests).toEqual([FAKE_HUB, FAKE_HUB]);
  });

  it("keeps a hub's rooms when a later answer is unreadable or fails, and takes an empty list as no rooms", async () => {
    const setUp = rooms();
    expect(await contactOf(setUp)).toMatchObject({ room: KITCHEN });

    setUp.home.roomListAnswers.set(FAKE_HUB, () =>
      Promise.resolve("not a list"),
    );
    expect(await contactOf(setUp)).toMatchObject({ room: KITCHEN });

    setUp.home.roomListAnswers.set(FAKE_HUB, () => Promise.resolve([]));
    expect((await contactOf(setUp))?.room).toBeUndefined();

    setUp.home.roomListAnswers.set(FAKE_HUB, () =>
      Promise.resolve([{ id: KITCHEN_ID, name: KITCHEN }]),
    );
    expect(await contactOf(setUp)).toMatchObject({ room: KITCHEN });
    setUp.home.roomListAnswers.set(FAKE_HUB, () =>
      Promise.reject(new Error(FAKE_RING_BODY)),
    );
    expect(await contactOf(setUp)).toMatchObject({ room: KITCHEN });
    expect(setUp.adapter.sessionStatus()).toBe("ok");
    expect(setUp.lines.join("\n")).not.toContain(FAKE_RING_BODY);
  });

  it("carries the device's room on its later changes, so a change never drops it", async () => {
    const setUp = rooms();
    expect(await contactOf(setUp)).toMatchObject({ room: KITCHEN });

    setUp.client.contact.stream.emit({
      ...setUp.client.contact.data,
      faulted: true,
    });
    expect(deviceChangesOf(setUp.changes, "z-contact")).toEqual([
      {
        kind: "device",
        device: expect.objectContaining({
          state: { open: true },
          room: KITCHEN,
        }) as unknown,
      },
    ]);
  });
});

describe("RingApiAdapter push", () => {
  it("hands each camera's push to the push watchers with its device and location, until closed", async () => {
    const { clock, client, adapter } = setup();
    const pushes: RingPush[] = [];
    const stop = adapter.watchPush((push) => pushes.push(push));
    await driveFakeClock(clock, adapter.locations(never()));
    const camera = client.locationsList[0]?.cameras[0] as FakeCamera;
    const payload = { android_config: { category: "anything" } };

    camera.onNewNotification.emit(payload);
    expect(pushes).toEqual([
      {
        device_id: "42",
        location_id: "loc-1",
        device_type: "doorbell",
        payload,
      },
    ]);

    stop();
    camera.onNewNotification.emit(payload);
    expect(pushes).toHaveLength(1);

    adapter.watchPush((push) => pushes.push(push));
    adapter.close();
    expect(camera.onNewNotification.listeners).toBe(0);
  });

  // T050's review: a push from a shared location must not leave the home while shared locations
  // are off (FR-036, US8), and the camera's type travels with its push, so the core can rank a
  // person event before it holds the camera (DRIFT-002-19).
  it("hands on pushes only from the locations the account owns, each with its camera's type", async () => {
    const { clock, client, adapter, lines } = setup();
    const pushes: RingPush[] = [];
    adapter.watchPush((push) => pushes.push(push));
    await driveFakeClock(clock, adapter.locations(never()));
    const owned = client.locationsList[0]?.cameras[0] as FakeCamera;
    const shared = client.locationsList[1]?.cameras[0] as FakeCamera;

    shared.onNewNotification.emit({ android_config: { category: "x" } });
    owned.onNewNotification.emit({ android_config: { category: "x" } });

    expect(pushes.map((push) => [push.location_id, push.device_type])).toEqual([
      ["loc-1", "doorbell"],
    ]);
    expect(shared.onNewNotification.listeners).toBe(0);
    expect(lines.join("\n")).toContain("ring_push_shared_location_skipped");
  });

  it("logs a failing push watcher by name only and still calls the next one", async () => {
    const { clock, client, adapter, lines } = setup();
    const heard: string[] = [];
    adapter.watchPush(() => {
      throw new Error("unexpected");
    });
    adapter.watchPush((push) => heard.push(push.device_id));
    await driveFakeClock(clock, adapter.locations(never()));
    const camera = client.locationsList[0]?.cameras[0] as FakeCamera;

    camera.onNewNotification.emit({ secret_text: "Front Door" });
    expect(heard).toEqual(["42"]);
    const failures = lines.filter((line) =>
      line.includes("ring_push_listener_failed"),
    );
    expect(failures).toHaveLength(1);
    expect(lines.join("\n")).not.toContain("Front Door");
  });
});

// T053: Ring's history, for the events a gap lost.
describe("RingApiAdapter camera history", () => {
  const sinceMs = Date.UTC(2026, 10, 19, 8, 0, 0);

  function past(minutes: number): string {
    return new Date(sinceMs + minutes * 60_000).toISOString();
  }

  function eventOf(
    id: string,
    minutes: number,
    kind = "motion",
    person = false,
  ): RingClientCameraEvent {
    return {
      created_at: past(minutes),
      ding_id_str: id,
      kind,
      cv_properties: { person_detected: person ? true : null },
    };
  }

  it("reads the owned cameras' history newer than the time asked, newest first, as the bridge's own entries", async () => {
    const { clock, client, adapter } = setup();
    await driveFakeClock(clock, adapter.locations(never()));
    const camera = client.locationsList[0]?.cameras[0] as FakeCamera;
    camera.history = [
      eventOf("900003", 30, "ding"),
      eventOf("900002", 20, "motion", true),
      eventOf("900001", 10),
      eventOf("900000", -5),
    ];

    const read = await driveFakeClock(
      clock,
      adapter.cameraHistory(sinceMs, never()),
    );

    expect(read.truncated).toBe(false);
    expect(read.entries).toEqual([
      {
        device_id: "42",
        location_id: "loc-1",
        device_type: "doorbell",
        ring_event_id: "900003",
        kind: "ding",
        person: false,
        occurred_at: sinceMs + 30 * 60_000,
        name: expect.any(String) as unknown,
      },
      {
        device_id: "42",
        location_id: "loc-1",
        device_type: "doorbell",
        ring_event_id: "900002",
        kind: "motion",
        person: true,
        occurred_at: sinceMs + 20 * 60_000,
        name: expect.any(String) as unknown,
      },
      expect.objectContaining({
        ring_event_id: "900001",
        kind: "motion",
      }) as unknown,
    ]);
  });

  it("reads a selected shared camera and identifies its household on history and live intake", async () => {
    const { clock, client, adapter } = setup(undefined, undefined, [
      { location_id: "loc-2", camera_id: "42", action: "store_only" },
    ]);
    const pushes: RingPush[] = [];
    adapter.watchPush((push) => pushes.push(push));
    await driveFakeClock(clock, adapter.locations(never()));
    const camera = client.locationsList[1]?.cameras[0] as FakeCamera;
    camera.history = [eventOf("800001", 10)];
    camera.onNewNotification.emit({ android_config: { category: "x" } });
    const read = await driveFakeClock(
      clock,
      adapter.cameraHistory(sinceMs, never()),
    );
    expect(read.entries).toMatchObject([
      { location_id: "loc-2", device_id: "42", ownership: "shared" },
    ]);
    const asked: unknown[] = [];
    const since: HistoryStart = (cameraId, household) => {
      asked.push([cameraId, household]);
      return { from: sinceMs, needed: sinceMs };
    };
    await driveFakeClock(clock, adapter.cameraHistory(since, never()));
    expect(asked).toContainEqual(["42", { location_id: "loc-1" }]);
    expect(asked).toContainEqual([
      "42",
      { location_id: "loc-2", ownership: "shared" },
    ]);
    expect(pushes).toMatchObject([
      { location_id: "loc-2", device_id: "42", ownership: "shared" },
    ]);
  });

  it("never reads a shared location's cameras", async () => {
    const { clock, client, adapter } = setup();
    await driveFakeClock(clock, adapter.locations(never()));
    const shared = client.locationsList[1]?.cameras[0] as FakeCamera;
    shared.history = [eventOf("800001", 10)];

    const read = await driveFakeClock(
      clock,
      adapter.cameraHistory(sinceMs, never()),
    );

    expect(read.entries).toEqual([]);
    expect(shared.pageRequests).toEqual([]);
  });

  it("pages until it reaches the time asked, and says so when it stops short of it", async () => {
    const { clock, client, adapter } = setup();
    await driveFakeClock(clock, adapter.locations(never()));
    const camera = client.locationsList[0]?.cameras[0] as FakeCamera;
    camera.history = Array.from({ length: 120 }, (_, n) =>
      eventOf(String(700000 + n), 1_000 - n),
    );

    const read = await driveFakeClock(
      clock,
      adapter.cameraHistory(sinceMs, never(), { maxPages: 2 }),
    );

    expect(camera.pageRequests).toEqual([undefined, "50"]);
    expect(read.entries).toHaveLength(100);
    expect(read.truncated).toBe(true);
  });

  /** A second camera in the owned household, after the first. */
  function secondCamera(client: FakeRingClient): FakeCamera {
    const camera = new FakeCamera({ ...FAKE_DOORBELL, id: 43 });
    const home = client.locationsList[0];
    if (!home) throw new Error("Expected a household.");
    Object.assign(home, { cameras: [...home.cameras, camera] });
    return camera;
  }

  it("keeps what the other cameras gave when one fails, and names that one", async () => {
    const { clock, client, adapter } = setup();
    const failing = secondCamera(client);
    await driveFakeClock(clock, adapter.locations(never()));
    const camera = client.locationsList[0]?.cameras[0] as FakeCamera;
    camera.history = [eventOf("900001", 10, "ding")];
    failing.getEvents = () => Promise.reject(new Error("Ring said 503."));

    const read = await driveFakeClock(
      clock,
      adapter.cameraHistory(sinceMs, never()),
    );

    expect(read.entries).toMatchObject([{ ring_event_id: "900001" }]);
    expect(read).toMatchObject({
      truncated: true,
      completeCameras: ["42"],
      incompleteCameras: ["43"],
    });
  });

  it("keeps the pages it read before a camera failed", async () => {
    const { clock, client, adapter } = setup();
    await driveFakeClock(clock, adapter.locations(never()));
    const camera = client.locationsList[0]?.cameras[0] as FakeCamera;
    camera.history = Array.from({ length: 80 }, (_, n) =>
      eventOf(String(700000 + n), 1_000 - n),
    );
    const getEvents = camera.getEvents.bind(camera);
    camera.getEvents = (options) =>
      options?.pagination_key === undefined
        ? getEvents(options)
        : Promise.reject(new Error("Ring said 503."));

    const read = await driveFakeClock(
      clock,
      adapter.cameraHistory(sinceMs, never()),
    );

    expect(read.entries).toHaveLength(50);
    expect(read.incompleteCameras).toEqual(["42"]);
  });

  it("throws when no camera could be read, and when the caller gave up", async () => {
    const { clock, client, adapter } = setup();
    await driveFakeClock(clock, adapter.locations(never()));
    const camera = client.locationsList[0]?.cameras[0] as FakeCamera;
    camera.getEvents = () => Promise.reject(new Error("Ring said 503."));
    await failureOf(clock, adapter.cameraHistory(sinceMs, never()));
    await expect(
      driveFakeClock(
        clock,
        adapter.cameraHistory(
          sinceMs,
          AbortSignal.abort(new Error("Stopped.")),
        ),
      ),
    ).rejects.toThrow("Stopped.");
  });

  /** Ring's pages by key: how many events each has, and the key it names next. */
  async function pagesRead(
    pages: Readonly<
      Record<string, { events: RingClientCameraEvent[]; next: string }>
    >,
  ) {
    const { clock, client, adapter } = setup();
    await driveFakeClock(clock, adapter.locations(never()));
    const camera = client.locationsList[0]?.cameras[0] as FakeCamera;
    const asked: string[] = [];
    camera.getEvents = (options) => {
      const key = options?.pagination_key ?? "first";
      asked.push(key);
      const page = pages[key] ?? { events: [], next: String(asked.length) };
      return Promise.resolve({
        events: page.events,
        meta: { pagination_key: page.next },
      });
    };
    const read = await driveFakeClock(
      clock,
      adapter.cameraHistory(sinceMs, never()),
    );
    return { asked, read };
  }

  describe("a part of the history that is read only if Ring gives it", () => {
    const damaged = { ...eventOf("damaged", 0), created_at: "no time" };
    /** Reads what is newer than minute 0, and back to minute -60 if Ring gives it. */
    async function readWith(
      firstPage: readonly RingClientCameraEvent[],
      next: "fails" | "never ends" | "ends",
    ) {
      const { clock, client, adapter } = setup();
      await driveFakeClock(clock, adapter.locations(never()));
      const camera = client.locationsList[0]?.cameras[0] as FakeCamera;
      let page = 0;
      camera.getEvents = () => {
        page += 1;
        if (page > 1 && next === "fails")
          return Promise.reject(new Error("Ring said 503."));
        const events = page === 1 ? firstPage : [eventOf("older", -30)];
        const key = next === "ends" && page > 1 ? "" : String(page);
        return Promise.resolve({ events, meta: { pagination_key: key } });
      };
      const wanted = { from: sinceMs - 60 * 60_000, needed: sinceMs };
      const read = await driveFakeClock(
        clock,
        adapter.cameraHistory(() => wanted, never()),
      );
      return {
        canMoveOn: read.completeCameras.includes("42"),
        isMissed: read.incompleteCameras?.includes("42"),
        ids: read.entries.map((entry) => entry.ring_event_id),
      };
    }
    const press = eventOf("press", 40, "ding");
    const older = eventOf("older", -20);
    const later = eventOf("later", 30, "ding");

    it.each<[string, RingClientCameraEvent[], Parameters<typeof readWith>[1]]>([
      ["fails", [press, older], "fails"],
      ["does not end", [press, older], "never ends"],
      ["has a damaged entry", [press, older, damaged], "ends"],
      ["is out of order", [press, older, eventOf("o", -10)], "fails"],
    ])("misses nothing when it %s", async (_what, page, next) => {
      const read = await readWith(page, next);
      expect(read).toMatchObject({ canMoveOn: true, isMissed: false });
      expect(read.ids).toEqual(expect.arrayContaining(["press", "older"]));
    });

    it.each<
      [string, boolean, RingClientCameraEvent[], Parameters<typeof readWith>[1]]
    >([
      ["a needed page fails", false, [press], "fails"],
      ["a needed entry is damaged", true, [press, damaged, older], "ends"],
      ["a page fails after a late one", true, [press, older, later], "fails"],
      [
        "no end comes after a late one",
        true,
        [press, older, later],
        "never ends",
      ],
      [
        "one before a late one is damaged",
        true,
        [press, older, damaged, later],
        "ends",
      ],
    ])(
      "says that something may be missing when %s, and that the place may move: %s",
      async (_what, canMoveOn, page, next) => {
        const read = await readWith(page, next);
        expect(read).toMatchObject({ canMoveOn, isMissed: true });
        expect(read.ids).toContain("press");
      },
    );
  });

  it("finds a press after an older event, on the same page and on the next one", async () => {
    const { asked, read } = await pagesRead({
      first: {
        events: [
          eventOf("900003", 40, "ding"),
          eventOf("900001", -20),
          eventOf("900002", 30, "ding"),
        ],
        next: "b",
      },
      b: { events: [eventOf("900004", 20, "ding")], next: "" },
    });
    expect(read.entries.map((entry) => entry.ring_event_id)).toEqual([
      "900003",
      "900002",
      "900004",
    ]);
    expect(read.completeCameras).toEqual(["42"]);
    expect(asked).toHaveLength(2);
  });

  it("reads on when a page is newer than the one before it", async () => {
    const { asked, read } = await pagesRead({
      first: { events: [eventOf("1", 30), eventOf("2", 20)], next: "b" },
      b: { events: [eventOf("3", 40), eventOf("4", -20)], next: "c" },
      c: { events: [eventOf("5", 35, "ding")], next: "" },
    });
    expect(asked).toHaveLength(3);
    expect(read.entries.map((entry) => entry.ring_event_id)).toContain("5");
  });

  it("reads on to the end once a page was out of order", async () => {
    const { asked, read } = await pagesRead({
      first: { events: [eventOf("1", 20), eventOf("2", 30)], next: "b" },
      b: { events: [eventOf("3", -1)], next: "c" },
      c: { events: [eventOf("4", 15, "ding")], next: "" },
    });
    expect(asked).toHaveLength(3);
    expect(read.entries.map((entry) => entry.ring_event_id)).toContain("4");
    expect(read.truncated).toBe(false);
  });

  it("does not call a camera complete when the pages after a disorder do not end", async () => {
    const pages = Object.fromEntries(
      Array.from({ length: 40 }, (_, n) => [
        n === 0 ? "first" : String(n),
        {
          events:
            n === 0
              ? [eventOf("1", 20), eventOf("2", 30)]
              : [eventOf(String(n + 2), -n)],
          next: String(n + 1),
        },
      ]),
    );
    const { read } = await pagesRead(pages);
    expect(read.truncated).toBe(true);
    expect(read.entries.map((entry) => entry.ring_event_id)).toEqual(
      expect.arrayContaining(["1", "2"]),
    );
  });

  it("stops at the first older event when the page runs from new to old", async () => {
    const { asked, read } = await pagesRead({
      first: {
        events: [eventOf("900001", 30), eventOf("900002", -20)],
        next: "b",
      },
    });
    expect(asked).toHaveLength(1);
    expect(read.entries).toHaveLength(1);
    expect(read.truncated).toBe(false);
  });

  it("finds a press behind an empty page", async () => {
    const { read } = await pagesRead({
      first: { events: [], next: "b" },
      b: { events: [eventOf("900001", 30, "ding")], next: "" },
    });
    expect(read.entries).toMatchObject([{ ring_event_id: "900001" }]);
    expect(read.truncated).toBe(false);
  });

  it.each([
    ["three empty pages in a row", {}, 3],
    [
      "an empty page that names itself",
      { first: { events: [], next: "b" }, b: { events: [], next: "b" } },
      2,
    ],
  ])(
    "takes %s for the end, so that a quiet camera is not incomplete for ever",
    async (_title, pages, count) => {
      const { asked, read } = await pagesRead(pages);
      expect(asked).toHaveLength(count);
      expect(read).toMatchObject({ truncated: false, completeCameras: ["42"] });
    },
  );

  it("keeps a unit of Ring's text out of its entries other than the id, and leaves out an event it cannot read", async () => {
    const { clock, client, adapter } = setup();
    await driveFakeClock(clock, adapter.locations(never()));
    const camera = client.locationsList[0]?.cameras[0] as FakeCamera;
    camera.history = [
      eventOf("900010", 10, "something_new"),
      { created_at: "not a time", ding_id_str: "900011", kind: "motion" },
      { created_at: past(11), ding_id_str: "", kind: "motion" },
    ];

    const read = await driveFakeClock(
      clock,
      adapter.cameraHistory(sinceMs, never()),
    );

    expect(read.entries).toEqual([
      expect.objectContaining({
        ring_event_id: "900010",
        kind: "other",
      }) as unknown,
    ]);
  });
});
