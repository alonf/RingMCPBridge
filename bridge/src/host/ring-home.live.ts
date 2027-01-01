// The home side as production opens it (T027), for the connector and mode A: the Secrets File,
// sealed under the key kept apart from the data folder, and the Ring Adapter over ring-client-api.
// A rotated Ring refresh token is written back to the Secrets File (T012). Only the Host's wiring
// imports this file; the dev script and the tests hand in the scenario engine instead.
import {
  OFFICIAL_CALL_LIMITS,
  RING_CALL_LIMITS,
  RingCallGate,
  RingCallTurns,
} from "../connector/access/ring-adapter/call-limits.ts";
import type { RingCallLimits } from "../connector/access/ring-adapter/call-limits.ts";
import { join } from "node:path";
import { DirectCapture } from "../connector/access/ring-adapter/direct-capture.ts";
import { RingAdapterError } from "../connector/access/ring-adapter/ring-adapter-error.ts";
import { directHistory } from "../connector/access/ring-adapter/direct-history.ts";
import { RingApiAdapter } from "../connector/access/ring-adapter/ring-api-adapter.ts";
import { createRingClient } from "../connector/access/ring-adapter/ring-client.live.ts";
import type { EventRule } from "../utilities/config/index.ts";
import type { Clock } from "../utilities/clock/index.ts";
import type { Logger } from "../utilities/logging/index.ts";
import type { LocalHome } from "./home-assembly.ts";
import { openHomeSecrets } from "./home-files.ts";
import type { HomeFileSettings } from "./home-files.ts";

/** Where the home keeps its secrets, and the system ffmpeg. */
export interface RingHomeSettings extends HomeFileSettings {
  readonly disarmEnabled?: boolean;
  readonly armEnabled?: boolean;
  readonly lightEnabled?: boolean;
  readonly eventRules?: readonly EventRule[] | undefined;
  readonly ffmpegPath: string;
}

/**
 * Opens the Secrets File and the Ring Adapter. `onConnectionStuck` hears, once, that a hub's live
 * connection has stayed closed for 5 minutes while Ring's calls work (the owner's (y)). It is
 * required, so no mode opens Ring without it (DRIFT-001-89). Throws `HostError` (`setup_needed`)
 * when there is no Secrets File yet.
 */
export async function openRingHome(
  settings: RingHomeSettings,
  clock: Clock,
  logger: Logger,
  onConnectionStuck: () => void,
): Promise<LocalHome> {
  const file = await openHomeSecrets(settings);
  const secrets = file.secrets;
  const turns = new RingCallTurns(clock);
  const gate = (limits: RingCallLimits) =>
    new RingCallGate(clock, limits, Math.random, turns);
  const ring = new RingApiAdapter({
    eventRules: settings.eventRules,
    client: createRingClient({
      refreshToken: secrets.ringRefreshToken.reveal(),
      hardwareId: secrets.ringHardwareId.reveal(),
      ffmpegPath: settings.ffmpegPath,
    }),
    gate: gate(RING_CALL_LIMITS),
    clock,
    logger,
    saveRefreshToken: (token) => file.update({ ringRefreshToken: token }),
    onConnectionStuck,
  });
  const capture = new DirectCapture(
    ring,
    settings.ffmpegPath,
    () => clock.now(),
    join(settings.dataDir, "capture-usage.sqlite"),
  );
  return {
    ...(settings.disarmEnabled && {
      disarm: (home, signal, source, deadline) =>
        ring.arm(home, "disarmed", signal, source, deadline),
    }),
    ...(settings.armEnabled && {
      armHome: (home, signal, source, deadline) =>
        ring.arm(home, "home", signal, source, deadline),
      armAway: (home, signal, source, deadline) =>
        ring.arm(home, "away", signal, source, deadline),
    }),
    ...(settings.lightEnabled && { setLight: ring.setCameraLight.bind(ring) }),
    directRead: (request, signal) => {
      if (request.operation === "history")
        return directHistory(ring, request, ring.eventRules, signal).catch(
          (error: unknown) => {
            signal.throwIfAborted();
            if (!(error instanceof RingAdapterError)) throw error;
            return {
              status: "unavailable" as const,
              code:
                error.httpStatus === 403
                  ? ("RING_REJECTED" as const)
                  : ("RING_UNAVAILABLE" as const),
            };
          },
        );
      if (request.operation === "event_clip")
        return Promise.resolve({ status: "unavailable", code: "NOT_FOUND" });
      return capture.capture(request, signal);
    },
    ring,
    push: ring,
    history: ring,
    officialGate: gate(OFFICIAL_CALL_LIMITS),
    key: secrets.connectorKey,
    ...(secrets.enrollmentCode === undefined
      ? {}
      : { enrollmentCode: secrets.enrollmentCode }),
    // Closing stops new token rotations; the one being saved, if any, is waited for.
    close: async () => {
      capture.close();
      ring.close();
      await ring.drained();
    },
  };
}
