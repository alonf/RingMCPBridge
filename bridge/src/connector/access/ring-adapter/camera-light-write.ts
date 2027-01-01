import https from "node:https";
import { z } from "zod";

const session = z.object({ hid: z.uuid() });

/** ring-client-api's setLight retries lost replies and 504s. Use the same Ring operation
 * on a fresh HTTPS connection, with no redirects or retries. Credentials stay at home. */
export function cameraLightWriter(auth: {
  access_token: string;
  refresh_token: string;
}) {
  const { hid } = session.parse(
    JSON.parse(Buffer.from(auth.refresh_token, "base64").toString("utf8")),
  );
  return (id: number, on: boolean, signal: AbortSignal): Promise<boolean> => {
    signal.throwIfAborted();
    if (!Number.isSafeInteger(id) || id < 0) return Promise.resolve(false);
    return new Promise((resolve, reject) => {
      const req = https.request(
        {
          hostname: "api.ring.com",
          method: "PUT",
          agent: false,
          signal,
          path:
            "/clients_api/doorbots/" +
            String(id) +
            "/floodlight_light_" +
            (on ? "on" : "off"),
          headers: {
            authorization: "Bearer " + auth.access_token,
            hardware_id: hid,
            "user-agent": "android:com.ringapp",
          },
        },
        (response) => {
          response.on("error", reject);
          response.resume();
          const status = response.statusCode;
          if (status === 200 || status === 204) resolve(true);
          else if (
            status === 400 ||
            status === 401 ||
            status === 403 ||
            status === 404
          )
            resolve(false);
          else
            reject(
              Object.assign(
                new Error("Ring did not confirm the camera light change."),
                { response: { status } },
              ),
            );
        },
      );
      req.on("error", reject);
      req.end();
    });
  };
}
