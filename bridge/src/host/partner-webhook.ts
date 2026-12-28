import { getRequestListener } from "@hono/node-server";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  OFFICIAL_CALL_LIMITS,
  RingCallGate,
} from "../connector/access/ring-adapter/call-limits.ts";
import { pilotApp } from "../connector/access/ring-partner/app.ts";
import { pairedHistory } from "../connector/access/ring-partner/paired-history.ts";
import { partnerOperations } from "./partner-operations.ts";
import { ringClient } from "../connector/access/ring-partner/client.ts";
import { CALLBACK_MEDIA_DELAY_MS } from "../connector/access/ring-partner/event-media.ts";
import type { HomeMediaSource } from "../connector/clients/core-link/index.ts";
import { PilotLinks } from "../connector/access/ring-partner/links.ts";
import { partnerConfig } from "../connector/access/ring-partner/index.ts";
import type { Ingest } from "../connector/managers/ingest/index.ts";
import type { Clock } from "../utilities/clock/index.ts";
import type { Logger } from "../utilities/logging/index.ts";

/** How long a signed callback may take before the home answers 503 (K15) [P]. */
const CALLBACK_DEADLINE_MS = 4_000;

export async function readPartnerConfig(path: string) {
  try {
    return partnerConfig.parse(JSON.parse(await readFile(path, "utf8")));
  } catch {
    throw new Error(
      "Cannot read the private Ring partner configuration or its camera pairings.",
    );
  }
}

export async function startPartnerWebhook(
  config: ReturnType<typeof partnerConfig.parse>,
  dataDir: string,
  ingest: Ingest,
  clock: Clock,
  logger: Logger,
  send?: typeof fetch,
  gate: Pick<RingCallGate, "call"> = new RingCallGate(
    clock,
    OFFICIAL_CALL_LIMITS,
  ),
) {
  const fileId = createHash("sha256")
    .update(config.clientId)
    .digest("hex")
    .slice(0, 16);
  const store = new PilotLinks(
    join(dataDir, "ring-pilot-links-" + fileId + ".sqlite"),
    config.clientId,
    config.clientSecret,
  );
  const ring = ringClient(config.clientId, config.clientSecret, send, gate);
  // Ring stops waiting for an answer after 5 seconds and sends the callback again later.
  const inTime = async (work: (signal: AbortSignal) => Promise<void>) => {
    const late = new AbortController();
    const expired = new Promise<never>((_resolve, reject) => {
      late.signal.addEventListener("abort", () => {
        reject(late.signal.reason as Error);
      });
    });
    const cancel = clock.schedule(CALLBACK_DEADLINE_MS, () => {
      late.abort(new Error("The callback took too long."));
    });
    try {
      await Promise.race([work(late.signal), expired]);
    } finally {
      cancel();
    }
  };
  try {
    const partnerApp = pilotApp(
      config.clientId,
      config.signingKey,
      ring,
      () => clock.now(),
      undefined,
      store,
      {
        cameras: config.pairs,
        household: (token, device, signal) =>
          ring.currentCameraHousehold(token, device, signal, "live"),
        receive: ingest.pairedRecording.bind(ingest),
        discarded: ingest.callbackDiscarded.bind(ingest),
        inTime,
      },
    );
    const { app, maintain, linkedRecording } = partnerApp;
    const handleOperation = partnerOperations(partnerApp);
    const operations = new Set<Promise<unknown>>();
    const handle: typeof handleOperation = (operation) => {
      if (stopped.signal.aborted || operations.size >= 8)
        return Promise.resolve({ status: 503 });
      const work = handleOperation(operation);
      operations.add(work);
      return work.finally(() => operations.delete(work));
    };
    const listen = getRequestListener(app.fetch);
    const server = createServer((req, res) => {
      void listen(req, res).catch(() => res.destroy());
    });
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(config.port, config.host, () => {
        server.removeListener("error", reject);
        resolve();
      });
    });
    let maintenance: Promise<void> | undefined;
    const cancel = clock.every(300_000, () => {
      maintenance ??= maintain()
        .catch(() => {
          logger.warn("ring_partner_maintenance_failed");
        })
        .finally(() => {
          maintenance = undefined;
        });
    });
    const stopped = new AbortController();
    const transfers = new Set<Promise<unknown>>();
    const fetchItem: HomeMediaSource = async (request, signal) => {
      signal.throwIfAborted();
      const pair = config.pairs.find(
        (p) =>
          p.deviceId === request.cameraId &&
          p.locationId === request.householdId,
      );
      if (!pair || (request.kind === "frame" && request.hasSound))
        return { status: "missing" };
      const linked = await linkedRecording(pair, request.eventId);
      if (!linked) return { status: "missing" };
      signal.throwIfAborted();
      const { receipt, access, linkedAt, stillAuthorized } = linked;
      if (clock.now() < receipt.time + CALLBACK_MEDIA_DELAY_MS)
        return { status: "pending" };
      const result = await ring.callbackMedia(
        access,
        { deviceId: pair.ringDeviceId, householdId: pair.ringHouseholdId },
        receipt,
        linkedAt,
        clock.now(),
        undefined,
        {
          kind: request.kind,
          hasSound: request.hasSound,
          ...(request.variant && { variant: request.variant }),
          signal,
        },
      );
      const item = request.kind === "frame" ? result.photo : result.clip;
      // The saved reference was found by the event's own ID, which its content must match.
      if (!stillAuthorized()) return { status: "missing" };
      if (item.status === "upstream-error")
        throw new Error("Ring event media unavailable.");
      if (item.status !== "available")
        return { status: item.status === "pending" ? "pending" : "missing" };
      if (
        (await ring.currentCameraHousehold(
          access,
          pair.ringDeviceId,
          signal,
        )) !== pair.ringHouseholdId
      )
        return { status: "missing" };
      return {
        status: "available",
        bytes: item.bytes,
        capturedAt: item.time,
        stillAuthorized: () => !stopped.signal.aborted && stillAuthorized(),
      };
    };
    const mediaSource: HomeMediaSource = (request, signal) => {
      const work = fetchItem(
        request,
        AbortSignal.any([signal, stopped.signal]),
      );
      transfers.add(work);
      return work.finally(() => transfers.delete(work));
    };
    async function close() {
      stopped.abort();
      cancel();
      await new Promise<void>((resolve, reject) =>
        server.close((err) => {
          if (err) reject(err);
          else resolve();
        }),
      );
      await Promise.allSettled([...transfers, ...operations, maintenance]);
      store.close();
    }
    const history = pairedHistory({
      grant: async (pair) => {
        const grant = await partnerApp.pairedGrant(pair);
        return (
          grant && {
            ...grant,
            isCurrent: () => !stopped.signal.aborted && grant.isCurrent(),
          }
        );
      },
      ring,
      store,
    });
    return { mediaSource, handle, history, close };
  } catch (error) {
    store.close();
    throw error;
  }
}
