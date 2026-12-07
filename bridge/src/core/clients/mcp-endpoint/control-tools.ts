import { z } from "zod";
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

const prepare = z.strictObject({
  action: z.enum(["arm_away", "arm_home"]),
  location_id: z.string().min(1).max(400),
  execution: z.enum(["interactive", "automatic"]).optional(),
});
const confirm = z.strictObject({ token: z.string().min(1).max(8192) });
/** Register the interactive action supported by this connector for the authenticated owner. */
export function registerControl(
  server: McpServer,
  control: Control,
  caller: ControlCaller,
  stillAuthorized: () => Promise<boolean>,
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
      description:
        "Preview an Arm Away or Arm Home request for an owned household. Away to Home requires a separate owner decision.",
      inputSchema: listedOnly(prepare),
    },
    (raw, ctx) => {
      const parsed = prepare.safeParse(raw);
      return parsed.success
        ? reply(() =>
            control.prepare(
              caller,
              parsed.data.location_id,
              parsed.data.action,
              parsed.data.execution ?? "interactive",
              ctx.mcpReq.signal,
            ),
          )
        : Promise.resolve(bad());
    },
  );
  server.registerTool(
    "confirm_action",
    {
      description:
        "After owner confirmation, execute the exact prepared action once.",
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
