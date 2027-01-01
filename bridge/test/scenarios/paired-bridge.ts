// A whole bridge in hybrid form on one fake clock (iteration 005, D01), over disposable files: the
// real core and home assemblies and the real partner webhook, against the simulated Ring cloud. The
// core can be stopped with its database kept, and the link can be cut, while the home keeps running.
import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { OutboxStore } from "../../src/connector/access/outbox-store/index.ts";
import { OUTBOX_MIGRATIONS } from "../../src/connector/access/outbox-store/outbox-migrations.ts";
import { partnerConfig } from "../../src/connector/access/ring-partner/index.ts";
import { PilotLinks } from "../../src/connector/access/ring-partner/links.ts";
import type { HomeMediaSource } from "../../src/connector/clients/core-link/index.ts";
import type { EventTopics } from "../../src/core/managers/event/index.ts";
import type { InquiryManager } from "../../src/core/managers/inquiry/index.ts";
import { assembleCore } from "../../src/host/core-assembly.ts";
import type { CoreAssembly } from "../../src/host/core-assembly.ts";
import { assembleHome } from "../../src/host/home-assembly.ts";
import type { HomeAssembly } from "../../src/host/home-assembly.ts";
import { startPartnerWebhook } from "../../src/host/partner-webhook.ts";
import { ringIngress } from "../../src/host/ring-ingress.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import type {
  CommonSettings,
  EventRule,
} from "../../src/utilities/config/index.ts";
import { createLinkPair } from "../../src/utilities/link-transport/index.ts";
import type { LinkPair } from "../../src/utilities/link-transport/index.ts";
import { Logger } from "../../src/utilities/logging/index.ts";
import {
  CORE_MIGRATIONS,
  openSqliteQueryLayer,
  runMigrations,
} from "../../src/utilities/query-layer/index.ts";
import type {
  QueryLayer,
  SqlStatement,
} from "../../src/utilities/query-layer/index.ts";
import {
  generateSigningKeyPair,
  signingKeyId,
} from "../../src/utilities/security/index.ts";
import { freePort } from "../host/core-fixture.ts";
import { driveFor, driveUntil } from "../support/index.ts";
import { DRIVE_STEP_MS } from "../support/drive-clock.ts";
import { ScenarioEngine } from "./scenario-engine.ts";
import { SimulatedRingCloud } from "./simulated-ring-cloud.ts";
import type { CloudDoorbell, SignedCallback } from "./simulated-ring-cloud.ts";

const signal = new AbortController().signal;
const HOUR_MS = 3_600_000;
const CODE = "7Q4K-29XM";
const CLIENT = { id: "synthetic-app", secret: "synthetic-credential" };
const SIGNING_KEY = "synthetic-signing";
const HTTP_FORBIDDEN = 403;
const OUTBOX_FILE = "outbox.sqlite";
const LAST_RELEASED_VERSION = 8;
const SETTINGS: CommonSettings = {
  mode: "all-in-one",
  logLevel: "debug",
  readsPerHour: 600,
  batteryThresholdPct: 20,
  staleAfterMs: 120_000,
  eventRetentionDays: 30,
};

export const HOME_ID = "location-1";
export const CONTACT_ID = "contact-1";
export const PAIRED: CloudDoorbell = {
  locationId: HOME_ID,
  deviceId: "42",
  name: "Front door",
  official: {
    accountId: "owner",
    deviceId: "partner-doorbell",
    householdId: "partner-home",
  },
};
export const UNPAIRED: CloudDoorbell = {
  locationId: HOME_ID,
  deviceId: "43",
  name: "Garden gate",
};

/** An event as an agent reads it. */
export type ReadEvent = Awaited<
  ReturnType<InquiryManager["getEvents"]>
>["data"]["events"][number];

/** An agent that keeps its cursor and reads page by page to the end. */
export interface Reader {
  /** Every event since the last call, in order. */
  read(): Promise<readonly ReadEvent[]>;
}

type StoredEvent = EventTopics["event.stored"];

interface RunningCore {
  readonly core: CoreAssembly;
  readonly store: QueryLayer;
}

interface RunningHome {
  readonly outbox: OutboxStore;
  readonly assembly: HomeAssembly;
  readonly webhook: Awaited<ReturnType<typeof startPartnerWebhook>>;
}

export interface PairedBridge {
  readonly clock: FakeClock;
  readonly cloud: SimulatedRingCloud;
  /** Every event the core stored, as it hands them to live delivery. */
  readonly stored: readonly StoredEvent[];
  readonly homeLines: readonly string[];
  /** Opens or closes the contact sensor: one LOW event while the home is disarmed. */
  setContact(open: boolean): void;
  /** Posts a callback to the core's public address and resolves with the HTTP status. */
  post(callback: SignedCallback): Promise<number>;
  /** Asks the home for the clip of a paired doorbell's event, as the core does. */
  clip(eventId: string): ReturnType<HomeMediaSource>;
  /** Hands a callback to the home itself, which keeps it although no core can be reached. */
  postAtHome(callback: SignedCallback): Promise<number>;
  /**
   * Stops the home and starts it on the same files. `fromLastRelease` puts an outbox in place as
   * the last release left it, beside the callback references that release kept. `isUnlinked` takes
   * the Ring account's grant away meanwhile. `isUnpaired` leaves the pairing out of the settings.
   */
  restartHome(options?: {
    readonly fromLastRelease?: boolean;
    readonly isUnlinked?: boolean;
    readonly isUnpaired?: boolean;
  }): Promise<void>;
  /** Gives the home these household rules, as the core sends them. */
  setRules(rules: readonly EventRule[]): Promise<void>;
  stopCore(): Promise<void>;
  startCore(): Promise<void>;
  cutLink(): void;
  restoreLink(): void;
  /** Resolves once a session is open and nothing waits at home. */
  settled(): Promise<void>;
  reader(clientId: string): Reader;
  stop(): Promise<void>;
}

/** The home's devices: two doorbells and one contact sensor, disarmed. */
export function smallHome(clock: FakeClock): ScenarioEngine {
  const device = {
    location_id: HOME_ID,
    power_mode: "wired",
    online: true,
  } as const;
  return new ScenarioEngine(clock, {
    locations: [
      {
        location_id: HOME_ID,
        name: "Test home",
        time_zone: "UTC",
        alarm_mode: "disarmed",
        ownership: "owned",
      },
    ],
    devices: [
      ...[PAIRED, UNPAIRED].map((d) => ({
        ...device,
        device_id: d.deviceId,
        name: d.name,
        type: "doorbell" as const,
        state: {},
      })),
      {
        ...device,
        device_id: CONTACT_ID,
        name: "Back door",
        type: "contact",
        state: { open: false },
      },
    ],
  });
}

function openLinks(folder: string): PilotLinks {
  const file = createHash("sha256").update(CLIENT.id).digest("hex");
  return new PilotLinks(
    join(folder, `ring-pilot-links-${file.slice(0, 16)}.sqlite`),
    CLIENT.id,
    CLIENT.secret,
  );
}

function unlinkAccount(folder: string): void {
  const links = openLinks(folder);
  links.remove(PAIRED.official?.accountId ?? "");
  links.close();
}

/** Puts an empty outbox of the last release in place, tracking history as it did. */
async function outboxOfLastRelease(
  folder: string,
  clock: FakeClock,
): Promise<void> {
  for (const end of ["", "-wal", "-shm"])
    await rm(join(folder, OUTBOX_FILE + end), { force: true });
  const layer = openSqliteQueryLayer(join(folder, OUTBOX_FILE), { clock });
  const released = OUTBOX_MIGRATIONS.slice(0, LAST_RELEASED_VERSION);
  await runMigrations(layer, released, { clock }, signal);
  const statements: SqlStatement[] = [
    {
      // Above every version the core has seen from this home.
      sql: "UPDATE state_counter SET last_version = 1000000",
      params: {},
    },
    {
      sql: "INSERT INTO catchup_mark (mark_id, last_event_at) VALUES (1, @at)",
      params: { at: clock.now() - 2 * HOUR_MS },
    },
    // It has just read every camera's community history.
    ...[PAIRED, UNPAIRED].map(({ deviceId }) => ({
      sql: "INSERT INTO camera_history_checkpoint (camera_id, scanned_at) VALUES (@deviceId, @at)",
      params: { deviceId, at: clock.now() },
    })),
  ];
  for (const statement of statements) await layer.run(statement, signal);
  await layer.close();
}

/** Saves a confirmed Ring grant, as the owner's account linking leaves it. */
function linkAccount(folder: string, now: number): void {
  const links = openLinks(folder);
  try {
    links.save({
      account: PAIRED.official?.accountId ?? "",
      masked: "a***",
      access: "test-access",
      session: "test-session",
      linkedAt: now - 48 * HOUR_MS,
      tokenExpiry: now + 48 * HOUR_MS,
      sessionExpiry: now + 48 * HOUR_MS,
      expires: now + 48 * HOUR_MS,
    });
  } finally {
    links.close();
  }
}

function pairing(startAt: number) {
  const { official, locationId, deviceId } = PAIRED;
  if (!official) throw new Error("The paired doorbell needs its official ids.");
  return {
    accountId: official.accountId,
    ringHouseholdId: official.householdId,
    ringDeviceId: official.deviceId,
    locationId,
    deviceId,
    activeFrom: new Date(startAt - 24 * HOUR_MS).toISOString(),
  };
}

/**
 * Starts the bridge at `startAt` and waits until the home is linked and tracks Ring's history.
 * With `sourceSelection: false`, Ingest does not know the doorbell is paired. It then stores the
 * community history and the callback separately, as a naive fix would.
 */
export async function startPairedBridge(
  startAt: number,
  options: { readonly sourceSelection?: boolean } = {},
): Promise<PairedBridge> {
  const clock = new FakeClock(startAt);
  const folder = await mkdtemp(join(tmpdir(), "paired-bridge-"));
  const homeLines: string[] = [];
  const loggerTo = (lines: string[]) =>
    new Logger({
      sink: (line) => lines.push(line),
      now: () => clock.now(),
      minLevel: "debug",
    });
  const coreLogger = loggerTo([]);
  const homeLogger = loggerTo(homeLines);
  const key = await generateSigningKeyPair();
  const cloud = new SimulatedRingCloud(clock, [PAIRED, UNPAIRED], SIGNING_KEY);
  const engine = smallHome(clock);
  const stored: StoredEvent[] = [];
  let running: RunningCore | undefined;
  let linkCut = false;
  let pair: LinkPair | undefined;

  async function startCore(): Promise<void> {
    const store = openSqliteQueryLayer(join(folder, "core.sqlite"), { clock });
    await runMigrations(store, CORE_MIGRATIONS, { clock }, signal);
    const core = assembleCore({
      store,
      clock,
      logger: coreLogger,
      settings: SETTINGS,
    });
    core.events.subscribe("event.stored", (event) => {
      stored.push(event);
    });
    core.start();
    running = { core, store };
    await driveUntil(clock, () => core.links.serving);
  }

  async function stopCore(): Promise<void> {
    const stopping = running;
    running = undefined;
    pair?.drop();
    await stopping?.core.stop();
    await stopping?.store.close();
  }

  function theCore(): RunningCore {
    if (!running) throw new Error("The core is stopped.");
    return running;
  }

  await startCore();
  await theCore().core.settings.requestEnrollment(
    { public_key: key.publicKey, code: CODE },
    signal,
  );
  await theCore().core.settings.approveEnrollment(
    signingKeyId(key.publicKey),
    signal,
  );

  linkAccount(folder, startAt);
  const config = partnerConfig.parse({
    clientId: CLIENT.id,
    clientSecret: CLIENT.secret,
    signingKey: SIGNING_KEY,
    port: await freePort(),
    pairs: [pairing(startAt)],
  });
  async function startHome(isUnpaired = false): Promise<RunningHome> {
    const isPaired = options.sourceSelection !== false && !isUnpaired;
    const outbox = await OutboxStore.open(
      { path: join(folder, OUTBOX_FILE), clock },
      signal,
    );
    const home = assembleHome({
      partner: (operation) => webhook.handle(operation),
      pairedCameras: isPaired ? config.pairs : [],
      ring: engine,
      push: cloud,
      history: cloud,
      ...(isPaired && {
        pairedHistory: (pair, callSignal) => webhook.history(pair, callSignal),
      }),
      outbox,
      dial: () => {
        if (!running || linkCut)
          return Promise.resolve({ kind: "unreachable" });
        pair = createLinkPair(coreLogger);
        running.core.links.accept(pair.acceptor);
        return Promise.resolve({ kind: "connected", link: pair.dialer });
      },
      identity: { key, enrollmentCode: CODE, connectorVersion: "0.1.0" },
      clock,
      logger: homeLogger,
    });
    const webhook = await startPartnerWebhook(
      config,
      folder,
      home.ingest,
      clock,
      homeLogger,
      cloud.fetch,
    );
    home.start();
    return { outbox, assembly: home, webhook };
  }

  async function stopHome(): Promise<void> {
    await home.webhook.close();
    const stopping = home.assembly.stop();
    pair?.drop();
    await driveFor(clock, 1_000);
    await stopping;
    await home.outbox.close();
  }

  let home = await startHome();

  const settled = async () => {
    await driveUntil(
      clock,
      async () =>
        running?.core.links.pairedSession !== undefined &&
        (await home.outbox.depth(signal)) === 0,
    );
  };
  await settled();
  await driveUntil(
    clock,
    async () => (await home.outbox.catchupStart(signal)) !== undefined,
  );
  await settled();

  const ingress = ringIngress(
    (operation, callSignal) =>
      running?.core.links.pairedSession?.partnerCall(operation, callSignal) ??
      Promise.resolve({ status: 503 }),
  );

  return {
    clock,
    cloud,
    stored,
    homeLines,
    setContact: (open) => {
      engine.apply({
        kind: "device",
        deviceId: CONTACT_ID,
        changes: { state: { open } },
      });
    },
    post: async ({ body, signature }) => {
      // A stopped Azure site answers 403 itself, and Ring does not retry a 4xx.
      if (!running) return HTTP_FORBIDDEN;
      let status: number | undefined;
      const answered = Promise.resolve(
        ingress.request("/ring/webhook", {
          method: "POST",
          headers: { "x-signature": signature },
          body,
        }),
      ).then((answer) => {
        status = answer.status;
      });
      // The callback waits for its turn at Ring on the fake clock.
      await driveUntil(clock, () => status !== undefined);
      await answered;
      return status ?? 0;
    },
    clip: async (eventId) => {
      const work = home.webhook.mediaSource(
        {
          requestId: randomUUID(),
          householdId: HOME_ID,
          cameraId: PAIRED.deviceId,
          eventId,
          kind: "clip",
          hasSound: false,
        },
        signal,
      );
      // The requests wait on the fake clock, and measuring the video takes real time.
      for (;;) {
        const pause = new Promise<undefined>((resolve) =>
          setTimeout(resolve, 5, undefined),
        );
        const answer = await Promise.race([work, pause]);
        if (answer) return answer;
        await clock.advance(DRIVE_STEP_MS);
      }
    },
    postAtHome: async ({ body, signature }) => {
      let status: number | undefined;
      const answered = home.webhook
        .handle({
          kind: "webhook",
          signature,
          payload: Buffer.from(body).toString("base64"),
        })
        .then((answer) => {
          status = answer.status;
        });
      await driveUntil(clock, () => status !== undefined);
      await answered;
      return status ?? 0;
    },
    restartHome: async (options = {}) => {
      await stopHome();
      if (options.fromLastRelease) await outboxOfLastRelease(folder, clock);
      if (options.isUnlinked) unlinkAccount(folder);
      home = await startHome(options.isUnpaired);
    },
    setRules: (rules) => home.assembly.ingest.updateEventRules(rules),
    stopCore,
    startCore,
    cutLink: () => {
      linkCut = true;
      pair?.drop();
    },
    restoreLink: () => {
      linkCut = false;
    },
    settled,
    reader: (clientId) => {
      let cursor: string | undefined;
      return {
        read: async () => {
          const events: ReadEvent[] = [];
          for (;;) {
            const reply = await theCore().core.inquiry.getEvents(
              { location_id: HOME_ID, limit: 2, ...(cursor && { cursor }) },
              clientId,
              signal,
            );
            cursor = reply.data.next_cursor;
            if (reply.data.events.length === 0) return events;
            events.push(...reply.data.events);
          }
        },
      };
    },
    stop: async () => {
      await stopHome();
      await stopCore();
      await rm(folder, { recursive: true, force: true });
    },
  };
}
