// Event's intake as a recorder (T017), for the link's own tests: it records each call, answers
// with the outcomes a test sets, and can hold the next calls or fail them. The Event manager (T018)
// implements the same seam over State.
import type {
  DeviceChangeOutcome,
  EventIntake,
  EventOutcome,
  HomeLinkSession,
  InventoryOutcome,
} from "../../src/core/managers/event/index.ts";

/** The intake operations, by name. */
export type IntakeMethod =
  | "controlResult"
  | "homeSessionOpened"
  | "inventory"
  | "deviceState"
  | "heartbeat"
  | "event"
  | "catchupDone";

/** One call Event's stand-in received. */
export interface IntakeCall {
  readonly method: IntakeMethod;
  readonly body: unknown;
  readonly session: HomeLinkSession;
}

/** Event's stand-in: records each call, and can hold or fail the next ones. */
export class RecordingIntake implements EventIntake {
  readonly calls: IntakeCall[] = [];
  holding = false;
  /** Holds only this kind of call, while the others go through. */
  heldMethod: IntakeMethod | undefined;
  /** What the next device changes are answered with, in order; `applied` once they run out. */
  readonly deviceOutcomes: DeviceChangeOutcome[] = [];
  /** What every inventory is answered with. */
  inventoryOutcome: InventoryOutcome = {
    kind: "applied",
    refused: 0,
    removed: 0,
  };
  /** What the next events are answered with, in order; stored at the next seq once they run out. */
  readonly eventOutcomes: EventOutcome[] = [];
  #nextSeq = 1;
  #failuresLeft = 0;
  #held: (() => void)[] = [];

  failNext(count: number): void {
    this.#failuresLeft += count;
  }

  release(): void {
    this.holding = false;
    this.heldMethod = undefined;
    for (const resume of this.#held.splice(0)) {
      resume();
    }
  }

  async controlResult(body: unknown, _at: number, session: HomeLinkSession) {
    await this.#record("controlResult", body, session);
    return true;
  }
  homeSessionOpened(session: HomeLinkSession): Promise<void> {
    return this.#record("homeSessionOpened", session, session);
  }

  async inventory(
    body: unknown,
    session: HomeLinkSession,
  ): Promise<InventoryOutcome> {
    await this.#record("inventory", body, session);
    return this.inventoryOutcome;
  }

  async deviceState(
    body: unknown,
    session: HomeLinkSession,
  ): Promise<DeviceChangeOutcome> {
    await this.#record("deviceState", body, session);
    return this.deviceOutcomes.shift() ?? "applied";
  }

  catchupDone(id: string, session: HomeLinkSession): Promise<void> {
    return this.#record("catchupDone", id, session);
  }

  heartbeat(body: unknown, session: HomeLinkSession): Promise<void> {
    return this.#record("heartbeat", body, session);
  }

  async event(body: unknown, session: HomeLinkSession): Promise<EventOutcome> {
    await this.#record("event", body, session);
    const outcome = this.eventOutcomes.shift();
    if (outcome !== undefined) {
      return outcome;
    }
    const seq = this.#nextSeq;
    this.#nextSeq += 1;
    return { kind: "stored", seq, needs_inventory: false };
  }

  methods(): IntakeMethod[] {
    return this.calls.map((call) => call.method);
  }

  async #record(
    method: IntakeMethod,
    body: unknown,
    session: HomeLinkSession,
  ): Promise<void> {
    this.calls.push({ method, body, session });
    if (this.holding || this.heldMethod === method) {
      await new Promise<void>((resume) => this.#held.push(resume));
    }
    if (this.#failuresLeft > 0) {
      this.#failuresLeft -= 1;
      throw new Error("The commit failed.");
    }
  }
}
