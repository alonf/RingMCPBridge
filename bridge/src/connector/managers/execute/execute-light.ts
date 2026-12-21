import type { Clock } from "../../../utilities/clock/index.ts";
import type { OutboxStore } from "../../access/outbox-store/index.ts";
import type { RingPort } from "../../access/ring-adapter/index.ts";
import type {
  LightCommand,
  ArmOutcome,
} from "../../clients/core-link/messages/index.ts";

export type SetCameraLight = (
  home: string,
  device: string,
  on: boolean,
  signal: AbortSignal,
  deadline?: number,
) => Promise<void> | Promise<boolean>;
type LightStore = Pick<
  OutboxStore,
  | "claimArm"
  | "finishArm"
  | "beginLightOff"
  | "setLightDeadline"
  | "dueLights"
  | "finishLightTimer"
>;

/** Serialize command execution with timer restoration. The SQLite deadline belongs to the home
 * and remains usable while its link to the core is down. */
export class CameraLights {
  #pending: Promise<unknown> = Promise.resolve();
  private readonly ring: Pick<RingPort, "locations" | "devices">;
  private readonly apply: SetCameraLight;
  private readonly store: LightStore;
  private readonly clock: Clock;
  constructor(
    ring: Pick<RingPort, "locations" | "devices">,
    apply: SetCameraLight,
    store: LightStore,
    clock: Clock,
  ) {
    this.ring = ring;
    this.apply = apply;
    this.store = store;
    this.clock = clock;
  }
  #serialize<T>(work: () => Promise<T>): Promise<T> {
    const next = this.#pending.then(work);
    this.#pending = next.catch(() => undefined);
    return next;
  }
  async #current(home: string, device: string, signal: AbortSignal) {
    const location = (await this.ring.locations(signal)).find(
      (l) => l.location_id === home,
    );
    if (location?.ownership !== "owned") return undefined;
    const camera = (await this.ring.devices(home, signal)).find(
      (d) => d.location_id === home && d.device_id === device,
    );
    if (
      !camera?.online ||
      (camera.type !== "camera" && camera.type !== "doorbell")
    )
      return undefined;
    return typeof camera.state.light_on === "boolean"
      ? camera.state.light_on
      : undefined;
  }
  run(cmd: LightCommand, signal: AbortSignal): Promise<ArmOutcome> {
    return this.#serialize(async () => {
      const prior = await this.store.claimArm(cmd.command_id, signal);
      if (prior !== undefined) return prior;
      let outcome: ArmOutcome = "not_done";
      try {
        const { location_id: home, device_id: device } = cmd;
        const on = cmd.action === "light_on";
        const due =
          cmd.action === "light_on" && cmd.auto_off_at
            ? Date.parse(cmd.auto_off_at)
            : undefined;
        const expired = () =>
          signal.aborted ||
          this.clock.now() >= Date.parse(cmd.deadline_at) ||
          (due !== undefined && due <= this.clock.now());
        const current = await this.#current(home, device, signal);
        if (current !== cmd.source_on || current === on || expired())
          return outcome;
        // Persist the restoration before turning a light on, even if the process dies mid-call.
        if (on)
          await this.store.setLightDeadline(
            home,
            device,
            due === undefined ? undefined : { due, commandId: cmd.command_id },
            signal,
          );
        else
          await this.store.beginLightOff(home, device, cmd.command_id, signal);
        if (expired()) {
          if (on && due !== undefined)
            await this.store.setLightDeadline(
              home,
              device,
              undefined,
              AbortSignal.timeout(10000),
            );
          return outcome;
        }
        outcome = "unknown";
        const applied = await this.apply(
          home,
          device,
          on,
          signal,
          Math.min(Date.parse(cmd.deadline_at), due ?? Infinity),
        );
        if (applied === false) {
          outcome = "not_done";
          if (on && due !== undefined)
            await this.store.setLightDeadline(home, device, undefined, signal);
          return outcome;
        }
        outcome = "done";
      } catch {
        return outcome;
      } finally {
        await this.store.finishArm(
          cmd.command_id,
          outcome,
          AbortSignal.timeout(10000),
          cmd.ack_result,
          cmd.action === "light_off",
        );
      }
      return outcome;
    });
  }
  async #timerResult(
    home: string,
    device: string,
    commandId: string,
    current: boolean,
    signal: AbortSignal,
  ) {
    const timerId = commandId + "-auto-off";
    const prior = await this.store.claimArm(timerId, signal);
    let result: ArmOutcome | "already_off" = prior ?? "already_off";
    if (prior === undefined && current) {
      try {
        result =
          (await this.apply(home, device, false, signal)) === false
            ? "not_done"
            : "done";
      } catch {
        result = "unknown";
      }
      await this.store.finishArm(timerId, result, signal);
    }
    return result;
  }
  restoreDue(signal: AbortSignal): Promise<void> {
    return this.#serialize(async () => {
      const failures: unknown[] = [];
      for (const { home, device, commandId } of await this.store.dueLights(
        signal,
      )) {
        signal.throwIfAborted();
        try {
          const current = await this.#current(home, device, signal);
          if (current === undefined) continue;
          signal.throwIfAborted();
          const result = await this.#timerResult(
            home,
            device,
            commandId,
            current,
            signal,
          );
          await this.store.finishLightTimer(
            home,
            device,
            commandId,
            result,
            signal,
          );
        } catch (error) {
          failures.push(error);
        }
      }
      if (failures.length)
        throw new AggregateError(
          failures,
          "Camera light restoration is pending.",
        );
    });
  }
}
