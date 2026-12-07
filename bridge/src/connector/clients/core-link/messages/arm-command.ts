import { z } from "zod";

export const armCommand = z.strictObject({
  command_id: z.uuid(),
  action: z.enum(["arm_away", "arm_home"]),
  location_id: z.string().min(1).max(400),
  source_mode: z.enum(["disarmed", "home", "away"]),
  bypass: z.array(z.string()).max(0),
  deadline_at: z.iso.datetime(),
});
export type ArmCommand = z.infer<typeof armCommand>;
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
