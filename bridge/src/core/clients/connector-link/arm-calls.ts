import type {
  LinkConnection,
  LinkFrame,
} from "../../../utilities/link-transport/index.ts";
import {
  armResult,
  type ControlCommand,
  type ArmOutcome,
} from "../../../connector/clients/core-link/messages/index.ts";

/** Only the authenticated session that sent the command can supply its result. */
export class ArmCalls {
  readonly #pending = new Map<string, (value: ArmOutcome) => void>();
  private readonly link: LinkConnection;
  constructor(link: LinkConnection) {
    this.link = link;
  }
  async send(
    command: ControlCommand,
    signal: AbortSignal,
  ): Promise<ArmOutcome> {
    if (signal.aborted || this.link.closed) return "not_done";
    const pending = Promise.withResolvers<ArmOutcome>();
    const unknown = () => {
      pending.resolve("unknown");
    };
    this.#pending.set(command.command_id, pending.resolve);
    signal.addEventListener("abort", unknown, { once: true });
    try {
      void this.link.send({ type: "cmd", body: command }).then((status) => {
        if (status !== "sent") unknown();
      }, unknown);
      return await pending.promise;
    } finally {
      signal.removeEventListener("abort", unknown);
      this.#pending.delete(command.command_id);
    }
  }
  receive(frame: LinkFrame) {
    if (frame.type !== "result" || frame.kind !== "message") return false;
    const reply = armResult.safeParse(frame.body);
    if (reply.success)
      this.#pending.get(reply.data.command_id)?.(reply.data.outcome);
    return true;
  }
}
