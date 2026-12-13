import { z } from "zod";
import { OUTCOMES, replyEnvelope } from "./envelopes.ts";
import { alarmMode, deviceReference, utcTime } from "./shapes.ts";
import { ringText, toolDescription } from "./untrusted.ts";

const action = z.enum([
  "arm_away",
  "arm_home",
  "disarm",
  "light_on",
  "light_off",
]);
const targetId = z.string().min(1).max(400);
const duration = z
  .int()
  .min(1)
  .max(2 ** 32 - 1);
const token = z.string().min(1).max(8192);
const plan = z.object({
  action,
  location_id: targetId,
  summary: ringText("The preview includes the Ring household or camera name."),
  consequence: z.string(),
  source_mode: alarmMode.optional(),
  device: z
    .object({
      device_id: targetId,
      name: ringText("The camera name from Ring."),
    })
    .optional(),
  bypass: z.array(deviceReference).optional(),
  monitoring: z.enum(["on", "off", "unknown"]).optional(),
  exit_delay_s: z.int().nonnegative().optional(),
  auto_off_s: duration.optional(),
});
const result = { command_id: z.uuid(), outcome: z.enum(OUTCOMES) };
const notice = z.enum(["accepted", "failed", "unconfirmed"]);
const executed = z.strictObject({
  status: z.literal("executed"),
  plan,
  ...result,
});
export const prepareActionTool = {
  name: "prepare_action",
  scope: "control" as const,
  description: toolDescription(
    "Disarm requires control permission, URL elicitation and fresh owner approval on the private page. Never ask for a PIN in chat or tool arguments. Preview arming an owned household or switching a supported camera’s built-in light. Set execution to automatic only to arm immediately. Away to Home always requires a separate owner decision. Check the command outcome separately from notice delivery.",
  ),
  input: z.strictObject({
    action,
    location_id: targetId.optional(),
    device_id: targetId.optional(),
    auto_off_s: duration.optional(),
    execution: z.enum(["interactive", "automatic"]).optional(),
  }),
  reply: replyEnvelope(
    z.union([
      z.strictObject({
        status: z.literal("awaiting_confirmation"),
        plan,
        token,
        expires_at: utcTime("The confirmation expiry."),
        confirmation_url: z.url().optional(),
      }),
      z.strictObject({ status: z.literal("no_change"), plan }),
      executed,
      executed.extend({ advance_notice: notice, outcome_notice: notice }),
    ]),
    "The prepared plan or its execution outcome.",
  ),
};
export const confirmActionTool = {
  name: "confirm_action",
  scope: "control" as const,
  description: toolDescription(
    "After owner confirmation, execute the exact prepared action once.",
  ),
  input: z.strictObject({ token }),
  reply: replyEnvelope(
    z.object({
      action,
      ...result,
      advance_notice: notice.optional(),
      outcome_notice: notice.optional(),
      auto_off_at: utcTime(
        "The home connector’s switch-off deadline.",
      ).optional(),
    }),
    "The result of this command. Read the latest overview for an independent observation of the alarm mode.",
  ),
};
