import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import type { MediaItem } from "../../src/core/access/media/index.ts";
import { ReadLimit } from "../../src/core/clients/mcp-endpoint/index.ts";
import { mediaDownload } from "../../src/core/clients/web/index.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";

// D02. Exercise the common handler after authentication with stand-in item bytes.
it.each([
  [0, 0],
  [1, 0],
  [1, 1],
  [1, 9],
] as const)(
  "counts %i owner views and %i seeks against the receiver allowance",
  async (views, seeks) => {
    const perHour = 600;
    const clock = new FakeClock(Date.UTC(2026, 11, 1));
    const limit = new ReadLimit(perHour, clock);
    const item: MediaItem = {
      id: randomUUID(),
      kind: "clip",
      hasSound: false,
      capturedAt: clock.now(),
      expiresAt: clock.now() + 300000,
      householdId: "fixture",
      cameraId: "camera",
      eventId: "event",
      source: "event",
      status: "ready",
      length: 32,
    };
    const url =
      "https://core.test/media/items/" + item.id + "?grant=" + "a".repeat(43);
    async function get(
      operation: "fetch" | "owner_playback",
      receiver: string,
      range?: string,
    ) {
      const headers = new Headers({ authorization: "Bearer fixture" });
      if (range) headers.set("range", range);
      const response = await mediaDownload(
        new Request(url, { headers }),
        {
          authorize: () => Promise.resolve(item),
          read: (_item, _receiver, _grant, _start, length) =>
            Promise.resolve(new Uint8Array(length)),
          auditFetch: () => Promise.resolve(),
        },
        {
          checkAccessToken: () =>
            Promise.resolve({
              kind: "valid" as const,
              clientId: "registration",
              listedClientId: receiver,
              subject: "owner",
              scopes: ["media"],
              expiresAt: 4102444800,
            }),
        },
        limit,
        undefined,
        undefined,
        operation,
      );
      const body = await response.arrayBuffer();
      if (response.ok) expect(body.byteLength).toBe(range ? 1 : item.length);
      return response;
    }
    if (views) expect((await get("owner_playback", "first")).status).toBe(200);
    for (let offset = 1; offset <= seeks; offset++) {
      const position = String(offset);
      expect(
        (
          await get(
            "owner_playback",
            "first",
            "bytes=" + position + "-" + position,
          )
        ).status,
      ).toBe(206);
    }
    const remaining = perHour - views - seeks;
    for (let request = 0; request < remaining; request++) {
      expect((await get("fetch", "first")).status).toBe(200);
    }
    const refused = await get("fetch", "first");
    expect(refused.status).toBe(429);
    expect(refused.headers.get("retry-after")).toBe("3600");
    expect((await get("fetch", "second")).status).toBe(200);
  },
);
