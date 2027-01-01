import {
  prepareActionTool,
  confirmActionTool,
} from "../../../contract/index.ts";
import type { McpServer, CallToolResult } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  CLIENT_CAPABILITIES_META_KEY,
  inputRequired,
  inputResponse,
} from "@modelcontextprotocol/server";
import type { Clock } from "../../../utilities/clock/index.ts";
import { formatUtc, formatInTimeZone } from "../../../utilities/clock/index.ts";
import {
  ControlRefusal,
  type Control,
  type ControlCaller,
} from "../../managers/control/index.ts";
import { listedOnly } from "./listed-input.ts";
import { errorResult } from "./read-tools.ts";

const urlElicitation = z.object({
  [CLIENT_CAPABILITIES_META_KEY]: z.object({
    elicitation: z.object({ url: z.object({}) }),
  }),
});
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
  modern: boolean,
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
    async (raw, ctx) => {
      const parsed = prepare.safeParse(raw);
      if (!parsed.success) return bad();
      const state = ctx.mcpReq.requestState();
      const responses = ctx.mcpReq.inputResponses;
      const response = inputResponse(responses, "owner");
      const resuming =
        state !== undefined ||
        responses !== undefined ||
        !!ctx.mcpReq.droppedInputResponseKeys?.length;
      const urlCapable =
        modern && urlElicitation.safeParse(ctx.mcpReq.envelope).success;
      const { action, location_id, device_id, execution, auto_off_s } =
        parsed.data;
      if (
        action === "disarm" &&
        (!urlCapable || !canControl || execution === "automatic")
      )
        return errorResult(
          {
            code: "ACTION_DISABLED",
            message: "This connection cannot confirm a disarm.",
            retryable: false,
          },
          clock,
        );
      const resume =
        urlCapable &&
        (action === "arm_home" || action === "disarm") &&
        typeof state === "string" &&
        state.length <= 8192 &&
        response.kind === "elicit"
          ? { token: state, action: response.action }
          : undefined;
      if (resuming && !resume) return bad();
      if (action === "light_on" || action === "light_off") {
        if (
          !device_id ||
          execution === "automatic" ||
          (action === "light_off" && auto_off_s !== undefined)
        )
          return bad();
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
        return bad();
      const result = await reply(() =>
        control.prepare(
          caller,
          location_id,
          action,
          execution ?? "interactive",
          ctx.mcpReq.signal,
          stillAuthorized,
          resume,
        ),
      );
      if (resuming || !urlCapable || result.isError) return result;
      const prepared = prepareActionTool.reply.parse(
        result.structuredContent,
      ).data;
      if (
        prepared.status !== "awaiting_confirmation" ||
        !prepared.confirmation_url
      )
        return result;
      return inputRequired({
        requestState: prepared.token,
        inputRequests: {
          owner: inputRequired.elicitUrl({
            message:
              action === "disarm"
                ? "Review the request on the private bridge page. Never enter a PIN in chat."
                : "Review the Away to Home change on the bridge and approve or decline it there.",
            url: prepared.confirmation_url,
          }),
        },
      });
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
