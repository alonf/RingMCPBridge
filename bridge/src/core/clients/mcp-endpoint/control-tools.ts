import {
  prepareActionTool,
  confirmActionTool,
} from "../../../contract/index.ts";
import type { McpServer, CallToolResult } from "@modelcontextprotocol/server";
import type { Clock } from "../../../utilities/clock/index.ts";
import { formatUtc, formatInTimeZone } from "../../../utilities/clock/index.ts";
import {
  ControlRefusal,
  type Control,
  type ControlCaller,
} from "../../managers/control/index.ts";
import { listedOnly } from "./listed-input.ts";
import { errorResult } from "./read-tools.ts";

const prepare = prepareActionTool.input;
const confirm = confirmActionTool.input;
/** Register the interactive action supported by this connector for the authenticated owner. */
export function registerControl(
  server: McpServer,
  control: Control,
  caller: ControlCaller,
  stillAuthorized: (needsControl?: boolean) => Promise<boolean>,
  canControl: boolean,
  clock: Clock,
) {
  const reply = async (
    work: () => Promise<{ zone: string; data: Record<string, unknown> }>,
  ): Promise<CallToolResult> => {
    try {
      const { zone, data } = await work();
      const now = clock.now();
      const result = {
        as_of: formatUtc(now),
        as_of_local: formatInTimeZone(now, zone),
        freshness: "live",
        data,
      };
      return {
        structuredContent: result,
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    } catch (error) {
      if (error instanceof ControlRefusal)
        return errorResult(
          {
            code: error.code,
            ...(error.commandId !== undefined && {
              outcome: "unknown" as const,
              details: { command_id: error.commandId },
            }),
            message: error.message,
            retryable: error.retryAfter !== undefined,
            ...(error.retryAfter !== undefined && {
              retry_after_s: error.retryAfter,
            }),
          },
          clock,
        );
      return errorResult(
        {
          code: "BRIDGE_UNAVAILABLE",
          message: "The control request could not be completed.",
          retryable: false,
        },
        clock,
      );
    }
  };
  const bad = () =>
    errorResult(
      {
        code: "INVALID_ARGUMENT",
        message: "Invalid control arguments.",
        retryable: false,
      },
      clock,
    );
  server.registerTool(
    "prepare_action",
    {
      description: prepareActionTool.description,
      outputSchema: prepareActionTool.reply,
      inputSchema: listedOnly(prepare),
    },
    (raw, ctx) => {
      const parsed = prepare.safeParse(raw);
      if (!parsed.success) return Promise.resolve(bad());
      const { action, location_id, device_id, execution, auto_off_s } =
        parsed.data;
      if (action === "light_on" || action === "light_off") {
        if (
          !device_id ||
          execution === "automatic" ||
          (action === "light_off" && auto_off_s !== undefined)
        )
          return Promise.resolve(bad());
        return reply(() =>
          control.prepareLight(
            caller,
            action,
            device_id,
            location_id,
            auto_off_s,
            canControl,
            ctx.mcpReq.signal,
          ),
        );
      }
      if (!location_id || device_id !== undefined || auto_off_s !== undefined)
        return Promise.resolve(bad());
      return reply(() =>
        control.prepare(
          caller,
          location_id,
          action,
          execution ?? "interactive",
          ctx.mcpReq.signal,
          stillAuthorized,
        ),
      );
    },
  );
  server.registerTool(
    "confirm_action",
    {
      description: confirmActionTool.description,
      outputSchema: confirmActionTool.reply,
      inputSchema: listedOnly(confirm),
    },
    (raw, ctx) => {
      const parsed = confirm.safeParse(raw);
      return parsed.success
        ? reply(() =>
            control.confirm(
              caller,
              parsed.data.token,
              stillAuthorized,
              ctx.mcpReq.signal,
            ),
          )
        : Promise.resolve(bad());
    },
  );
}
