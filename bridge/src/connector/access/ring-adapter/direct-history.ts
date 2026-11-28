import { createHash } from "node:crypto";
import { z } from "zod";
import type { DirectRead } from "../../clients/core-link/messages/index.ts";
import type { DirectResult } from "../../../core/clients/connector-link/messages/index.ts";
import type { RingApiAdapter } from "./ring-api-adapter.ts";
import {
  eventAction,
  type EventRule,
} from "../../../utilities/config/index.ts";

const object = z.record(z.string(), z.unknown());
function string(value: unknown) {
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : undefined;
}
function instant(value: unknown) {
  if (typeof value === "number") return value < 1e11 ? value * 1000 : value;
  return typeof value === "string" ? Date.parse(value) : NaN;
}
function entry(raw: unknown, camera: boolean) {
  const data = object.safeParse(raw);
  if (!data.success) return;
  const payload = object.safeParse(data.data.body);
  const value = payload.success ? payload.data : data.data;
  const at = instant(
    value.created_at ??
      value.timestamp ??
      value.createdAt ??
      value.time ??
      data.data.timestamp,
  );
  if (!Number.isSafeInteger(at)) return;
  const device = string(value.doorbot_id ?? value.zid ?? value.device_id);
  const kind =
    string(
      value.kind ?? value.eventType ?? value.event ?? data.data.datatype,
    ) ?? "ring.other";
  const id =
    string(value.ding_id_str ?? value.event_id ?? value.id) ??
    createHash("sha256").update(JSON.stringify(value)).digest("hex");
  return {
    id: (camera ? "camera." : "alarm.") + id,
    at,
    kind: kind.slice(0, 128),
    summary: (string(value.description ?? value.summary) ?? kind).slice(
      0,
      1000,
    ),
    ...(device && { device_id: device }),
  };
}
type HistoryPort = Pick<
  RingApiAdapter,
  "cameraHistoryPage" | "alarmHistory" | "devices"
>;
const HUB_LIMIT = 100;
const anchor = (row: unknown) =>
  createHash("sha256").update(JSON.stringify(row)).digest("hex");

// Ring's hub endpoint uses a moving offset. Re-read the last accepted row and find its
// fingerprint before advancing, so a newly prepended event cannot duplicate a page.
async function alarmPage(
  ring: HistoryPort,
  home: string,
  page: string | undefined,
  signal: AbortSignal,
) {
  const match = page ? /^(\d+):([0-9a-f]{64})$/.exec(page) : null;
  if (page && !match) throw new Error("Invalid alarm history cursor.");
  const offset = Number(match?.[1] ?? 0);
  if (!Number.isSafeInteger(offset) || offset < 0)
    throw new Error("Invalid history offset.");
  const rows = await ring.alarmHistory(home, offset, signal);
  const last = rows.at(-1);
  const index = match ? rows.findIndex((row) => anchor(row) === match[2]) : -1;
  if (match && index === -1) {
    if (rows.length < HUB_LIMIT)
      throw new Error("Ring history changed during paging.");
    return {
      rows: [],
      next: String(offset + rows.length) + ":" + String(match[2]),
    };
  }
  const next =
    rows.length >= HUB_LIMIT && last !== undefined
      ? String(offset + rows.length - 1) + ":" + anchor(last)
      : undefined;
  return { rows: rows.slice(index + 1), next };
}

function entriesFrom(row: unknown, camera: boolean) {
  const outer = object.safeParse(row);
  if (!outer.success) return [];
  const items: unknown[] = Array.isArray(outer.data.body)
    ? outer.data.body
    : [outer.data.body];
  return items.flatMap((body) => {
    const parsed = entry({ ...outer.data, body }, camera);
    return parsed ? [parsed] : [];
  });
}

/** One bounded provider page per call. Only normalized public fields cross the link. */
export async function directHistory(
  ring: HistoryPort,
  req: Extract<DirectRead, { operation: "history" }>,
  rules: readonly EventRule[] | undefined,
  signal: AbortSignal,
): Promise<DirectResult> {
  const camera = req.phase === "camera";
  const { rows, next } = camera
    ? await ring
        .cameraHistoryPage(req.householdId, req.page, signal)
        .then((page) => ({
          rows: page.events,
          next: page.meta?.pagination_key,
        }))
    : await alarmPage(ring, req.householdId, req.page, signal);
  const devices =
    !camera &&
    rules?.some(
      (rule) => rule.location_id === req.householdId && "sensor_type" in rule,
    )
      ? new Map(
          (await ring.devices(req.householdId, signal)).map((device) => [
            device.device_id,
            device.type,
          ]),
        )
      : undefined;
  const entries = rows
    .flatMap((row) => entriesFrom(row, camera))
    .filter((e) => {
      if (
        e.at < req.from ||
        e.at > req.to ||
        (req.cameraId && e.device_id !== req.cameraId)
      )
        return false;
      const type = camera ? "camera" : e.device_id && devices?.get(e.device_id);
      return (
        eventAction(rules, "owned", {
          location_id: req.householdId,
          kind: e.kind === "ding" ? "doorbell.ding" : e.kind,
          ...(e.device_id && { device_id: e.device_id }),
          ...(type && { device_type: type }),
        }) !== "drop"
      );
    });
  return { status: "history", entries, ...(next && { next }) };
}
