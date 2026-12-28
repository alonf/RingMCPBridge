import { randomUUID } from "node:crypto";
import { z } from "zod";
import { downloadSnapshot, SnapshotError } from "./snapshot.ts";
import {
  CALLBACK_MEDIA_DELAY_MS,
  type MediaSelection,
  downloadEventWindow,
  EventProbeError,
  PROBE_MS,
  probeEventMedia,
} from "./event-media.ts";
import { RingAdapterError } from "../ring-adapter/index.ts";
import type { RingCallGate, RingCallPriority } from "../ring-adapter/index.ts";
import type { RecordingCallback } from "./camera-callback.ts";
import { readRecordings } from "./recording-history.ts";

const API = "https://api.amazonvision.com/v1";
const INTEGRATION = API + "/accounts/me/app-integrations";
const tokenResponse = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1).optional(),
  expires_in: z.number().positive(),
});
const profile = z.object({
  data: z.object({
    id: z.string().min(1),
    attributes: z.object({ email: z.email() }),
  }),
});
const inventory = z.object({
  links: z.object({ next: z.string().nullish() }).optional(),
  data: z.array(
    z.object({
      id: z.string(),
      attributes: z.object({ name: z.string().optional() }).optional(),
      relationships: z
        .object({
          location: z
            .object({ data: z.object({ id: z.string().min(1) }).nullish() })
            .optional(),
        })
        .optional(),
    }),
  ),
});

const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_SERVER_ERROR_MIN = 500;
const TIMEOUT_MS = 8_000;
/** A history read ends sooner, so that it never makes a signed callback miss its 4 seconds. */
const BACKGROUND_TIMEOUT_MS = 2_500;
const UNCANCELLED = new AbortController().signal;

const saysRingIsFailing = ({ status }: Response) =>
  status === HTTP_TOO_MANY_REQUESTS || status >= HTTP_SERVER_ERROR_MIN;

/** Ring's official API. With a gate, every request waits its turn there (FR-026, K15). */
export function ringClient(
  clientId: string,
  secret: string,
  send: typeof fetch = fetch,
  gate?: Pick<RingCallGate, "call">,
) {
  const hardware = randomUUID();
  function ringRequest(
    url: string,
    init: RequestInit,
    priority: RingCallPriority = "normal",
  ): Promise<Response> {
    if (!gate) return sendNow(url, init, TIMEOUT_MS);
    const signal = init.signal ?? UNCANCELLED;
    const timeoutMs =
      priority === "background" ? BACKGROUND_TIMEOUT_MS : TIMEOUT_MS;
    return gate.call(
      signal,
      () =>
        sendNow(url, init, timeoutMs).catch((error: unknown) => {
          signal.throwIfAborted();
          throw new RingAdapterError(
            "ring_unavailable",
            "Ring's official API did not answer.",
            { cause: error },
          );
        }),
      { priority, isFailure: saysRingIsFailing },
    );
  }
  async function sendNow(url: string, init: RequestInit, timeoutMs: number) {
    const headers = new Headers(init.headers);
    headers.set("User-Agent", "RingBridgePilot/1.0");
    headers.set("Hardware_Id", hardware);
    return send(url, {
      ...init,
      headers,
      redirect: "manual",
      signal: init.signal
        ? AbortSignal.any([init.signal, AbortSignal.timeout(timeoutMs)])
        : AbortSignal.timeout(timeoutMs),
    });
  }
  async function request(url: string, init: RequestInit) {
    const response = await ringRequest(url, init);
    if (!response.ok)
      throw new Error("Ring request failed (" + String(response.status) + ")");
    return response;
  }
  const auth = (token: string) => ({ authorization: "Bearer " + token });
  async function devices(token: string) {
    const result = await request(API + "/devices", { headers: auth(token) });
    return inventory.parse(await result.json());
  }
  async function currentCameraHousehold(
    token: string,
    deviceId: string,
    signal?: AbortSignal,
    priority?: RingCallPriority,
  ) {
    const result = await ringRequest(
      API + "/devices/" + encodeURIComponent(deviceId),
      { headers: auth(token), ...(signal && { signal }) },
      priority,
    );
    if (result.status === 403 || result.status === 404) return undefined;
    if (!result.ok)
      throw new EventProbeError("Ring camera lookup temporarily unavailable.");
    const { data } = z
      .object({
        data: z.object({
          type: z.literal("devices"),
          id: z.string(),
          relationships: z.object({
            location: z.object({ data: z.object({ id: z.string().min(1) }) }),
          }),
        }),
      })
      .parse(await result.json());
    return data.id === deviceId
      ? data.relationships.location.data.id
      : undefined;
  }
  async function eventCamera(
    token: string,
    camera: { name: string } | { id: string },
  ) {
    if ("id" in camera) {
      const householdId = await currentCameraHousehold(token, camera.id);
      if (!householdId)
        throw new EventProbeError(
          "The camera is unavailable to the linked account.",
        );
      return { deviceId: camera.id, householdId };
    }
    const page = await devices(token);
    const matches = page.data.filter(
      (device) => device.attributes?.name === camera.name,
    );
    const [device] = matches;
    if (
      page.links?.next ||
      matches.length !== 1 ||
      !device?.relationships?.location?.data?.id
    )
      throw new EventProbeError(
        "A single shared camera and its household must be identifiable in the inventory.",
      );
    return {
      deviceId: device.id,
      householdId: device.relationships.location.data.id,
    };
  }
  return {
    eventCamera,
    currentCameraHousehold,
    recordings(
      token: string,
      deviceId: string,
      kind: RecordingCallback["kind"],
      since: number,
      signal: AbortSignal,
    ) {
      const init = { headers: auth(token), signal };
      return readRecordings({ api: API, deviceId, kind, since }, (url) =>
        ringRequest(url, init, "background"),
      );
    },
    async callbackMedia(
      token: string,
      camera: { deviceId: string; householdId: string },
      receipt: Pick<RecordingCallback, "time" | "eventId" | "components">,
      linkedAt: number,
      now: number,
      retryToken?: (attempt: number) => Promise<string | undefined>,
      selection?: MediaSelection,
    ) {
      if (
        receipt.time < linkedAt ||
        now < receipt.time + CALLBACK_MEDIA_DELAY_MS
      )
        throw new EventProbeError(
          "The recording window must follow linking and finish processing first.",
        );
      async function headersFor(token: string) {
        const current = await currentCameraHousehold(
          token,
          camera.deviceId,
          selection?.signal,
        );
        if (camera.householdId !== current)
          throw new EventProbeError(
            "The camera household changed during the recording watch.",
          );
        return { ...auth(token), "content-type": "application/json" };
      }
      return downloadEventWindow(
        {
          ...camera,
          eventId: receipt.eventId,
          start: receipt.time,
          end: receipt.time + PROBE_MS,
        },
        receipt.components,
        API,
        await headersFor(token),
        now,
        (url, init) =>
          ringRequest(url, {
            ...init,
            ...(selection && { signal: selection.signal }),
          }),
        send,
        retryToken &&
          (async (attempt) => {
            const fresh = await retryToken(attempt);
            return fresh ? headersFor(fresh) : undefined;
          }),
        selection,
      );
    },
    async refresh(refreshToken: string) {
      const body = new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: clientId,
        client_secret: secret,
      });
      // A signed callback may be waiting for the new token.
      const result = await ringRequest(
        "https://oauth.ring.com/oauth/token",
        { method: "POST", body },
        "live",
      );
      if (!result.ok) {
        const error = z
          .object({ error: z.literal("invalid_grant") })
          .safeParse(await result.json().catch(() => null));
        if ((result.status === 400 || result.status === 401) && error.success)
          throw new InvalidRingGrant();
        throw new Error("Ring token renewal temporarily unavailable.");
      }
      return tokenResponse.parse(await result.json());
    },
    async exchange(code: string) {
      const body = new URLSearchParams({
        grant_type: "authorization_code",
        client_id: clientId,
        client_secret: secret,
        code,
      });
      const result = await request("https://oauth.ring.com/oauth/token", {
        method: "POST",
        body,
      });
      return tokenResponse.parse(await result.json());
    },
    async identity(token: string) {
      return profile.parse(
        await (
          await request(API + "/users/me", { headers: auth(token) })
        ).json(),
      ).data;
    },
    async activate(
      token: string,
      method: "POST" | "PATCH",
      identifier: string,
      nonce: string,
    ) {
      const fields = method === "POST" ? { nonce } : { status: "completed" };
      await request(INTEGRATION, {
        method,
        headers: { ...auth(token), "content-type": "application/json" },
        body: JSON.stringify({ ...fields, account_identifier: identifier }),
      });
    },
    async devices(token: string) {
      return (await devices(token)).data.map(
        (device) => device.attributes?.name ?? device.id,
      );
    },
    async snapshot(token: string, name: string, end: number, linkedAt: number) {
      const matches = (await devices(token)).data.filter(
        (device) => device.attributes?.name === name,
      );
      const [device] = matches;
      if (!device || matches.length !== 1)
        throw new SnapshotError(
          "Expected one shared device with the configured name.",
        );
      return downloadSnapshot(
        API + "/devices/" + encodeURIComponent(device.id),
        ringRequest,
        token,
        send,
        end,
        linkedAt,
      );
    },
    async eventMedia(
      token: string,
      name: string,
      kind: "ding" | "motion",
      linkedAt: number,
      now: number,
      eventId?: string,
    ) {
      const camera = await eventCamera(token, { name });
      return probeEventMedia(
        API,
        camera.deviceId,
        camera.householdId,
        kind,
        linkedAt,
        now,
        eventId,
        token,
        ringRequest,
        send,
      );
    },
  };
}

export class InvalidRingGrant extends Error {}
