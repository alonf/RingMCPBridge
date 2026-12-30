// Ring as a doorbell press reaches the bridge (iteration 005, D01): the community push and camera
// history, the signed callback of the official integration, and its recording history. All of them
// show the same recordings, on the fake clock. The rows are made up; their shapes follow the
// readers the bridge already has.
import { createHmac } from "node:crypto";
import { z } from "zod";
import { historyEntry } from "../../src/connector/access/ring-adapter/ring-mapping.ts";
import type {
  HistoryStart,
  RingHistoryPort,
  RingPush,
  RingPushPort,
} from "../../src/connector/access/ring-adapter/index.ts";
import type { Clock } from "../../src/utilities/clock/index.ts";

const OFFICIAL_API = "https://api.amazonvision.com/v1";
const DEVICE_PATH = /^\/v1\/devices\/([^/]+)$/;
const HISTORY_PATH = /^\/v1\/history\/devices\/([^/]+)\/events$/;
const CAPABILITIES_PATH = /^\/v1\/devices\/[^/]+\/capabilities$/;
const CLIP_PATH = /^\/v1\/devices\/[^/]+\/media\/video\/download$/;
const HISTORY_PAGE_SIZE = 50;

/** A doorbell at Ring: its community ids and, for a paired one, its official ids. */
export interface CloudDoorbell {
  readonly locationId: string;
  readonly deviceId: string;
  readonly name: string;
  readonly official?: {
    readonly accountId: string;
    readonly deviceId: string;
    readonly householdId: string;
  };
}

/** A press and its recording. The recording starts before the press, because of pre-roll video. */
export interface CloudPress {
  readonly doorbell: CloudDoorbell;
  readonly pressedAt: number;
  readonly startedAt: number;
  readonly endedAt: number;
  /** When both histories first list it. */
  readonly listedAt: number;
  /** Ring's id in the push and the community history. */
  readonly communityId: string;
  /** Ring's id in the signed callback, and its different id in the official history. */
  readonly callbackId: string;
  readonly recordingId: string;
  /** The community history gives the id only as `event_id`, not as `ding_id_str`. */
  readonly eventIdOnly: boolean;
}

/** A signed callback, as Ring posts it. */
export interface SignedCallback {
  readonly signature: string;
  readonly body: string;
}

/** Ring's side of the doorbells. */
export class SimulatedRingCloud implements RingPushPort, RingHistoryPort {
  readonly #clock: Clock;
  readonly #doorbells: readonly CloudDoorbell[];
  readonly #signingKey: string;
  readonly #presses: CloudPress[] = [];
  readonly #listeners = new Set<(push: RingPush) => void>();
  /** How many times each history was read. */
  readonly reads = { community: 0, official: 0 };
  /** How long the official API takes to answer each kind of request. */
  readonly answersAfterMs = { household: 0, history: 0 };
  /** With a size, the official history has pages of it, an empty one first, oldest recording first. */
  pageSize: number | undefined;
  /** The video that every clip request gets; none: Ring has no clip. */
  clip: Uint8Array<ArrayBuffer> | undefined;

  constructor(
    clock: Clock,
    doorbells: readonly CloudDoorbell[],
    signingKey: string,
  ) {
    this.#clock = clock;
    this.#doorbells = doorbells;
    this.#signingKey = signingKey;
  }

  watchPush(listener: (push: RingPush) => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /** Someone presses the doorbell now. The community push goes out at once, unless it is lost. */
  press(
    doorbell: CloudDoorbell,
    options: {
      readonly listedAfterMs?: number;
      readonly pushLost?: boolean;
      readonly eventIdOnly?: boolean;
    } = {},
  ): CloudPress {
    const pressedAt = this.#clock.now();
    const endedAt = pressedAt + 25_000;
    const number = String(this.#presses.length + 1);
    const press: CloudPress = {
      doorbell,
      pressedAt,
      startedAt: pressedAt - 4_000,
      endedAt,
      listedAt: endedAt + (options.listedAfterMs ?? 0),
      communityId: "900000" + number,
      callbackId: "callback-" + number,
      recordingId: "recording-" + number,
      eventIdOnly: options.eventIdOnly ?? false,
    };
    this.#presses.push(press);
    if (options.pushLost !== true) this.#push(press);
    return press;
  }

  /** The signed callback for a press on a paired doorbell. The test decides when it arrives. */
  callback(press: CloudPress): SignedCallback {
    const official = press.doorbell.official;
    if (!official) throw new Error("Only a paired doorbell has a callback.");
    const body = JSON.stringify({
      meta: {
        version: "1.1",
        account_id: official.accountId,
        request_id: "request-" + press.callbackId,
      },
      data: {
        type: "button_press",
        id: press.callbackId,
        attributes: {
          source_type: "devices",
          source: official.deviceId,
          timestamp: press.pressedAt,
        },
      },
    });
    const digest = createHmac("sha256", this.#signingKey).update(body);
    return { body, signature: "sha256=" + digest.digest("hex") };
  }

  cameraHistory(
    since: number | HistoryStart,
  ): ReturnType<RingHistoryPort["cameraHistory"]> {
    this.reads.community += 1;
    // Like the real adapter, it asks for every camera, also one without a press.
    const starts = new Map(
      this.#doorbells.map(({ deviceId, locationId }) => [
        deviceId,
        typeof since === "number"
          ? since
          : since(deviceId, { location_id: locationId }).from,
      ]),
    );
    const entries = this.#listed().flatMap((press) => {
      const { deviceId, locationId, name } = press.doorbell;
      if (press.pressedAt <= (starts.get(deviceId) ?? 0)) return [];
      const row = {
        created_at: new Date(press.pressedAt).toISOString(),
        kind: "ding",
        ...(press.eventIdOnly
          ? { event_id: press.communityId }
          : { ding_id_str: press.communityId }),
      };
      const entry = historyEntry(
        row,
        {
          id: Number(deviceId),
          name,
          isDoorbot: true,
          hasBattery: false,
          batteryLevel: null,
          hasLowBattery: false,
          isOffline: false,
        },
        locationId,
      );
      return entry === undefined ? [] : [entry];
    });
    return Promise.resolve({
      entries: entries.reverse(),
      truncated: false,
      completeCameras: this.#doorbells.map((d) => d.deviceId),
    });
  }

  /** The official API, in place of `fetch`. */
  readonly fetch = async (
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (!url.href.startsWith(OFFICIAL_API))
      throw new Error("The test reached an address it does not simulate.");
    if (!new Headers(init?.headers).get("authorization"))
      return new Response(null, { status: 401 });
    // A cancelled request ends at once, as a real one does.
    const signal = init?.signal ?? undefined;
    const device = DEVICE_PATH.exec(url.pathname)?.[1];
    if (device !== undefined) {
      await this.#clock.sleep(this.answersAfterMs.household, signal);
      return this.#device(device);
    }
    const history = HISTORY_PATH.exec(url.pathname)?.[1];
    if (history !== undefined) {
      await this.#clock.sleep(this.answersAfterMs.history, signal);
      return this.#recordings(history, url);
    }
    if (CAPABILITIES_PATH.test(url.pathname))
      return Response.json({ data: { attributes: {} } });
    if (CLIP_PATH.test(url.pathname) && this.clip) {
      const body = z
        .object({ timestamp: z.number() })
        .parse(JSON.parse(z.string().parse(init?.body)));
      return new Response(this.clip, {
        headers: {
          "content-type": "video/mp4",
          "x-media-timestamp": String(body.timestamp),
        },
      });
    }
    return new Response(null, { status: 404 });
  };

  #listed(): CloudPress[] {
    return this.#presses.filter((p) => p.listedAt <= this.#clock.now());
  }

  #push(press: CloudPress): void {
    const { deviceId, locationId, name } = press.doorbell;
    const push: RingPush = {
      device_id: deviceId,
      location_id: locationId,
      device_type: "doorbell",
      payload: {
        version: "2.0.0",
        android_config: {
          category: "com.ring.pn.live-event.ding",
          body: "There is someone at your door",
        },
        analytics: {
          triggered_at: press.pressedAt,
          referring_item_id: press.communityId,
        },
        data: {
          device: { id: Number(deviceId), kind: "doorbell_v4", name },
          event: {
            ding: {
              id: press.communityId,
              created_at: new Date(press.pressedAt).toISOString(),
              subtype: "ding",
            },
          },
          location: { id: locationId },
        },
      },
    };
    for (const listener of this.#listeners) listener(push);
  }

  #device(id: string): Response {
    const official = this.#doorbells.find((d) => d.official?.deviceId === id);
    if (!official?.official) return new Response(null, { status: 404 });
    return Response.json({
      data: {
        type: "devices",
        id,
        relationships: {
          location: { data: { id: official.official.householdId } },
        },
      },
    });
  }

  #recordings(id: string, url: URL): Response {
    this.reads.official += 1;
    const types = url.searchParams.get("event_types")?.split(",");
    const data = this.#listed()
      .filter((p) => p.doorbell.official?.deviceId === id)
      .filter(() => types === undefined || types.includes("ding"))
      .reverse()
      .map((press) => ({
        type: "history-events",
        id: press.recordingId,
        attributes: {
          event_type: "ding",
          start: press.startedAt,
          end: press.endedAt,
        },
        relationships: { source: { data: { type: "devices", id } } },
      }));
    if (this.pageSize === undefined)
      return Response.json({ data: data.slice(0, HISTORY_PAGE_SIZE) });
    const page = Number(url.searchParams.get("page") ?? 0);
    const from = (page - 1) * this.pageSize;
    const next = new URL(url);
    next.searchParams.set("page", String(page + 1));
    const isLast = page * this.pageSize >= data.length;
    return Response.json({
      data: page === 0 ? [] : data.reverse().slice(from, from + this.pageSize),
      links: { next: isLast ? null : next.href },
    });
  }
}
