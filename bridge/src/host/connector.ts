import {
  inScratch,
  clipFrames,
} from "../connector/access/ring-adapter/direct-capture.ts";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
// The connector (T027 part 5): the home part on the owner's home server, dialing the core's link
// over WSS (`BRIDGE_CORE_URL`, `wss:` only). It keeps its outbox and Secrets File in the data
// folder and the Secrets File's key apart from it.
// - **The home side is handed in**: the Secrets File and the Ring Adapter in production
//   (`startRingConnector`), a simulated home in the tests.
// - **The owner's choice (y)**: a hub's live connection closed for 5 minutes while Ring's calls
//   work ends the process, and its service restarts it (DRIFT-001-35).
// - **Health**: the connector serves no HTTP in iteration 001. Its link and Ring status reach the
//   core in each heartbeat, so `get_health` and the admin page show them, and its log says when
//   the link fails (`core_link_failed`). Its service restarts it when it exits (DRIFT-001-51). It
//   also writes them to a health file in its data folder, which the image's `health` command reads
//   for Docker's HEALTHCHECK (connector-health.ts, DRIFT-001-72).
// - **One home part per data folder**: the outbox is opened first and holds its file, so a second
//   connector, or mode A, on the same folder stops before it reaches Ring or the core (CP-10 and
//   CP-06 reviews). It is let go last, once Ring is closed and its token saved.
// - **The enrollment code** is the one the Setup CLI printed and kept in the Secrets File (T028).
//   A home without one is refused: its `enroll` would carry nothing for the owner to compare.
// - **A lost outbox** while the Secrets File is kept is refused before the outbox is made again,
//   since the core would skip the home's changes as older (DRIFT-001-36).
// It reaches no Azure library, oidc-provider or SQL Server driver (the dependency rule
// `connector-reaches-no-cloud-libraries`).
import { mkdir, writeFile } from "node:fs/promises";
import type { Clock } from "../utilities/clock/index.ts";
import type { Settings } from "../utilities/config/index.ts";
import { dialLink } from "../utilities/link-transport/index.ts";
import type { Logger } from "../utilities/logging/index.ts";
import { HealthWriter } from "./connector-health.ts";
import { assembleHome } from "./home-assembly.ts";
import type { LocalHome } from "./home-assembly.ts";
import { openHomeOutbox } from "./home-files.ts";
import { pushShapesFile } from "./push-shapes-file.ts";
import { HostError } from "./host-error.ts";
import { openRingHome } from "./ring-home.live.ts";
import { readPartnerConfig, startPartnerWebhook } from "./partner-webhook.ts";

type ConnectorSettings = Extract<Settings, { readonly mode: "connector" }>;

/** What the connector is started with, besides its settings. */
export interface ConnectorParts {
  readonly partnerFetch?: typeof fetch;
  readonly clock: Clock;
  readonly logger: Logger;
  /** Opens the home side; `onConnectionStuck` is the owner's (y). */
  readonly openHome: (onConnectionStuck: () => void) => Promise<LocalHome>;
  readonly connectorVersion: string;
  /** How often the health file is written; its default unless a test shortens it (DRIFT-001-72). */
  readonly healthWriteIntervalMs?: number;
  /** Hears that the connector cannot go on: the caller ends the process, and its service restarts it. */
  readonly onFatal: (error: unknown) => void;
}

/** The connector, running. */
export interface RunningConnector {
  /** Stops the home part, then closes the Ring connection, and lets the outbox go last. */
  stop(): Promise<void>;
}

/** Starts the connector over a home side it is handed. */
export async function startConnector(
  settings: ConnectorSettings,
  parts: ConnectorParts,
): Promise<RunningConnector> {
  const { clock, logger } = parts;
  const { home: homeSettings } = settings;
  const partner = homeSettings.ringPartnerFile
    ? await readPartnerConfig(homeSettings.ringPartnerFile)
    : undefined;
  await mkdir(homeSettings.dataDir, { recursive: true });
  const outbox = await openHomeOutbox(homeSettings.dataDir, clock);
  let home: LocalHome;
  let savedRules: Awaited<ReturnType<typeof outbox.savedEventRules>>;
  try {
    savedRules = await outbox.savedEventRules(new AbortController().signal);
    home = await parts.openHome(() => {
      parts.onFatal(
        new HostError(
          "ring_connection_stuck",
          "A hub's live connection to Ring stayed closed while Ring's calls worked.",
        ),
      );
    });
  } catch (error) {
    await outbox.close();
    throw error;
  }
  const { enrollmentCode } = home;
  if (enrollmentCode === undefined) {
    await home.close();
    await outbox.close();
    throw new HostError(
      "setup_needed",
      "The Secrets File holds no enrollment code: it was made before the setup kept one. Delete it and run the setup again.",
    );
  }
  let partnerService:
    Awaited<ReturnType<typeof startPartnerWebhook>> | undefined;
  const directRead = home.directRead;
  const homeSide = assembleHome({
    armAway: home.armAway,
    armHome: home.armHome,
    disarm: home.disarm,
    setLight: home.setLight,
    directRead:
      directRead &&
      (async (read, signal) => {
        if (read.operation !== "event_clip") return directRead(read, signal);
        const source = await partnerService?.mediaSource(
          {
            requestId: randomUUID(),
            householdId: read.householdId,
            cameraId: read.cameraId,
            eventId: read.eventId,
            kind: "clip",
            hasSound: read.sound,
          },
          signal,
        );
        if (source?.status !== "available" || !source.stillAuthorized())
          return {
            status: "unavailable",
            code:
              source?.status === "pending" ? "RING_UNAVAILABLE" : "NOT_FOUND",
          };
        return inScratch(async (folder) => {
          const path = join(folder, "clip.mp4");
          await writeFile(path, source.bytes, { mode: 0o600, signal });
          const detail = await clipFrames(
            homeSettings.ffmpegPath,
            folder,
            path,
            3,
            signal,
          );
          if (!source.stillAuthorized() || (detail.hasSound && !read.sound))
            return {
              status: "unavailable" as const,
              code: "NOT_FOUND" as const,
            };
          return {
            status: "media" as const,
            source: "event" as const,
            capturedAt: source.capturedAt,
            clip: Buffer.from(source.bytes).toString("base64"),
            ...detail,
          };
        });
      }),
    ...(partner && {
      partner: (operation) =>
        partnerService?.handle(operation) ??
        Promise.resolve({ status: 503 as const }),
      mediaSource: (request, signal) =>
        partnerService?.mediaSource(request, signal) ??
        Promise.resolve({ status: "missing" as const }),
    }),
    pairedCameras: partner?.pairs,
    ...(partner && {
      // The service starts just below, before the home does.
      pairedHistory: (pair, signal) =>
        partnerService?.history(pair, signal) ?? Promise.resolve(undefined),
    }),
    ring: home.ring,
    eventRules: settings.eventRules,
    ...(home.history === undefined ? {} : { history: home.history }),
    ...(home.push === undefined
      ? {}
      : {
          push: home.push,
          // The push probe's record of payload shapes for T042 (T038 part 2).
          pushShapes: pushShapesFile(homeSettings.dataDir, clock, logger),
        }),
    outbox,
    dial: (signal) => dialLink(homeSettings.coreUrl, { clock, logger }, signal),
    identity: {
      key: home.key,
      enrollmentCode,
      connectorVersion: parts.connectorVersion,
    },
    clock,
    logger,
  });
  homeSide.ingest.applyEventRules(savedRules);
  const health = new HealthWriter({
    dataDir: homeSettings.dataDir,
    clock,
    logger,
    sources: {
      linkUp: () => homeSide.linkUp(),
      ringSession: () => home.ring.sessionStatus(),
    },
    ...(parts.healthWriteIntervalMs === undefined
      ? {}
      : { intervalMs: parts.healthWriteIntervalMs }),
  });

  try {
    if (partner)
      partnerService = await startPartnerWebhook(
        partner,
        homeSettings.dataDir,
        homeSide.ingest,
        clock,
        logger,
        parts.partnerFetch,
        home.officialGate,
      );
  } catch (error) {
    await home.close();
    await outbox.close();
    throw error;
  }
  homeSide.start();
  health.start();
  logger.info("bridge_started", { mode: "connector" });
  return {
    stop: async () => {
      await partnerService?.close();
      await homeSide.stop();
      await health.stop();
      await home.close();
      await outbox.close();
      logger.info("bridge_stopped", { mode: "connector" });
    },
  };
}

/** Starts the connector over the Secrets File and Ring. */
export function startRingConnector(
  settings: ConnectorSettings,
  parts: Omit<ConnectorParts, "openHome">,
): Promise<RunningConnector> {
  return startConnector(settings, {
    ...parts,
    openHome: (onConnectionStuck) =>
      openRingHome(
        { ...settings.home, eventRules: settings.eventRules },
        parts.clock,
        parts.logger,
        onConnectionStuck,
      ),
  });
}
