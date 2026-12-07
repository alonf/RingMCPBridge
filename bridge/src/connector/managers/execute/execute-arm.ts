import type { OutboxStore } from "../../access/outbox-store/index.ts";
import type { RingPort } from "../../access/ring-adapter/index.ts";
import type { Clock } from "../../../utilities/clock/index.ts";
import type {
  ExecuteArm,
  ArmOutcome,
} from "../../clients/core-link/messages/index.ts";

export type ArmAway = (
  locationId: string,
  signal: AbortSignal,
) => Promise<void>;
/** Claim the command durably before the physical call. An interrupted claim stays unknown. */
export function executeArm(
  ring: RingPort,
  armAway: ArmAway,
  outbox: OutboxStore,
  clock: Clock,
): ExecuteArm {
  return async (cmd, signal) => {
    const prior = await outbox.claimArm(cmd.command_id, signal);
    if (prior !== undefined) return prior;
    let outcome: ArmOutcome = "not_done";
    try {
      const home = (await ring.locations(signal)).find(
        (h) => h.location_id === cmd.location_id,
      );
      const eligible =
        home?.ownership === "owned" && home.alarm_mode === cmd.source_mode;
      const contactsClear =
        eligible &&
        (await ring.devices(cmd.location_id, signal)).every(
          (device) =>
            device.type !== "contact" ||
            (device.online && device.state.open === false),
        );
      if (
        contactsClear &&
        !signal.aborted &&
        clock.now() < Date.parse(cmd.deadline_at)
      ) {
        outcome = "unknown";
        await armAway(cmd.location_id, signal);
        outcome = "done";
      }
    } catch {
      // A failed precheck is not_done. Once the call starts its effect may be unknown.
      return outcome;
    } finally {
      await outbox.finishArm(cmd.command_id, outcome, signal);
    }
    return outcome;
  };
}
