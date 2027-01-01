// The four iteration 001 read tools (contracts/mcp-tools.md "Inquiry";
// contracts/iteration-001-tools.schema.json). Inputs are flat and reject unknown fields (FR-048);
// outputs are the `data` inside the reply envelope.
import { z } from "zod";
import { replyEnvelope } from "./envelopes.ts";
import {
  alarmMode,
  batteryPct,
  deviceId,
  deviceName,
  deviceReference,
  deviceType,
  locationId,
  locationSummary,
  powerMode,
  roomName,
  utcTime,
} from "./shapes.ts";
import { recordingInterval } from "./event.ts";
import { getEventsTool } from "./events-tool.ts";
import type { ToolContract } from "./tool-contract.ts";
import { ringObject, ringText, toolDescription } from "./untrusted.ts";

const locationIdInput = z.string().min(1).meta({
  description:
    "The location. Omitted: the owned location when there is exactly one; otherwise INVALID_ARGUMENT, with the location ids in details.",
});

const since = utcTime("Since when the status has held, in UTC.");

const online = z.boolean().meta({
  description: "Whether Ring sees the device now.",
});

// A camera's or doorbell's status is read from Ring at each inventory only (DRIFT-001-41).
const statusReadAt = utcTime(
  "When Ring last reported this camera's or doorbell's battery and online status, in UTC. Present for cameras and doorbells only: the bridge reads their status from Ring from time to time, so it can be older than the reply's as_of. Other devices are kept current and are true as of the reply's as_of.",
);

// get_health

export const getHealthInput = z.strictObject({}).meta({
  title: "get_health input",
  description:
    "Scope: read. The bridge's own health: the home link, the Ring session, push reception, the last event received, and since when data has been stale. Takes no input.",
});

export const healthData = z.object({
  home_link: z.object({ status: z.enum(["up", "down"]), since }).meta({
    description:
      "The link to the home connector; down after 2 minutes without a heartbeat.",
  }),
  ring_session: z
    .object({ status: z.enum(["ok", "unavailable", "lost"]), since })
    .meta({
      description:
        "The home's Ring session. unavailable: Ring is down or refusing; lost: the owner must sign in to Ring again.",
    }),
  push: z
    .object({ status: z.enum(["ok", "down"]), since })
    .meta({
      description: "Push reception from Ring. Absent until events arrive.",
    })
    .optional(),
  event_backlog: z
    .object({
      count: z.number().int().nonnegative(),
      oldest_age_ms: z.number().int().nonnegative().nullable(),
    })
    .optional()
    .meta({
      description:
        "Unacknowledged events and the oldest event’s age in milliseconds at the last heartbeat. Absent when unknown.",
    }),
  last_event_at: utcTime(
    "When the last event was received, in UTC. Absent until events arrive.",
  ).optional(),
  stale_since: utcTime(
    "Since when the data has been stale, in UTC. Present only while it is stale.",
  ).optional(),
  database: z.object({ status: z.enum(["ok", "down"]) }).meta({
    description: "The bridge's own store.",
  }),
});

// get_overview

export const getOverviewInput = z
  .strictObject({
    location_id: locationIdInput
      .meta({
        description:
          "The owned or shared Ring household. Omit for the only owned household or the only household overall.",
      })
      .optional(),
  })
  .meta({
    title: "get_overview input",
    description:
      "Scope: read. The home in one reply: alarm mode, open contacts, active motion, offline devices, low batteries and bridge health, within about 8,000 tokens.",
  });

export const overviewData = z.object({
  location: locationSummary,
  alarm_mode_as_of: utcTime(
    "When the home observed the reported alarm mode. This is independent of any command result.",
  ).optional(),
  alarm_mode: alarmMode
    .meta({
      description:
        "The alarm mode: disarmed, home or away. Absent when the location has no alarm.",
    })
    .optional(),
  open_contacts: z.array(deviceReference).meta({
    description: "Contact sensors that are open now.",
  }),
  active_motion: z
    .array(
      z.object({
        device: deviceReference,
        // DRIFT-001-86: when the home first reported this motion (State's `motion_since`).
        last_motion_at: utcTime(
          "When the home first reported this motion, in UTC. Later reports while the motion lasts, a battery level too, do not move it. It can be later than the motion's start when the motion was already under way at the bridge's first reading of the sensor.",
        ),
      }),
    )
    .meta({ description: "Motion sensors that saw motion recently." }),
  offline_devices: z
    .array(deviceReference.extend({ as_of: statusReadAt.optional() }))
    .meta({
      description: "Devices Ring does not see now.",
    }),
  low_batteries: z
    .array(
      z.object({
        device: deviceReference,
        battery_pct: batteryPct.optional(),
        as_of: statusReadAt.optional(),
      }),
    )
    .meta({ description: "Devices whose battery is low." }),
  counts: z
    .object({
      open_contacts: z.int().min(0),
      active_motion: z.int().min(0),
      offline_devices: z.int().min(0),
      low_batteries: z.int().min(0),
    })
    .meta({
      description:
        "How many devices each list holds in the whole home. A list cut to fit the reply's size is shorter than its count.",
    }),
  health: healthData,
});

// list_devices

export const listDevicesInput = z
  .strictObject({
    location_id: locationIdInput.optional(),
    type: deviceType
      .meta({ description: "Only devices of this type." })
      .optional(),
    room: z
      .string()
      .min(1)
      .meta({
        description:
          "Only devices in this room, matched against the room Ring assigns.",
      })
      .optional(),
  })
  .meta({
    title: "list_devices input",
    description:
      "Scope: read. Devices with id, name, type, room, battery level, power mode and online status, filterable by type and room.",
  });

export const deviceListData = z.object({
  devices: z.array(
    z.object({
      id: deviceId,
      name: deviceName,
      type: deviceType,
      room: roomName.optional(),
      battery_pct: batteryPct.optional(),
      power_mode: powerMode,
      online,
      as_of: statusReadAt.optional(),
    }),
  ),
  count: z.int().min(0).meta({ description: "How many devices are listed." }),
});

// get_device

export const getDeviceInput = z
  .strictObject({
    device_id: z.string().min(1).meta({
      description:
        "The device id, as list_devices returns it (id) or an event names it (device.id). Unknown: NOT_FOUND.",
    }),
  })
  .meta({
    title: "get_device input",
    description: "Scope: read. The full state of one device.",
  });

export const deviceData = z.object({
  device: z.object({
    id: deviceId,
    location_id: locationId,
    name: deviceName,
    type: deviceType,
    room: roomName.optional(),
    battery_pct: batteryPct.optional(),
    battery_low: z
      .boolean()
      .meta({
        description:
          "Ring's own low-battery flag. Absent when Ring does not say.",
      })
      .optional(),
    power_mode: powerMode,
    online,
    state: ringObject(
      "The device's state as Ring reports it; its fields depend on the device type.",
    ),
    as_of: utcTime("When this state was true, in UTC."),
  }),
});

// The tools

export type { ToolContract } from "./tool-contract.ts";

export const getOverviewTool = {
  name: "get_overview",
  scope: "read",
  description: toolDescription(
    "The home in one reply: the alarm mode, open contacts, active motion, offline devices, low batteries and the bridge's health.",
  ),
  input: getOverviewInput,
  reply: replyEnvelope(overviewData, "The get_overview reply."),
} satisfies ToolContract;

export const listDevicesTool = {
  name: "list_devices",
  scope: "read",
  description: toolDescription(
    "The devices at a location, with id, name (as written, in any language), type, room, battery level, power mode and online status. Filter by type or room.",
  ),
  input: listDevicesInput,
  reply: replyEnvelope(deviceListData, "The list_devices reply."),
} satisfies ToolContract;

export const getDeviceTool = {
  name: "get_device",
  scope: "read",
  description: toolDescription("The full state of one device."),
  input: getDeviceInput,
  reply: replyEnvelope(deviceData, "The get_device reply."),
} satisfies ToolContract;

export const getHealthTool = {
  name: "get_health",
  scope: "read",
  description: toolDescription(
    "The bridge's own health: the home link, the Ring session, push reception, the last event received, and since when data has been stale.",
  ),
  input: getHealthInput,
  reply: replyEnvelope(healthData, "The get_health reply."),
} satisfies ToolContract;

const pushFields = {
  location_id: locationIdInput.optional(),
  device_id: deviceId.max(128).optional(),
  kind: z.string().min(1).max(64).optional(),
  priority: z.enum(["HIGH", "MEDIUM", "LOW"]).optional(),
  enabled: z.boolean(),
};
export const pushFilterTool = {
  name: "set_push_filter",
  scope: "read",
  description: toolDescription(
    "Set this client's optional LOW notifications by household, device or event kind. Household rules take precedence. Eligible HIGH and MEDIUM notifications are required.",
  ),
  input: z.strictObject(pushFields),
  reply: replyEnvelope(
    z.object({
      rules: z.array(z.object({ ...pushFields, location_id: locationIdInput })),
    }),
    "Saved client preferences.",
  ),
} satisfies ToolContract;
export const getHistoryTool = {
  name: "get_history",
  scope: "read",
  description: toolDescription(
    "Read household or device history between UTC instants, including recorded bridge controls. Continue with next_cursor even when a filtered page is empty.",
  ),
  input: z.strictObject({
    location_id: locationIdInput.optional(),
    device_id: deviceId.optional(),
    from: z.iso.datetime({ offset: true }),
    to: z.iso.datetime({ offset: true }).optional(),
    cursor: z.string().min(1).max(3000).optional(),
  }),
  reply: replyEnvelope(
    z.object({
      entries: z.array(
        z.object({
          at: utcTime("Time of event."),
          source: z.enum(["bridge", "ring"]),
          kind: z.string(),
          summary: ringText("History description supplied by Ring."),
          device_id: deviceId.optional(),
          client_id: z.string().optional(),
        }),
      ),
      next_cursor: z.string().optional(),
    }),
    "Household history page.",
  ),
} satisfies ToolContract;
export const getMotionTool = {
  name: "get_motion",
  scope: "read",
  description: toolDescription(
    "Read motion detections and active rooms in a household over the last N minutes. Motion alone cannot establish present occupancy.",
  ),
  input: z.strictObject({
    location_id: locationIdInput.optional(),
    minutes: z.int().min(1).max(43200).optional(),
  }),
  reply: replyEnvelope(
    z.object({
      minutes: z.int(),
      motion: z.array(
        z.object({
          event_id: z.string(),
          device: deviceReference.optional(),
          at: utcTime(
            "Time of detection. With time_estimated, the start of Ring's recording.",
          ),
          time_estimated: z
            .boolean()
            .meta({
              description:
                "true when only Ring's recording is known. The motion happened within the recording, possibly outside the window. Absent means the time is exact.",
            })
            .optional(),
          recording: recordingInterval.optional(),
        }),
      ),
      active_rooms: z.array(roomName),
      occupancy_summary: z.enum([
        "Motion was detected during the window. Current occupancy is unknown.",
        "Motion may have been detected during the window. Its exact time and current occupancy are unknown.",
        "No recorded motion during the window. Occupancy is unknown.",
      ]),
      truncated: z.boolean(),
    }),
    "The motion window.",
  ),
} satisfies ToolContract;

/** Every tool, in the catalog's order (contracts/mcp-tools.md "Catalog"). */
export const TOOL_CATALOG: readonly ToolContract[] = [
  getOverviewTool,
  listDevicesTool,
  getDeviceTool,
  getHealthTool,
  getEventsTool,
  pushFilterTool,
  getHistoryTool,
  getMotionTool,
];
