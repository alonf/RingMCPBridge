import { rulesRevision } from "../../access/settings/index.ts";
import type { EventRule } from "../../../utilities/config/index.ts";
import { createHash, randomUUID } from "node:crypto";
import type { DirectRead } from "../../../connector/clients/core-link/messages/index.ts";
import {
  capturedFromCamera,
  type DirectResult,
} from "../../clients/connector-link/messages/index.ts";
import { readFile } from "node:fs/promises";
import {
  jpegSize,
  MediaRepresentationUnavailable,
} from "../../access/media/index.ts";
import type {
  EventMedia,
  EventMediaKey,
  MediaContent,
  MediaItem,
  MediaTickets,
} from "../../access/media/index.ts";
import type {
  ListedAgent,
  MediaPermissions,
  CameraChange,
  SettingsStore,
} from "../../access/settings/index.ts";
import type { StateStore } from "../../access/state/index.ts";
import { untilAborted } from "../../../utilities/query-layer/index.ts";

type CaptureTool = "get_frame" | "get_burst" | "get_clip";
interface CaptureInput {
  device_id?: string;
  event_id?: string;
  seconds?: number;
  count?: number;
  max_age_s?: number;
  fresh?: boolean;
  cacheOnly?: boolean;
}
export interface ShareRequest {
  location_id: string;
  device_id: string;
  event_id: string;
  receiver_id: string;
  kind: "photo" | "clip";
}
/** A still for an external service, which may be larger than an agent's (FR-016). */
export type MediaVariant = "service";
export type EventMediaRequest = Omit<EventMediaKey, "capturedAt"> & {
  readonly variant?: MediaVariant;
};
/** An event source must resolve the exact source tuple and sound policy; it supplies no public download URL. */
export type EventMediaSource = (
  key: EventMediaRequest,
  signal: AbortSignal,
) => Promise<
  | { status: "pending" | "missing" | "busy" }
  | {
      status: "available";
      capturedAt: number;
      load: (signal: AbortSignal) => Promise<MediaContent>;
    }
>;
const MAX_INLINE_PHOTO_BYTES = 1024 * 1024;
/** The largest photo that each kind of receiver may get, by link or inline (FR-016). */
const MAX_PHOTO_PX = {
  agent: { width: 1280, height: 1280 },
  service: { width: 1920, height: 1080 },
} as const;
/** A JPEG states its size near the start. A photo that does not is refused. */
const PHOTO_HEADER_BYTES = 256 * 1024;
const denialReasons = {
  item_unavailable: "The event media item is no longer available.",
  item_grant_invalid: "The item grant expired or no longer matches.",
  recorded_sound_disabled: "Recorded sound is disabled for this camera.",
  requester_missing_read: "Requester lacks household read access.",
  household_unknown: "Household is unknown.",
  camera_unknown: "Camera is unknown.",
  device_not_camera: "Device is not a camera or doorbell.",
  household_mismatch: "Camera belongs to another household.",
  receiver_unknown: "Receiving service is not registered.",
  receiver_revoked: "Receiving service was revoked.",
  receiver_missing_media: "Receiving service is not listed for media.",
  camera_disabled: "Media is disabled for this camera.",
  approval_missing: "No saved approval for this camera and service.",
  photo_too_large: "The photo is larger than this receiver may get.",
  approval_changed: "Permission changed during the handoff.",
} as const;
type DenialReason = keyof typeof denialReasons;
export class ConnectorBusy extends Error {}
export class MediaDenied extends Error {
  readonly reason: DenialReason | undefined;
  constructor(message?: string, reason?: DenialReason) {
    super(message);
    this.reason = reason;
  }
}
function denied(reason: DenialReason) {
  return new MediaDenied(denialReasons[reason], reason);
}
function receiverReason(
  agent: ListedAgent | undefined,
): DenialReason | undefined {
  if (!agent) return "receiver_unknown";
  if (agent.revoked_at !== undefined) return "receiver_revoked";
  if (!agent.scopes.includes("media")) return "receiver_missing_media";
  return undefined;
}
function cameraReason(
  enabled: boolean,
  approved: boolean,
): DenialReason | undefined {
  if (!enabled) return "camera_disabled";
  if (!approved) return "approval_missing";
  return undefined;
}

export class MediaSettingsUnavailable extends Error {}
interface Dependencies {
  lifetime: {
    readonly signal: AbortSignal;
    track<T>(work: Promise<T>): Promise<T>;
  };
  media: EventMedia;
  permissions: MediaPermissions;
  tickets: MediaTickets;
  state: StateStore;
  settings: SettingsStore;
  source?: EventMediaSource;
  /** Whether the home connector can fetch the larger still now. */
  canFetchServiceStill?: () => boolean;
  rulesChanged?: () => Promise<void>;
  deploymentRules?: readonly EventRule[] | undefined;
  canDirect?: () => boolean;
  direct?: (read: DirectRead, signal: AbortSignal) => Promise<DirectResult>;
  locateEvent?: (
    id: string,
    signal: AbortSignal,
  ) => Promise<{ location_id: string; device_id: string } | undefined>;
  sharedPersonEventsAllowed: boolean;
  publicUrl: string;
  eventMatches: (
    home: string,
    camera: string,
    event: string,
    signal: AbortSignal,
  ) => Promise<boolean>;
}
function isCamera(type: string) {
  return type === "camera" || type === "doorbell";
}
export function effectiveReceiverAccess(
  agent: ListedAgent | undefined,
  enabled: boolean,
  approved: boolean,
) {
  const reason = receiverReason(agent) ?? cameraReason(enabled, approved);
  return reason ? denialReasons[reason] : undefined;
}
/** Coordinates the same owner policy for issuance, cached hits and each receiver read. */
export class MediaHandoff {
  private readonly deps: Dependencies;
  private readonly preparing = new Set<string>();
  constructor(deps: Dependencies) {
    this.deps = deps;
  }
  async options(signal: AbortSignal) {
    const { state, settings } = this.deps;
    const [locations, devices, agents, denials] = await Promise.all([
      state.locations(signal),
      state.devices({}, signal),
      settings.agents(signal),
      this.deps.tickets.recentShareDenials(signal),
    ]);
    return {
      sharedPersonEventsAllowed: this.deps.sharedPersonEventsAllowed,
      locations,
      denials,
      agents,
      cameras: devices.filter((d) => isCamera(d.type)),
      receivers: agents.filter(
        (a) => a.revoked_at === undefined && a.scopes.includes("media"),
      ),
    };
  }
  camera(home: string, device: string, signal: AbortSignal) {
    return this.deps.permissions.camera(home, device, signal);
  }
  async save(
    home: string,
    device: string,
    receiver: string,
    change: CameraChange,
    signal: AbortSignal,
  ) {
    try {
      const location = await this.checkCamera(home, device, signal);
      if (
        location.ownership === "shared" &&
        !this.deps.sharedPersonEventsAllowed &&
        (change.personAction === "push" || change.personAction === "store_only")
      ) {
        throw new MediaDenied(
          "The shared-household deployment setting blocks person detections.",
        );
      }
      if (change.approved && receiver)
        await this.checkReceiver(receiver, signal);
      if (change.receivers !== undefined) {
        const current = await this.camera(home, device, signal);
        const desired = new Set(change.receivers);
        const add = [...desired].filter((id) => !current.approvals.has(id));
        const remove = [...current.approvals.keys()].filter(
          (id) => !desired.has(id),
        );
        await Promise.all(add.map((id) => this.checkReceiver(id, signal)));
        change = { ...change, add, remove };
      }
    } catch (cause) {
      if (cause instanceof MediaDenied) throw cause;
      throw new MediaSettingsUnavailable(
        "The camera settings could not be checked.",
        { cause },
      );
    }
    return this.deps.permissions.save(home, device, receiver, change, signal);
  }
  private async checkCamera(home: string, device: string, signal: AbortSignal) {
    const [location, camera] = await Promise.all([
      this.deps.state.location(home, signal),
      this.deps.state.device(device, signal),
    ]);
    if (!location) throw denied("household_unknown");
    if (!camera) throw denied("camera_unknown");
    if (!isCamera(camera.type)) throw denied("device_not_camera");
    if (camera.location_id !== home) throw denied("household_mismatch");
    return location;
  }
  private async checkReceiver(receiver: string, signal: AbortSignal) {
    const agent = await this.deps.settings.agent(receiver, signal);
    const reason = receiverReason(agent);
    if (reason) throw denied(reason);
    return { isExternalService: agent?.externalService === true };
  }
  private async access(
    home: string,
    device: string,
    receiver: string,
    signal: AbortSignal,
  ) {
    const [location, policy, { isExternalService }] = await Promise.all([
      this.checkCamera(home, device, signal),
      this.camera(home, device, signal),
      this.checkReceiver(receiver, signal),
    ]);
    const approval = policy.approvals.get(receiver);
    if (!policy.enabled) throw denied("camera_disabled");
    if (!approval) throw denied("approval_missing");
    return { policy, approval, isExternalService, zone: location.time_zone };
  }
  async householdFilters(signal: AbortSignal) {
    const saved = await this.deps.settings.eventRules(signal);
    return {
      saved,
      defaults: this.deps.deploymentRules ?? [],
      revision: rulesRevision(saved),
    };
  }
  async changeRule(
    rule: EventRule,
    remove: boolean,
    revision: string,
    signal: AbortSignal,
  ) {
    if (!(await this.deps.state.location(rule.location_id, signal)))
      throw denied("household_unknown");
    if ("camera_id" in rule)
      await this.checkCamera(rule.location_id, rule.camera_id, signal);
    const result = await this.deps.settings.changeEventRule(
      rule,
      remove,
      revision,
      signal,
    );
    if (result === "saved") await this.deps.rulesChanged?.();
    return result;
  }
  get supportsDirect() {
    return this.deps.canDirect?.() ?? false;
  }
  direct(
    input: CaptureInput,
    tool: CaptureTool,
    client: string,
    requestSignal: AbortSignal,
    requesterCanRead: boolean,
    onDispatch?: () => void,
  ) {
    const signal = AbortSignal.any([requestSignal, this.deps.lifetime.signal]);
    signal.throwIfAborted();
    return this.deps.lifetime.track(
      this.capture(input, tool, client, signal, requesterCanRead, onDispatch),
    );
  }
  private async capture(
    input: CaptureInput,
    tool: CaptureTool,
    client: string,
    signal: AbortSignal,
    requesterCanRead: boolean,
    onDispatch?: () => void,
  ) {
    const deps = this.deps;
    if (input.event_id && !requesterCanRead) {
      await deps.tickets.audit(
        {
          event_id: input.event_id,
          requester: client,
          receiver: client,
          operation: "share",
          outcome: "denied",
          denialReason: "requester_missing_read",
        },
        signal,
      );
      throw denied("requester_missing_read");
    }
    const event = input.event_id
      ? await deps.locateEvent?.(input.event_id, signal)
      : undefined;
    const id = event?.device_id ?? input.device_id;
    const camera = id && (await deps.state.device(id, signal));
    if (
      !camera ||
      (input.event_id && event?.location_id !== camera.location_id)
    )
      return { status: "unavailable", code: "NOT_FOUND" } as const;
    const home = camera.location_id,
      device = camera.device_id;
    const auditFailure = (outcome: "denied" | "incomplete", reason: string) =>
      deps.tickets.audit(
        {
          location_id: home,
          device_id: device,
          requester: client,
          receiver: client,
          ...(input.event_id && { event_id: input.event_id }),
          operation: "share",
          outcome,
          denialReason: reason,
        },
        AbortSignal.timeout(30_000),
      );
    const captureAccess = async () => {
      try {
        return await this.access(home, device, client, signal);
      } catch (error) {
        if (error instanceof MediaDenied && error.reason)
          await auditFailure("denied", error.reason);
        throw error;
      }
    };
    const access = await captureAccess();
    const base = {
      householdId: home,
      cameraId: device,
      batteryCap: access.policy.batteryCap ?? 6,
    };
    let read: DirectRead;
    if (tool === "get_frame")
      read = {
        operation: "frame",
        ...base,
        fresh: input.fresh ?? false,
        cacheOnly: input.cacheOnly ?? false,
        ...(input.max_age_s !== undefined && { maxAge: input.max_age_s }),
      };
    else if (tool === "get_burst")
      read = { operation: "burst", ...base, count: input.count ?? 5 };
    else if (input.event_id)
      read = {
        operation: "event_clip",
        householdId: home,
        cameraId: device,
        eventId: input.event_id,
        sound: access.policy.sound,
      };
    else
      read = {
        operation: "clip",
        ...base,
        seconds: input.seconds ?? 1,
        sound: access.policy.sound,
      };
    signal.throwIfAborted();
    onDispatch?.();
    const result = await deps.direct?.(read, signal);
    if (!result || result.status === "history")
      return { status: "unavailable", code: "HOME_OFFLINE" } as const;
    if (result.status === "unavailable") return result;
    if (read.operation === "frame" && read.fresh && result.source === "cached")
      return {
        status: "unavailable",
        code: "SNAPSHOT_BLOCKED",
        captureStarted: false,
      } as const;
    const verify = async () => {
      const current = await captureAccess();
      if (
        current.policy.generation !== access.policy.generation ||
        current.approval !== access.approval
      ) {
        await auditFailure("denied", "approval_changed");
        throw denied("approval_changed");
      }
    };
    await verify();
    const captureStarted = capturedFromCamera(result);
    if (result.hasSound && !access.policy.sound) {
      await auditFailure("denied", "recorded_sound_disabled");
      throw denied("recorded_sound_disabled");
    }
    if (
      tool === "get_clip" &&
      (!result.clip || result.duration === undefined)
    ) {
      await auditFailure("incomplete", "clip_unavailable");
      return {
        status: "unavailable",
        code: "RING_UNAVAILABLE",
        captureStarted,
      } as const;
    }
    let capturedAt = result.capturedAt;
    const captureId = input.event_id ?? randomUUID();
    let uri: string | undefined, itemId: string | undefined;
    if (result.clip && tool === "get_clip") {
      const bytes = Buffer.from(result.clip, "base64");
      const key = {
        householdId: home,
        cameraId: device,
        eventId: captureId,
        kind: "clip" as const,
        capturedAt: result.capturedAt,
        hasSound: !!result.hasSound,
      };
      const writer = { started: false };
      const load = () => {
        writer.started = true;
        return Promise.resolve({ length: bytes.length, body: [bytes] });
      };
      let item = await deps.media.stage(key, load, signal);
      if (!writer.started && item.status === "ready") {
        // A second producer may have encoded the exact event differently. Keep
        // its original item and stage these bytes under their own stable identity.
        const stored =
          item.length === bytes.length
            ? await deps.media.read(item.id, 0, item.length, signal)
            : undefined;
        if (!stored || !bytes.equals(stored)) {
          const digest = createHash("sha256").update(bytes).digest("hex");
          item = await deps.media.stage(key, load, signal, digest);
        }
      }
      if (item.status !== "ready")
        return {
          status: "unavailable",
          code: "MEDIA_PENDING",
          captureStarted,
        } as const;
      capturedAt = item.capturedAt;
      await verify();
      const ticket = await deps.tickets.issue(
        item.id,
        client,
        access.policy.generation,
        access.approval,
        item.expiresAt,
        signal,
      );
      const url = new URL("/media/items/" + item.id, deps.publicUrl);
      url.searchParams.set("grant", ticket.token);
      uri = url.href;
      itemId = item.id;
    }
    await deps.tickets.audit(
      {
        location_id: home,
        device_id: device,
        event_id: captureId,
        requester: client,
        receiver: client,
        operation: "share",
        outcome: "allowed",
        ...(itemId && { item: itemId }),
      },
      signal,
    );
    return {
      status: "ready",
      frames: result.frames,
      zone: access.zone,
      capturedAt,
      source: result.source,
      data: {
        device_id: device,
        media_id: itemId ?? captureId,
        ...(tool === "get_frame" && { source: result.source }),
        ...(tool === "get_burst" && {
          frames: result.frames.map((frame, i) => ({
            media_id: captureId + "-" + String(i),
            offset_ms: frame.offset_ms,
          })),
        }),
        ...(uri && {
          uri,
          mime_type: "video/mp4",
          duration_s: result.duration,
          has_sound: !!result.hasSound,
          key_frame_count: result.frames.length,
        }),
      },
    } as const;
  }
  async testImage(
    home: string,
    camera: string,
    receiver: string,
    signal: AbortSignal,
  ) {
    const entry = {
      location_id: home,
      device_id: camera,
      requester: receiver,
      receiver,
      operation: "test_image" as const,
    };
    let zone: string;
    try {
      ({ zone } = await this.access(home, camera, receiver, signal));
    } catch (error) {
      if (error instanceof MediaDenied)
        await this.deps.tickets.audit(
          {
            ...entry,
            outcome: "denied",
            ...(error.reason && { denialReason: error.reason }),
          },
          AbortSignal.timeout(30_000),
        );
      throw error;
    }
    const image = await readFile(
      new URL("./delivery-test.jpg", import.meta.url),
      { signal },
    );
    await this.deps.tickets.audit({ ...entry, outcome: "allowed" }, signal);
    return { image, zone };
  }
  async share(
    input: ShareRequest,
    requester: string,
    requestSignal: AbortSignal,
    requesterCanRead: boolean,
    onStageStarted: () => void,
  ) {
    const { lifetime } = this.deps;
    const signal = AbortSignal.any([requestSignal, lifetime.signal]);
    signal.throwIfAborted();
    return lifetime.track(
      this.shareApproved(
        input,
        requester,
        signal,
        requesterCanRead,
        onStageStarted,
      ).catch(async (error: unknown) => {
        if (error instanceof MediaDenied)
          await this.deps.tickets.audit(
            {
              ...input,
              receiver: input.receiver_id,
              requester,
              operation: "share",
              outcome: "denied",
              ...(error.reason && { denialReason: error.reason }),
            },
            AbortSignal.timeout(30_000),
          );
        throw error;
      }),
    );
  }
  private async shareApproved(
    input: ShareRequest,
    requester: string,
    signal: AbortSignal,
    requesterCanRead: boolean,
    onStageStarted: () => void,
  ) {
    if (!requesterCanRead) throw denied("requester_missing_read");
    const { location_id, device_id, event_id, receiver_id } = input;
    const access = await this.access(
      location_id,
      device_id,
      receiver_id,
      signal,
    );
    if (
      !(await this.deps.eventMatches(location_id, device_id, event_id, signal))
    )
      return undefined;
    const key = {
      householdId: location_id,
      cameraId: device_id,
      eventId: event_id,
      kind: input.kind === "photo" ? ("frame" as const) : ("clip" as const),
      hasSound: input.kind === "clip" && access.policy.sound,
    };
    const isServiceStill =
      key.kind === "frame" &&
      access.isExternalService &&
      (await this.hasServiceStill(key, signal));
    const item = await this.resolve(
      { ...key, ...(isServiceStill && { variant: "service" }) },
      signal,
      onStageStarted,
    );
    if (!item) return undefined;
    const identity = { location_id, device_id, event_id };
    if (item === "pending" || item.status === "pending")
      return {
        zone: access.zone,
        data: { ...identity, status: "pending" as const },
      };
    const current = await this.access(
      location_id,
      device_id,
      receiver_id,
      signal,
    );
    if (
      current.approval !== access.approval ||
      current.policy.generation !== access.policy.generation
    )
      throw denied("approval_changed");
    await this.requireFit(item, current, signal);
    const ticket = await this.deps.tickets.issue(
      item.id,
      receiver_id,
      current.policy.generation,
      current.approval,
      item.expiresAt,
      signal,
    );
    const uri = new URL("/media/items/" + item.id, this.deps.publicUrl);
    uri.searchParams.set("grant", ticket.token);
    await this.deps.tickets.audit(
      {
        ...identity,
        item: item.id,
        receiver: receiver_id,
        requester,
        operation: "share",
        outcome: "allowed",
      },
      signal,
    );
    // Inline bytes only for the authenticated receiver itself. External services always use
    // the protected item URL. Bound the inline response independently of storage. A model reads
    // an inline image, so it keeps the agents' limit whoever asks.
    let image: Buffer | undefined;
    if (
      receiver_id === requester &&
      !current.isExternalService &&
      item.kind === "frame" &&
      item.length <= MAX_INLINE_PHOTO_BYTES &&
      (await this.fits(item, "agent", signal))
    ) {
      const bytes = await this.read(
        item,
        requester,
        ticket.token,
        0,
        item.length,
        signal,
      );
      if (bytes.byteLength !== item.length)
        throw new Error("Incomplete inline photo.");
      image = Buffer.from(bytes);
    }
    return {
      image,
      zone: current.zone,
      data: {
        ...identity,
        status: "ready" as const,
        item_id: item.id,
        source: "event" as const,
        uri: uri.href,
        mime_type:
          item.kind === "frame"
            ? ("image/jpeg" as const)
            : ("video/mp4" as const),
        captured_at: new Date(item.capturedAt).toISOString(),
        expires_at: new Date(ticket.expiresAt).toISOString(),
      },
    };
  }
  /** One that is stored can be served while the home is away. */
  private async hasServiceStill(
    key: EventMediaRequest,
    signal: AbortSignal,
  ): Promise<boolean> {
    if (this.deps.canFetchServiceStill?.()) return true;
    return Boolean(await this.deps.media.find(key, signal, "service"));
  }
  private async requireFit(
    item: MediaItem,
    { isExternalService }: { readonly isExternalService: boolean },
    signal: AbortSignal,
  ): Promise<void> {
    const receiver = isExternalService ? "service" : "agent";
    if (!(await this.fits(item, receiver, signal)))
      throw denied("photo_too_large");
  }
  /** Read from the file itself: Ring may return another size than the one requested. */
  private async fits(
    item: MediaItem,
    receiver: keyof typeof MAX_PHOTO_PX,
    signal: AbortSignal,
  ): Promise<boolean> {
    if (item.kind !== "frame") return true;
    const length = Math.min(item.length, PHOTO_HEADER_BYTES);
    const bytes = await this.deps.media.read(item.id, 0, length, signal);
    if (!bytes) throw denied("item_unavailable");
    const size = jpegSize(bytes);
    const limit = MAX_PHOTO_PX[receiver];
    return (
      size !== undefined &&
      size.width <= limit.width &&
      size.height <= limit.height
    );
  }
  private async resolve(
    request: EventMediaRequest,
    signal: AbortSignal,
    onStageStarted: () => void,
  ) {
    const { variant, ...key } = request;
    const stored = await this.deps.media.find(key, signal, variant);
    if (stored) return stored;
    const source = this.deps.source;
    if (!source) return undefined;
    const identity = JSON.stringify([
      key.householdId,
      key.cameraId,
      key.eventId,
      key.kind,
      key.hasSound,
      variant,
    ]);
    if (this.preparing.has(identity)) return "pending" as const;
    this.preparing.add(identity);
    try {
      const result = await untilAborted(source(request, signal), signal);
      if (result.status === "available") {
        signal.throwIfAborted();
        onStageStarted();
        return await this.deps.media.stage(
          { ...key, capturedAt: result.capturedAt },
          result.load,
          signal,
          variant,
        );
      }
      if (result.status === "busy") throw new ConnectorBusy();
      return result.status === "pending" ? ("pending" as const) : undefined;
    } catch (error) {
      if (error instanceof MediaRepresentationUnavailable) return undefined;
      throw error;
    } finally {
      this.preparing.delete(identity);
    }
  }
  async authorize(
    itemId: string,
    receiver: string,
    grant: string,
    signal: AbortSignal,
  ) {
    const item = await this.deps.media.ready(itemId, signal);
    if (!item) throw denied("item_unavailable");
    const access = await this.access(
      item.householdId,
      item.cameraId,
      receiver,
      signal,
    );
    const { policy, approval } = access;
    if (item.hasSound && !policy.sound) throw denied("recorded_sound_disabled");
    if (
      !(await this.deps.tickets.valid(
        grant,
        itemId,
        receiver,
        policy.generation,
        approval,
        signal,
      ))
    )
      throw denied("item_grant_invalid");
    await this.requireFit(item, access, signal);
    return item;
  }
  async auditFetch(
    itemId: string,
    receiver: string,
    outcome: "allowed" | "denied" | "incomplete" | "range_rejected",
    signal: AbortSignal,
    knownItem?: MediaItem,
    operation: "fetch" | "owner_playback" = "fetch",
  ) {
    const item =
      knownItem ?? (await this.deps.media.auditIdentity(itemId, signal));
    // An unknown item cannot disclose media. Audit attempts against known items.
    if (!item) return;
    return this.deps.tickets.audit(
      {
        item: itemId,
        receiver,
        requester: receiver,
        operation,
        outcome,
        location_id: item.householdId,
        device_id: item.cameraId,
        event_id: item.eventId,
      },
      signal,
    );
  }
  async read(
    item: MediaItem,
    receiver: string,
    grant: string,
    start: number,
    length: number,
    signal: AbortSignal,
    firstChunk = true,
    operation: "fetch" | "owner_playback" = "fetch",
  ) {
    const bytes = await this.deps.media.read(item.id, start, length, signal);
    if (!bytes) throw denied("item_unavailable");
    // Commit access just before the first bytes. The store still checks the
    // item's retention and deletion state on every subsequent read.
    if (firstChunk) {
      await this.authorize(item.id, receiver, grant, signal);
      await this.auditFetch(
        item.id,
        receiver,
        "allowed",
        signal,
        item,
        operation,
      );
    }
    return bytes;
  }
}
