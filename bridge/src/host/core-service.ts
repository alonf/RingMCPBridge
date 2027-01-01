import { asOf as healthAsOf } from "../core/engines/health/index.ts";
import { Control, DisarmPolicy } from "../core/managers/control/index.ts";
import { clientWantsEvent } from "../core/access/settings/index.ts";
// Mode H's core as a service (T027 part 4): the HTTP server in front of the core's components. It
// takes its database, secrets and owner sign-in already made, so the tests start it on SQLite with
// a stand-in Entra; `core.ts` makes the real ones (Azure SQL, Key Vault, Entra).
// - **Start**: the migrations run first, under their own lock on SQL Server (two starts migrate
//   once), since the `lease` table they create must exist before the lease can be taken. This is
//   how the records' "migrations under the lease" is met (DRIFT-001-46, DRIFT-001-50). Then the
//   listed agents are seeded from the settings, the lease is taken, and the link runs while it is
//   held.
// - **The Issuer** starts once its signing keys exist (T031 writes the first). Until then it
//   answers 503, `/readyz` names the missing keys, and the start is tried again every minute.
// - **Routes**: the Issuer under `/oauth`, and its metadata also at the RFC 8414 path; the owner's
//   sign-in return, the Issuer's first and else the admin page's; the admin page under `/admin`
//   (T029); the MCP endpoint and its protected-resource metadata; the home's link upgrade at
//   `/link`; `/livez` and `/readyz`. Anything else is 404.
// - **MCP Events** (T048): Delivery serves the endpoint's event methods and pushes each event the
//   Event manager stores to the active webhook subscriptions. Until the owner sets
//   `delivery-sealing-key`, subscribing is refused and `/readyz` reports the key missing; the core
//   is still ready, since reading the home needs no key.
// It reaches no Ring library (a dependency rule checks `core.ts`, which imports it).
import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { getRequestListener } from "@hono/node-server";
import { ringIngress } from "./ring-ingress.ts";
import type { CoreSecrets } from "../core/access/secrets/index.ts";
import {
  DeliveryKeySource,
  SubscriptionsStore,
} from "../core/access/subscriptions/index.ts";
import {
  Delivery,
  httpsCallbackTransport,
} from "../core/clients/delivery/index.ts";
import type { CallbackTransport } from "../core/clients/delivery/index.ts";
import { Issuer, IssuerError } from "../core/clients/issuer/index.ts";
import { McpEndpoint, ReadLimit } from "../core/clients/mcp-endpoint/index.ts";
import { keptFromSharedLocation } from "../core/engines/classify/index.ts";
import {
  ADMIN_PATH,
  DownloadLifetime,
  BrowserPlayback,
  mediaDownload,
  SIGN_IN_RETURN_PATH,
  Web,
} from "../core/clients/web/index.ts";
import type { Cancel, Clock } from "../utilities/clock/index.ts";
import type { Settings } from "../utilities/config/index.ts";
import { LinkServer } from "../utilities/link-transport/index.ts";
import type { Logger } from "../utilities/logging/index.ts";
import {
  CORE_MIGRATIONS,
  runMigrations,
} from "../utilities/query-layer/index.ts";
import type { QueryLayer } from "../utilities/query-layer/index.ts";
import type { HttpFetch, OwnerSignIn } from "../utilities/security/index.ts";
import { assembleCore } from "./core-assembly.ts";
import { MediaHandoff } from "../core/managers/media/index.ts";
import { EventLog } from "../core/access/event-log/index.ts";
import type { EventMediaSource } from "../core/managers/media/index.ts";
import { MediaPermissions } from "../core/access/settings/index.ts";
import { MediaTickets } from "../core/access/media/index.ts";
import type { MediaObjects } from "../core/access/media/index.ts";
import type { CoreAssembly } from "./core-assembly.ts";
import { BRIDGE_VERSION } from "./version.ts";

/** Where Entra sends the owner back after signing in. */
export { SIGN_IN_RETURN_PATH };

/** The Issuer's base path. */
export const ISSUER_PATH = "/oauth";
/** The MCP endpoint's path. */
export const MCP_PATH = "/mcp";
/** Where the home's link is upgraded to a WebSocket. */
export const LINK_PATH = "/link";
/** The Issuer's metadata at the RFC 8414 path for an issuer with a path. */
export const AUTHORIZATION_SERVER_METADATA_PATH =
  "/.well-known/oauth-authorization-server/oauth";
/** How often the Issuer's start is tried again while its signing keys are missing [P]. */
export const SIGNING_KEYS_RETRY_MS = 60_000;
/** How long one exchange with an MCP Events callback may take [P]. */
export const CALLBACK_TIMEOUT_MS = 5_000;
/** How much of a callback's answer is read [P]. */
export const CALLBACK_RESPONSE_LIMIT_BYTES = 65_536;

const PROTECTED_RESOURCE_METADATA_PREFIX =
  "/.well-known/oauth-protected-resource";
const ISSUER_DISCOVERY_PATH = `${ISSUER_PATH}/.well-known/openid-configuration`;
const HTTP_OK = 200;
const HTTP_SEE_OTHER = 303;
const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;
const HTTP_SERVER_ERROR = 500;
const HTTP_UNAVAILABLE = 503;
/** How long the readiness check waits for the database. */
const READINESS_DATABASE_TIMEOUT_MS = 2_000;
/** Give interrupted media downloads up to one storage operation's deadline to persist their audits. */
const DOWNLOAD_SHUTDOWN_TIMEOUT_MS = 30_000;

/** What the core service is made over. */
import { PushPermissions } from "./push-permission.ts";
import { AuditMonitor, type AuditArchive } from "../core/access/audit/index.ts";
export interface CoreServiceResources {
  readonly auditArchive?: AuditArchive;
  readonly mediaObjects?: MediaObjects;
  readonly eventMediaSource?: EventMediaSource;
  /** The core's database, not yet migrated. Closed by `stop`. */
  readonly store: QueryLayer;
  readonly secrets: CoreSecrets;
  readonly ownerSignIn: OwnerSignIn;
  /** Fetches agents' client metadata documents, and calls the MCP Events probe's callbacks (T039). */
  readonly fetch: HttpFetch;
  /** Must read the same time as `Date`, as oidc-provider does: `SystemClock`. */
  readonly clock: Clock;
  readonly logger: Logger;
  readonly leaseHolder?: string;
  /** The retry of the Issuer's start while its keys are missing; `SIGNING_KEYS_RETRY_MS` by default. */
  readonly signingKeysRetryMs?: number;
  /** How MCP Events callbacks are sent; the bounded HTTPS fetch unless a test hands in its own. */
  readonly callbackTransport?: CallbackTransport;
}

/** Whether each thing the core needs is in place, as `/readyz` reports it. */
export interface Readiness {
  readonly status: "ready" | "not_ready";
  readonly checks: {
    readonly database: "ok" | "unavailable";
    readonly lease: string;
    readonly signing_keys: "loaded" | "missing" | "unreadable";
    readonly owner: "configured" | "missing";
    /** The key that seals MCP Events subscriptions; reported, but not needed to be ready (T048). */
    readonly delivery_key: "loaded" | "missing";
  };
}

/** The core service, running. */
export interface RunningCore {
  /** Where it listens, `http://127.0.0.1:<port>` and the like. */
  readonly address: string;
  readonly core: CoreAssembly;
  readiness(): Promise<Readiness>;
  /** Stops taking requests and links, ends the link's term, lets the lease go, and closes the database. A second call waits for the first. */
  stop(): Promise<void>;
}

type CoreSettings = Extract<Settings, { readonly mode: "core" }>;

/** Starts mode H's core: migrations, agents, the lease, the Issuer, and the HTTP server on the configured port. */
export async function startCoreService(
  settings: CoreSettings,
  resources: CoreServiceResources,
): Promise<RunningCore> {
  const { store, clock, logger } = resources;
  const signal = new AbortController().signal;
  const publicUrl = settings.core.publicUrl;
  await runMigrations(store, CORE_MIGRATIONS, { clock }, signal);
  const monitor = new AuditMonitor(
    store,
    clock,
    resources.auditArchive,
    settings.eventRetentionDays,
  );
  const core = assembleCore({
    auditArchiveEnabled: resources.auditArchive !== undefined,
    ...(resources.mediaObjects && { mediaObjects: resources.mediaObjects }),
    store,
    clock,
    logger,
    settings,
    reportMonitorSample: (sample) => {
      logger.heartbeat({ ...sample, ...monitor.sample() });
    },
    ...(resources.leaseHolder === undefined
      ? {}
      : { leaseHolder: resources.leaseHolder }),
  });
  const pushPermissions = new PushPermissions({
    state: core.state,
    events: core.events,
    leaseTerm: () => core.links.currentTerm,
    priorityPolicy: core.priorityPolicy,
    clock,
    homeOfflineAfterMs: settings.staleAfterMs,
  });
  await Issuer.bindLegacyClients(core.grants, core.settings, signal);
  const seeded = await core.settings.seedAgents(settings.core.agents, signal);
  logger.info("core_agents_seeded", {
    count: settings.core.agents.length,
    ...(seeded.removed.length === 0 ? {} : { outcome: "removed_some" }),
  });

  const issuer = new Issuer(
    {
      issuer: `${publicUrl}${ISSUER_PATH}`,
      resource: `${publicUrl}${MCP_PATH}`,
      trustProxy: settings.core.trustProxy,
      registrationsPerHour: settings.core.registrationsPerHour,
    },
    {
      grants: core.grants,
      agents: core.settings,
      secrets: resources.secrets,
      ownerSignIn: resources.ownerSignIn,
      clock,
      logger,
      fetch: resources.fetch,
    },
  );
  const keys = new SigningKeysStart(
    issuer,
    clock,
    logger,
    resources.signingKeysRetryMs ?? SIGNING_KEYS_RETRY_MS,
  );
  await keys.start();

  const deliveryKey = new DeliveryKeySource({ secrets: resources.secrets });
  const eventLog = new EventLog({ clock });
  const delivery = new Delivery({
    subscriptions: new SubscriptionsStore({ store, key: deliveryKey, clock }),
    transport:
      resources.callbackTransport ??
      httpsCallbackTransport({
        allowedHosts: settings.core.callbackHosts,
        timeoutMs: CALLBACK_TIMEOUT_MS,
        maxResponseBytes: CALLBACK_RESPONSE_LIMIT_BYTES,
      }),
    allowedHosts: settings.core.callbackHosts,
    pushedFrom: (origin, read) => pushPermissions.ask(origin, read),
    leaseTerm: () => core.links.currentTerm,
    clientWants: (client, event, fallback, signal) =>
      clientWantsEvent(store, client, event, fallback, signal),
    clientAllowed: (clientId, read) => issuer.allowsClient(clientId, read),
    deviceLabel: async (deviceId, read) => {
      const device = await core.state.device(deviceId, read);
      return device === undefined
        ? undefined
        : {
            name: device.name,
            ...(device.room === undefined ? {} : { room: device.room }),
          };
    },
    pushFinished: (eventId, signal) =>
      store.transaction(
        (session) => eventLog.pushFinished(session, eventId, signal),
        signal,
      ),
    clock,
    logger,
  });
  core.events.subscribe("event.stored", (stored) => {
    delivery.eventStored(stored);
  });
  core.events.subscribe("event.push_due", (stored) => {
    delivery.eventStored(stored);
  });
  const downloads = new DownloadLifetime();
  const media =
    core.media &&
    new MediaHandoff({
      lifetime: downloads,
      media: core.media,
      permissions: new MediaPermissions(store, () => clock.now()),
      sharedPersonEventsAllowed: keptFromSharedLocation(
        core.priorityPolicy,
        "motion",
      ),
      tickets: new MediaTickets(store, clock),
      state: core.state,
      settings: core.settings,
      publicUrl,
      deploymentRules: settings.eventRules,
      rulesChanged: () =>
        core.links.pairedSession?.syncRules() ?? Promise.resolve(),
      canDirect: () => core.links.pairedSession?.directCapable === true,
      direct: (read, signal) =>
        core.links.pairedSession?.directRead(read, signal) ??
        Promise.resolve({ status: "unavailable", code: "HOME_OFFLINE" }),
      canFetchServiceStill: () =>
        resources.eventMediaSource === undefined &&
        core.links.pairedSession?.serviceStillCapable === true,
      locateEvent: async (id, signal) => {
        const row = await store.get(
          {
            sql: "SELECT location_id,device_id FROM event WHERE event_id=@id",
            params: { id },
          },
          signal,
        );
        return typeof row?.device_id === "string"
          ? { location_id: String(row.location_id), device_id: row.device_id }
          : undefined;
      },
      eventMatches: (home, camera, event, signal) =>
        eventLog.fromCamera(store, home, camera, event, signal),
      source:
        resources.eventMediaSource ??
        ((key, signal) =>
          core.links.mediaSource?.(key, signal) ??
          Promise.resolve({ status: "pending" })),
    });
  const downloadLimit = new ReadLimit(settings.readsPerHour, clock);
  const browserPlayback = new BrowserPlayback(publicUrl, clock);
  downloads.signal.addEventListener(
    "abort",
    () => {
      browserPlayback.close();
    },
    {
      once: true,
    },
  );
  const readItem =
    media &&
    ((request: Request, operation: "fetch" | "owner_playback" = "fetch") =>
      downloads.track(
        mediaDownload(
          request,
          media,
          issuer,
          downloadLimit,
          logger,
          downloads,
          operation,
        ),
      ));
  const download =
    readItem && getRequestListener((request) => readItem(request));
  const controlLimit = new ReadLimit(settings.controlsPerHour ?? 20, clock);
  async function controlStateFresh(signal: AbortSignal) {
    const stored = await core.state.health(signal);
    const health =
      stored &&
      healthAsOf(stored, clock.now(), {
        homeOfflineAfterMs: settings.staleAfterMs,
      });
    return (
      health?.home_link_status === "up" &&
      health.ring_session_status === "ok" &&
      health.stale_since === undefined &&
      health.refresh_owed_since === undefined
    );
  }
  const reportLockoutFailure = (error: unknown) => {
    logger.error("disarm_lockout_alert_pending", undefined, error);
  };
  const control = new Control({
    disarm: new DisarmPolicy(
      store,
      resources.secrets,
      clock,
      async (notice, s) => {
        const events = core.links.activeEvents;
        if (!events) throw new Error("Security event service unavailable");
        await events.disarmLocked(notice.home, s, notice);
      },
      reportLockoutFailure,
    ),
    notice: async (notice, signal, acknowledged) => {
      const stored = await core.links.activeEvents?.armNotice(notice, signal);
      if (!stored) return "failed";
      return delivery.armNotice(stored.event, signal, acknowledged);
    },
    light: async (id, signal) => {
      const camera = await core.state.device(id, signal);
      if (
        !camera?.online ||
        (camera.type !== "camera" && camera.type !== "doorbell") ||
        typeof camera.state.light_on !== "boolean"
      )
        return undefined;
      const location = await core.state.location(camera.location_id, signal);
      if (location?.ownership !== "owned" || !(await controlStateFresh(signal)))
        return undefined;
      return {
        home: camera.location_id,
        name: camera.name,
        zone: location.time_zone,
        on: camera.state.light_on,
      };
    },
    publicUrl,
    store,
    secrets: resources.secrets,
    clock,
    session: () => core.links.pairedSession,
    allowance: (client) => controlLimit.take(client),
    household: async (home, signal, disarming) => {
      const location = await core.state.location(home, signal);
      if (location?.ownership !== "owned") return undefined;
      if (!(await controlStateFresh(signal))) return undefined;
      const devices = await core.state.devices({ location_id: home }, signal);
      if (
        !disarming &&
        devices.some(
          (d) => d.type === "contact" && (!d.online || d.state.open !== false),
        )
      )
        return undefined;
      return (
        location.alarm_mode && {
          mode: location.alarm_mode,
          zone: location.time_zone,
          name: location.name,
        }
      );
    },
  });
  const mcp = new McpEndpoint(
    {
      resource: `${publicUrl}${MCP_PATH}`,
      issuer: `${publicUrl}${ISSUER_PATH}`,
      // The endpoint's host check compares names without the port.
      allowedHosts: [new URL(publicUrl).hostname],
      readsPerHour: settings.readsPerHour,
      ...(settings.framesPerHour && { framesPerHour: settings.framesPerHour }),
      ...(settings.clipsPerHour && { clipsPerHour: settings.clipsPerHour }),
    },
    {
      inquiry: core.inquiry,
      control,
      tokens: issuer,
      browserPlayback: (uri, token) => browserPlayback.issue(uri, token),
      clock,
      logger,
      events: delivery,
      get media() {
        return resources.eventMediaSource ||
          core.links.mediaSource ||
          core.links.pairedSession?.directCapable
          ? media
          : undefined;
      },
    },
  );
  const mcpListener = getRequestListener((request) => mcp.fetch(request));
  const web = new Web(
    { publicUrl, coreVersion: BRIDGE_VERSION },
    {
      admin: core.admin,
      households: (s) => core.state.locations(s),
      control,
      ...(media && { media }),
      ...(readItem && {
        playClip: async (id: string, request: Request) => {
          const itemRequest = browserPlayback.request(id, request);
          return itemRequest
            ? readItem(itemRequest, "owner_playback")
            : new Response(null, { status: 403 });
        },
      }),
      inquiry: core.inquiry,
      ownerSignIn: resources.ownerSignIn,
      serving: () => core.links.serving,
      clock,
      logger,
    },
  );
  const webListener = getRequestListener((request) => web.fetch(request));
  const linkServer = new LinkServer({
    clock,
    logger,
    onLink: (link) => {
      core.links.accept(link);
    },
  });

  const readiness = async (): Promise<Readiness> => {
    const database = await databaseCheck(store);
    const lease = core.lease.status;
    const checks = {
      database,
      lease: lease.held ? "held" : lease.reason,
      signing_keys: keys.state,
      owner:
        settings.core.ownerObjectId === undefined ? "missing" : "configured",
      delivery_key: await deliveryKeyState(deliveryKey),
    } as const;
    const ready =
      database === "ok" &&
      lease.held &&
      keys.state === "loaded" &&
      checks.owner === "configured";
    return { status: ready ? "ready" : "not_ready", checks };
  };

  const ringListener = getRequestListener(
    ringIngress(
      (operation, signal) =>
        core.links.pairedSession?.partnerCall(operation, signal) ??
        Promise.resolve({ status: 503 }),
    ).fetch,
  );
  const server = createServer((request, response) => {
    route(request, response).catch((error: unknown) => {
      logger.error("core_request_failed", undefined, error);
      if (!response.headersSent) {
        answer(response, HTTP_SERVER_ERROR, { error: "internal" });
      }
    });
  });
  const route = async (
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> => {
    const url = new URL(request.url ?? "/", publicUrl);
    if (url.pathname.startsWith("/ring/")) {
      await ringListener(request, response);
    } else if (url.pathname === "/livez") {
      answer(response, HTTP_OK, { status: "ok" });
    } else if (url.pathname === "/readyz") {
      const report = await readiness();
      answer(
        response,
        report.status === "ready" ? HTTP_OK : HTTP_UNAVAILABLE,
        report,
      );
    } else if (download && url.pathname.startsWith("/media/items/")) {
      await download(request, response);
    } else if (url.pathname === AUTHORIZATION_SERVER_METADATA_PATH) {
      request.url = `${ISSUER_DISCOVERY_PATH}${url.search}`;
      issuer.handle(request, response);
    } else if (issuer.owns(request)) {
      issuer.handle(request, response);
    } else if (url.pathname === SIGN_IN_RETURN_PATH) {
      await signInReturn(issuer, url, request, response, logger, webListener);
    } else if (
      url.pathname === ADMIN_PATH ||
      url.pathname.startsWith(`${ADMIN_PATH}/`)
    ) {
      await webListener(request, response);
    } else if (
      url.pathname === MCP_PATH ||
      url.pathname === MCP_PATH + "/media" ||
      url.pathname.startsWith(PROTECTED_RESOURCE_METADATA_PREFIX)
    ) {
      await mcpListener(request, response);
    } else {
      answer(response, HTTP_NOT_FOUND, { error: "not_found" });
    }
  };
  server.on("upgrade", (request: IncomingMessage, socket, head: Buffer) => {
    const path = (request.url ?? "/").split("?")[0];
    if (path === LINK_PATH) {
      linkServer.handleUpgrade(request, socket, head);
    } else {
      socket.destroy();
    }
  });

  let stopping: Promise<void> | undefined;
  let retryingLockouts: Promise<void> | undefined;
  core.start();
  const tick = () => {
    if (!core.links.serving) return;
    void monitor.run();
    retryingLockouts ??= control.disarm
      ?.retryLockouts(AbortSignal.timeout(15000))
      .catch(reportLockoutFailure)
      .finally(() => {
        retryingLockouts = undefined;
      });
  };
  const cancelAudit = clock.every(60000, tick);
  tick();
  const address = await listen(server, settings.core.port);
  logger.info("bridge_started", { mode: "core" });

  return {
    address,
    core,
    readiness,
    stop: () => {
      stopping ??= (async () => {
        cancelAudit();
        await retryingLockouts;
        await monitor.stop();
        keys.stop();
        await mcp.stop();
        await delivery.stop();
        // The server's close waits for every connection, and `closeAllConnections` leaves out the
        // upgraded ones: the home's link, which keeps up its heartbeats. So the links are closed
        // before the wait, or a stop with a home connected would never finish (CP-10 review).
        const closed = new Promise<void>((resolve) => {
          server.close(() => {
            resolve();
          });
        });
        server.closeAllConnections();
        linkServer.close("core_stopping");
        const deadline = AbortSignal.timeout(DOWNLOAD_SHUTDOWN_TIMEOUT_MS);
        await Promise.all([
          closed,
          downloads.stop(deadline).catch((error: unknown) => {
            if (!deadline.aborted) throw error;
            logger.error("media_download_shutdown_timeout", undefined, error);
          }),
        ]);
        await core.stop();
        issuer.close();
        await store.close();
        logger.info("bridge_stopped", { mode: "core" });
      })();
      return stopping;
    },
  };
}

// Whether the delivery key is set: looked for again on each check until it is found.
async function deliveryKeyState(
  key: DeliveryKeySource,
): Promise<"loaded" | "missing"> {
  const found = await key
    .key(AbortSignal.timeout(READINESS_DATABASE_TIMEOUT_MS))
    .catch(() => undefined);
  return found === undefined ? "missing" : "loaded";
}

/** The Issuer's start, tried again every so often while its signing keys are missing. */
class SigningKeysStart {
  readonly #issuer: Issuer;
  readonly #clock: Clock;
  readonly #logger: Logger;
  readonly #retryMs: number;
  #state: Readiness["checks"]["signing_keys"] = "missing";
  #retry: Cancel | undefined;

  constructor(issuer: Issuer, clock: Clock, logger: Logger, retryMs: number) {
    this.#issuer = issuer;
    this.#clock = clock;
    this.#logger = logger;
    this.#retryMs = retryMs;
  }

  get state(): Readiness["checks"]["signing_keys"] {
    return this.#state;
  }

  async start(): Promise<void> {
    await this.#try();
    if (this.#state !== "loaded") {
      this.#retry = this.#clock.every(this.#retryMs, () => {
        void this.#try().then(() => {
          if (this.#state === "loaded") {
            this.stop();
          }
        });
      });
    }
  }

  stop(): void {
    this.#retry?.();
    this.#retry = undefined;
  }

  async #try(): Promise<void> {
    if (this.#state === "loaded") {
      return;
    }
    try {
      const outcome = await this.#issuer.start(new AbortController().signal);
      this.#state = outcome === "ready" ? "loaded" : "missing";
      if (outcome === "ready") {
        this.#logger.info("issuer_started");
      } else {
        this.#logger.warn("issuer_signing_keys_missing");
      }
    } catch (error) {
      this.#state =
        error instanceof IssuerError && error.kind === "signing_keys_unreadable"
          ? "unreadable"
          : "missing";
      this.#logger.error("issuer_start_failed", undefined, error);
    }
  }
}

/** The owner's return from Entra: the Issuer's, or else the admin page's (T029). */
async function signInReturn(
  issuer: Issuer,
  url: URL,
  request: IncomingMessage,
  response: ServerResponse,
  logger: Logger,
  webListener: (
    request: IncomingMessage,
    response: ServerResponse,
  ) => Promise<void>,
): Promise<void> {
  try {
    const outcome = await issuer.finishSignIn(
      url.searchParams,
      request.headers.cookie,
      new AbortController().signal,
    );
    if (outcome.kind === "continue") {
      response.writeHead(HTTP_SEE_OTHER, { location: outcome.url }).end();
    } else if (outcome.kind === "not_issuer") {
      await webListener(request, response);
    } else {
      answer(response, HTTP_BAD_REQUEST, {
        error: "Start the link again from your agent.",
      });
    }
  } catch (error) {
    if (error instanceof IssuerError && error.kind === "link_expired") {
      answer(response, HTTP_BAD_REQUEST, {
        error: "This link has ended. Start the link again from your agent.",
      });
      return;
    }
    logger.error("issuer_sign_in_return_failed", undefined, error);
    answer(response, HTTP_SERVER_ERROR, { error: "internal" });
  }
}

async function databaseCheck(
  store: QueryLayer,
): Promise<Readiness["checks"]["database"]> {
  try {
    await store.get(
      { sql: "SELECT 1 AS one", params: {} },
      AbortSignal.timeout(READINESS_DATABASE_TIMEOUT_MS),
    );
    return "ok";
  } catch {
    return "unavailable";
  }
}

function answer(response: ServerResponse, status: number, body: object): void {
  response
    .writeHead(status, { "content-type": "application/json" })
    .end(JSON.stringify(body));
}

async function listen(server: Server, port: number): Promise<string> {
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, () => {
      server.off("error", reject);
      resolve();
    });
  });
  const bound = server.address() as AddressInfo;
  return `http://127.0.0.1:${String(bound.port)}`;
}
