import { z } from "zod";

export const RESULT_ACK_CAPABILITY = "control_result_ack_v1";
export const armCommand = z.strictObject({
  command_id: z.uuid(),
  ack_result: z.literal(true).optional(),
  action: z.enum(["arm_away", "arm_home", "disarm"]),
  location_id: z.string().min(1).max(400),
  source_mode: z.enum(["disarmed", "home", "away"]),
  bypass: z.array(z.string()).max(0),
  deadline_at: z.iso.datetime(),
});
export type ArmCommand = z.infer<typeof armCommand>;
const lightTarget = z.strictObject({
  ack_result: z.literal(true).optional(),
  command_id: z.uuid(),
  location_id: z.string().min(1).max(400),
  device_id: z.string().min(1).max(400),
  source_on: z.boolean(),
  deadline_at: z.iso.datetime(),
});
export const lightCommand = z.discriminatedUnion("action", [
  lightTarget.extend({
    action: z.literal("light_on"),
    auto_off_at: z.iso.datetime().optional(),
  }),
  lightTarget.extend({ action: z.literal("light_off") }),
]);
export type LightCommand = z.infer<typeof lightCommand>;
export const controlCommand = z.union([armCommand, lightCommand]);
export type ControlCommand = z.infer<typeof controlCommand>;
export interface ExecuteControl {
  readonly actions: readonly ControlCommand["action"][];
  run(command: ControlCommand, signal: AbortSignal): Promise<ArmOutcome>;
}
export const armResult = z.strictObject({
  command_id: z.uuid(),
  outcome: z.enum(["done", "not_done", "unknown"]),
  as_of: z.iso.datetime(),
});
export type ArmOutcome = z.infer<typeof armResult>["outcome"];
export interface ExecuteArm {
  readonly actions: readonly ArmCommand["action"][];
  run(command: ArmCommand, signal: AbortSignal): Promise<ArmOutcome>;
}
