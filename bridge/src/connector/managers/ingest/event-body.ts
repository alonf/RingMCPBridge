// The link's `event` message for a normalized event (contracts/connector-link.md).
import { formatUtc } from "../../../utilities/clock/index.ts";
import type { EventMessage } from "../../../core/clients/connector-link/messages/index.ts";
import type { NormalizedEvent } from "../../engines/normalize/index.ts";

/** `receivedAt` is when the home received it, on the home's clock. */
export function eventBody(
  event: NormalizedEvent,
  receivedAt: number,
  fromHistory = false,
): EventMessage {
  return {
    event_id: event.event_id,
    location_id: event.location_id,
    kind: event.kind,
    occurred_at: formatUtc(event.occurred_at),
    received_at: formatUtc(receivedAt),
    ...(event.device_id === undefined ? {} : { device_id: event.device_id }),
    ...(event.device_type === undefined
      ? {}
      : { device_type: event.device_type }),
    summary: event.summary,
    from_history: fromHistory,
    ...(event.name === undefined ? {} : { name: event.name }),
    ...(event.person === undefined ? {} : { person: event.person }),
    ...(event.data === undefined ? {} : { data: { ...event.data } }),
    ...(event.armed === undefined ? {} : { armed: event.armed }),
  };
}
