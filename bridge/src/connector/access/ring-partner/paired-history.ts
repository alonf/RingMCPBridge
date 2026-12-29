// A paired camera's own evidence, for recovery after an outage (iteration 005, R02): Ring's
// official recordings, and the signed callbacks this home already keeps. Everything is read under
// the camera's current account link and checked against its household (K7).
import { z } from "zod";
import type { RecordingCallback } from "./camera-callback.ts";
import type { HistoryReference, PairedReference } from "./links.ts";
import type { CameraPair } from "./pairings.ts";
import type { RecordingRead, RecordingRow } from "./recording-history.ts";

type Kind = RecordingCallback["kind"];

/** A paired camera under its current account link. */
export interface PairedCameraLink {
  readonly route: {
    readonly account: string;
    readonly linkedAt: number;
    readonly householdId: string;
    readonly deviceId: string;
  };
  /** Nothing older is read: the later of the account link and the start of the pairing. */
  readonly activeSince: number;
  /** Whether the same account link still stands. Checked again just before an event is kept. */
  isCurrent(): boolean;
  /** The callbacks kept since a time, with their event ids, oldest first. */
  callbacks(
    since: number,
  ): readonly { eventId: string; reference: PairedReference }[];
  recordings(
    kind: Kind,
    since: number,
    signal: AbortSignal,
  ): Promise<RecordingRead>;
  /** Asks Ring whether the camera is still in the paired household. */
  isInHousehold(signal: AbortSignal): Promise<boolean>;
  /** Keeps the private reference of an event that only history shows. */
  remember(reference: HistoryReference): void;
  /**
   * The recordings remembered since a time. One can be missing in the outbox, when the home stopped
   * between the two files (K6). It can be from before `activeSince`: only its start tells then that
   * it must not be used.
   */
  remembered(kind: Kind, since: number): readonly RecordingRow[];
}

/** Opens a paired camera's evidence, or `undefined` when its account is not linked. */
export type PairedHistory = (
  pair: CameraPair,
  signal: AbortSignal,
) => Promise<PairedCameraLink | undefined>;

/** What the evidence is read through. */
export interface PairedHistoryParts {
  /** The pairing's current grant, from the account linking pages. */
  readonly grant: (pair: CameraPair) => Promise<
    | {
        readonly access: string;
        readonly linkedAt: number;
        readonly isCurrent: () => boolean;
      }
    | undefined
  >;
  readonly ring: {
    recordings(
      token: string,
      deviceId: string,
      kind: Kind,
      since: number,
      signal: AbortSignal,
    ): Promise<RecordingRead>;
    currentCameraHousehold(
      token: string,
      deviceId: string,
      signal: AbortSignal,
      priority: "background",
    ): Promise<string | undefined>;
  };
  readonly store: {
    callbacksSince(
      account: string,
      since: number,
    ): { eventId: string; reference: PairedReference }[];
    saveHistoryRecording(reference: HistoryReference): void;
    historySince(account: string, since: number): readonly PairedReference[];
  };
}

const time = z.iso.datetime().transform((at) => Date.parse(at));

export function pairedHistory(parts: PairedHistoryParts): PairedHistory {
  const { grant, ring, store } = parts;
  return async (pair, signal) => {
    const current = await grant(pair);
    signal.throwIfAborted();
    if (!current) return undefined;
    const { access, linkedAt, isCurrent } = current;
    const {
      accountId: account,
      ringDeviceId: deviceId,
      ringHouseholdId: householdId,
    } = pair;
    const isThisCamera = (reference: PairedReference) =>
      reference.deviceId === deviceId && reference.householdId === householdId;
    const activeSince = Math.max(linkedAt, time.parse(pair.activeFrom));
    return {
      route: { account, linkedAt, householdId, deviceId },
      activeSince,
      isCurrent,
      callbacks: (since) =>
        store
          .callbacksSince(account, Math.max(since, activeSince))
          .filter(({ reference }) => isThisCamera(reference)),
      recordings: (kind, since, readSignal) =>
        ring.recordings(access, deviceId, kind, since, readSignal),
      isInHousehold: async (readSignal) =>
        (await ring.currentCameraHousehold(
          access,
          deviceId,
          readSignal,
          "background",
        )) === householdId,
      remember: (reference) => {
        store.saveHistoryRecording(reference);
      },
      remembered: (kind, since) =>
        store
          .historySince(account, since)
          .filter((found) => found.kind === kind && isThisCamera(found))
          .map(recordingOf),
    };
  };
}

function recordingOf(reference: PairedReference): RecordingRow {
  const { eventId, time: startedAt, endedAt, components, subType } = reference;
  return {
    ...{ sourceId: eventId, startedAt, endedAt: endedAt ?? startedAt },
    ...{ lens: components[0], subType },
  };
}
