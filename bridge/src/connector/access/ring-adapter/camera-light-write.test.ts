import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { expect, it, vi } from "vitest";
import { cameraLightWriter } from "./camera-light-write.ts";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("node:https", () => ({ default: { request } }));

it.each([200, 204, 403, 429, 302, 504, "disconnect"] as const)(
  "sends exactly one light request when the transport reports %s",
  async (status) => {
    request.mockReset();
    request.mockImplementationOnce(
      (_options: object, reply: (response: EventEmitter) => void) => {
        const socket = new EventEmitter();
        return Object.assign(socket, {
          end() {
            if (status === "disconnect")
              socket.emit("error", new Error("lost reply"));
            else
              reply(
                Object.assign(new EventEmitter(), {
                  statusCode: status,
                  resume: () => undefined,
                }),
              );
          },
        });
      },
    );
    const hid = randomUUID();
    const write = cameraLightWriter({
      access_token: "simulated",
      refresh_token: Buffer.from(JSON.stringify({ hid })).toString("base64"),
    });
    const result = write(17, false, new AbortController().signal);
    if (status === 200 || status === 204)
      await expect(result).resolves.toBe(true);
    else if (status === 403) await expect(result).resolves.toBe(false);
    else if (status === 429)
      await expect(result).rejects.toMatchObject({ response: { status: 429 } });
    else await expect(result).rejects.toThrow();
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "PUT",
        hostname: "api.ring.com",
        agent: false,
        path: "/clients_api/doorbots/17/floodlight_light_off",
        headers: {
          "user-agent": "android:com.ringapp",
          hardware_id: hid,
          authorization: "Bearer simulated",
        },
      }),
      expect.any(Function),
    );
  },
);
