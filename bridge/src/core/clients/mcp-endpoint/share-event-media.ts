import type { McpServer } from "@modelcontextprotocol/server";
import {
  frameTool,
  burstTool,
  clipTool,
  shareEventMediaTool,
  testMediaImageTool,
} from "../../../contract/index.ts";
import { formatInTimeZone, formatUtc } from "../../../utilities/clock/index.ts";
import type { Clock } from "../../../utilities/clock/index.ts";
import { ConnectorBusy, MediaDenied } from "../../managers/media/index.ts";
import type { MediaHandoff } from "../../managers/media/index.ts";
import { listedOnly } from "./listed-input.ts";
import type { Logger } from "../../../utilities/logging/index.ts";
import type { ReadLimit } from "./read-limit.ts";
import { connectorBusy, errorResult } from "./read-tools.ts";

export function registerMediaTool(
  server: McpServer,
  media: MediaHandoff,
  clientId: string,
  limits: Record<"photo" | "clip" | "requests", ReadLimit>,
  logger: Logger,
  clock: Clock,
  requesterCanRead: boolean,
  browserPlayback?: (uri: string) => string | undefined,
) {
  if (media.supportsDirect)
    for (const capture of [frameTool, burstTool, clipTool]) {
      server.registerTool(
        capture.name,
        {
          description: capture.description,
          inputSchema: listedOnly(capture.input),
          outputSchema: capture.reply,
          annotations: { readOnlyHint: true, openWorldHint: false },
        },
        async (raw, ctx) => {
          const parsed = capture.input.safeParse(raw);
          const args: Parameters<MediaHandoff["direct"]>[0] = parsed.success
            ? Object.fromEntries(
                Object.entries(parsed.data).filter(([, v]) => v !== undefined),
              )
            : {};
          if (
            !parsed.success ||
            (capture.name === "get_clip" &&
              (args.event_id
                ? args.device_id !== undefined || args.seconds !== undefined
                : !args.device_id || !args.seconds))
          )
            return errorResult(
              {
                code: "INVALID_ARGUMENT",
                message: "Invalid capture arguments.",
                retryable: false,
              },
              clock,
            );
          if (!limits.requests.take(clientId).allowed)
            return errorResult(
              {
                code: "RATE_LIMITED",
                message: "Camera request limit reached.",
                retryable: true,
              },
              clock,
            );
          const slot = (
            capture.name === "get_clip" ? limits.clip : limits.photo
          ).reserve(clientId);
          if (!slot.allowed && (capture.name !== "get_frame" || args.fresh))
            return errorResult(
              {
                code: "RATE_LIMITED",
                message: "The hourly camera limit was reached.",
                retryable: true,
                retry_after_s: slot.retryAfterS,
              },
              clock,
            );
          const signal = AbortSignal.any([
            ctx.mcpReq.signal,
            AbortSignal.timeout(58_000),
          ]);
          // Dispatching an event-clip read never starts a camera stream.
          const recordedClip =
            capture.name === "get_clip" && args.event_id !== undefined;
          const transfer = { dispatched: false };
          try {
            const result = await media.direct(
              { ...args, cacheOnly: !slot.allowed },
              capture.name,
              clientId,
              signal,
              requesterCanRead,
              () => {
                transfer.dispatched = true;
              },
            );
            if (result.status === "unavailable") {
              const unused =
                "captureStarted" in result
                  ? result.captureStarted === false
                  : [
                      "CONNECTOR_BUSY",
                      "BATTERY_GUARD",
                      "NOT_FOUND",
                      "HOME_OFFLINE",
                    ].includes(result.code);
              if ((recordedClip || unused) && slot.allowed) slot.release();
              if (result.code === "CONNECTOR_BUSY")
                return errorResult(connectorBusy, clock);
              return errorResult(
                {
                  code: result.code,
                  message:
                    result.code === "MEDIA_TOO_LARGE"
                      ? "The capture and its key frames exceed the 32 MiB transfer limit."
                      : "The camera could not provide this capture.",
                  retryable:
                    result.code === "RATE_LIMITED" ||
                    result.code === "MEDIA_PENDING" ||
                    result.code === "RING_UNAVAILABLE" ||
                    result.code === "HOME_OFFLINE",
                  ...(result.code === "MEDIA_PENDING" && { retry_after_s: 2 }),
                  ...("cachedAt" in result &&
                    result.cachedAt !== undefined && {
                      details: { cached_as_of: formatUtc(result.cachedAt) },
                    }),
                },
                clock,
              );
            }
            if (result.source === "cached" && slot.allowed) slot.release();
            const playback =
              result.data.uri && browserPlayback?.(result.data.uri);
            const reply = capture.reply.parse({
              as_of: formatUtc(result.capturedAt),
              as_of_local: formatInTimeZone(result.capturedAt, result.zone),
              freshness: result.source === "cached" ? "cached" : "live",
              data: {
                ...result.data,
                ...(playback && { browser_playback_url: playback }),
                age_s: Math.max(
                  0,
                  Math.floor((clock.now() - result.capturedAt) / 1000),
                ),
              },
            });
            return {
              structuredContent: reply,
              content: [
                { type: "text" as const, text: JSON.stringify(reply) },
                ...(playback
                  ? [
                      {
                        type: "text" as const,
                        text:
                          "Browser playback (owner sign-in required): " +
                          playback,
                      },
                    ]
                  : []),
                ...result.frames.map((frame) => ({
                  type: "image" as const,
                  mimeType: "image/jpeg",
                  data: frame.jpeg,
                })),
                ...(result.data.uri
                  ? [
                      {
                        type: "resource_link" as const,
                        uri: result.data.uri,
                        name: "MP4 download (receiver authentication required)",
                        mimeType: "video/mp4",
                      },
                    ]
                  : []),
              ],
            };
          } catch (error) {
            if ((recordedClip || !transfer.dispatched) && slot.allowed)
              slot.release();
            const code =
              error instanceof MediaDenied
                ? "ACTION_DISABLED"
                : signal.aborted
                  ? "TIMEOUT"
                  : "BRIDGE_UNAVAILABLE";
            return errorResult(
              {
                code,
                message: "The capture could not be completed.",
                retryable: code !== "ACTION_DISABLED",
              },
              clock,
            );
          }
        },
      );
    }
  const tool = shareEventMediaTool;
  server.registerTool(
    tool.name,
    {
      description: tool.description,
      inputSchema: listedOnly(tool.input),
      outputSchema: tool.reply,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async (raw, ctx) => {
      const input = tool.input.safeParse(raw);
      if (!input.success)
        return errorResult(
          {
            code: "INVALID_ARGUMENT",
            message: "Invalid event media arguments.",
            retryable: false,
          },
          clock,
        );
      const request = limits.requests.take(clientId);
      const allowance = request.allowed
        ? limits[input.data.kind].reserve(clientId)
        : request;
      if (!allowance.allowed)
        return errorResult(
          {
            code: "RATE_LIMITED",
            message: "Media request limit reached.",
            retryable: true,
            retry_after_s: allowance.retryAfterS,
          },
          clock,
        );
      const signal = AbortSignal.any([
        ctx.mcpReq.signal,
        AbortSignal.timeout(60_000),
      ]);
      const transfer = { started: false };
      try {
        const result = await media.share(
          input.data,
          clientId,
          signal,
          requesterCanRead,
          () => {
            transfer.started = true;
          },
        );
        if (!result) {
          allowance.release();
          return errorResult(
            {
              code: "NOT_FOUND",
              message: "No media matched this event and camera.",
              retryable: false,
            },
            clock,
          );
        }
        if (result.data.status === "pending") allowance.release();
        const now = clock.now();
        const playback =
          result.data.status === "ready" &&
          input.data.kind === "clip" &&
          input.data.receiver_id === clientId &&
          browserPlayback?.(result.data.uri);
        const reply = tool.reply.parse({
          data: result.data,
          ...(playback && { browser_playback_url: playback }),
          ...(result.data.status === "pending" && { retry_after_s: 10 }),
          as_of: formatUtc(now),
          as_of_local: formatInTimeZone(now, result.zone),
          freshness: "live",
        });
        return {
          structuredContent: reply,
          content: [
            { type: "text" as const, text: JSON.stringify(reply) },
            ...(playback
              ? [
                  {
                    type: "text" as const,
                    text:
                      "Browser playback (owner sign-in required): " + playback,
                  },
                ]
              : []),
            ...("image" in result && result.image
              ? [
                  {
                    type: "image" as const,
                    mimeType: "image/jpeg",
                    data: result.image.toString("base64"),
                  },
                ]
              : []),
            ...(result.data.status === "ready"
              ? [
                  {
                    type: "resource_link" as const,
                    name:
                      input.data.kind === "clip"
                        ? "MP4 download (receiver authentication required)"
                        : "Event photo",
                    uri: result.data.uri,
                    mimeType: result.data.mime_type,
                  },
                ]
              : []),
          ],
        };
      } catch (error) {
        if (error instanceof ConnectorBusy) {
          allowance.release();
          return errorResult(connectorBusy, clock);
        }
        if (error instanceof MediaDenied) {
          if (!transfer.started) allowance.release();
          return errorResult(
            {
              code: "ACTION_DISABLED",
              message: "This media handoff is not approved.",
              retryable: false,
            },
            clock,
          );
        }
        // Once staging begins the core may finish the transfer after the caller leaves.
        if (!transfer.started || !signal.aborted) allowance.release();
        logger.error(
          "media_share_failed",
          {
            client_id: clientId,
            event_id: input.data.event_id,
            device_id: input.data.device_id,
            location_id: input.data.location_id,
          },
          error,
        );
        return errorResult(
          {
            code: "BRIDGE_UNAVAILABLE",
            message: "The bridge could not prepare this event media.",
            retryable: true,
          },
          clock,
        );
      }
    },
  );
  server.registerTool(
    testMediaImageTool.name,
    {
      description: testMediaImageTool.description,
      inputSchema: listedOnly(testMediaImageTool.input),
      outputSchema: testMediaImageTool.reply,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (raw, ctx) => {
      const args = testMediaImageTool.input.safeParse(raw);
      if (!args.success)
        return errorResult(
          {
            code: "INVALID_ARGUMENT",
            message: "Choose a household and camera.",
            retryable: false,
          },
          clock,
        );
      const allowance = limits.requests.take(clientId);
      if (!allowance.allowed)
        return errorResult(
          {
            code: "RATE_LIMITED",
            message: "Media request limit reached.",
            retryable: true,
            retry_after_s: allowance.retryAfterS,
          },
          clock,
        );
      try {
        const { image, zone } = await media.testImage(
          args.data.location_id,
          args.data.device_id,
          clientId,
          AbortSignal.any([ctx.mcpReq.signal, AbortSignal.timeout(30_000)]),
        );
        const now = clock.now();
        return {
          structuredContent: testMediaImageTool.reply.parse({
            data: { source: "synthetic" },
            as_of: formatUtc(now),
            as_of_local: formatInTimeZone(now, zone),
            freshness: "live",
          }),
          content: [
            { type: "text" as const, text: "Synthetic image delivery test." },
            {
              type: "image" as const,
              mimeType: "image/jpeg",
              data: image.toString("base64"),
            },
          ],
        };
      } catch (error) {
        if (error instanceof MediaDenied)
          return errorResult(
            {
              code: "ACTION_DISABLED",
              message: "This media handoff is not approved.",
              retryable: false,
            },
            clock,
          );
        logger.error("media_image_test_failed", { client_id: clientId }, error);
        return errorResult(
          {
            code: "BRIDGE_UNAVAILABLE",
            message: "The bridge could not return the test image.",
            retryable: true,
          },
          clock,
        );
      }
    },
  );
}
