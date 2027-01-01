import type { OutboxStore } from "../../access/outbox-store/index.ts";
import type { RingPort } from "../../access/ring-adapter/index.ts";
import type { Clock } from "../../../utilities/clock/index.ts";
import type {
  ExecuteArm,
  ArmOutcome,
} from "../../clients/core-link/messages/index.ts";

export type ArmModeHandler = (
  locationId: string,
  signal: AbortSignal,
  source: "disarmed" | "home" | "away",
  deadline: number,
) => Promise<void> | Promise<boolean>;
/** Claim the command durably before the physical call. An interrupted claim stays unknown. */
export function executeArm(
  ring: Pick<RingPort, "locations" | "devices">,
  handlers: Readonly<{
    arm_away: ArmModeHandler | undefined;
    arm_home: ArmModeHandler | undefined;
    disarm?: ArmModeHandler | undefined;
  }>,
  outbox: Pick<OutboxStore, "claimArm" | "finishArm">,
  clock: Clock,
): ExecuteArm {
  return {
    actions: (["arm_away", "arm_home", "disarm"] as const).filter(
      (action) => handlers[action] !== undefined,
    ),
    run: async (cmd, signal) => {
      const apply = handlers[cmd.action];
      if (!apply) return "not_done";
      const prior = await outbox.claimArm(cmd.command_id, signal);
      if (prior !== undefined) return prior;
      let outcome: ArmOutcome = "not_done";
      try {
        const contactsClear =
          cmd.action === "disarm"
            ? cmd.source_mode !== "disarmed"
            : (await ring.devices(cmd.location_id, signal)).every(
                (device) =>
                  device.type !== "contact" ||
                  (device.online && device.state.open === false),
              );
        const home = (await ring.locations(signal)).find(
          (h) => h.location_id === cmd.location_id,
        );
        if (
          home?.ownership === "owned" &&
          home.alarm_mode === cmd.source_mode &&
          contactsClear &&
          !signal.aborted &&
          clock.now() < Date.parse(cmd.deadline_at)
        ) {
          outcome = "unknown";
          const applied = await apply(
            cmd.location_id,
            signal,
            cmd.source_mode,
            Date.parse(cmd.deadline_at),
          );
          outcome = applied === false ? "not_done" : "done";
        }
      } catch {
        // A failed precheck is not_done. Once the call starts its effect may be unknown.
        return outcome;
      } finally {
        await outbox.finishArm(
          cmd.command_id,
          outcome,
          AbortSignal.timeout(10000),
          cmd.ack_result,
        );
      }
      return outcome;
    },
  };
}
