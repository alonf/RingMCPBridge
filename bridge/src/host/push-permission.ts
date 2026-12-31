// Whether an event from a household may be pushed now (FR-010, FR-013, T063; 006, F01). "Not known
// now" is an answer of its own: Ring can leave a household out of one inventory, and a saved push
// then waits for it instead of ending.
import type { StateStore } from "../core/access/state/index.ts";
import type {
  PushOrigin,
  PushPermission,
} from "../core/clients/delivery/index.ts";
import { asOf } from "../core/engines/health/index.ts";
import {
  keptFromSharedLocation,
  type PriorityPolicy,
} from "../core/engines/classify/index.ts";
import type { Clock } from "../utilities/clock/index.ts";

/**
 * How long after a home connected a saved push waits for its inventory. The home tries again every
 * 10 seconds. When Ring gives no inventory for longer, the push must not be lost over it.
 */
const INVENTORY_WAIT_MS = 5 * 60_000;

/** What the answer is worked out from. */
export interface PushPermissionOptions {
  readonly state: Pick<StateStore, "health" | "location">;
  readonly priorityPolicy: PriorityPolicy;
  readonly clock: Clock;
  readonly homeOfflineAfterMs: number;
}

/** Answers Delivery's question from State. */
export class PushPermissions {
  readonly #options: PushPermissionOptions;

  constructor(options: PushPermissionOptions) {
    this.#options = options;
  }

  async ask(origin: PushOrigin, signal: AbortSignal): Promise<PushPermission> {
    const { state, priorityPolicy } = this.#options;
    // A home that has just connected may still hold a changed household. While it is offline, what
    // State holds is the best answer there is, and so it is after a long wait.
    if (origin.isSaved && (await this.#awaitsInventory(signal)))
      return "unknown";
    const location = await state.location(origin.locationId, signal);
    if (location === undefined) return "unknown";
    const isAllowed =
      location.ownership === "owned" ||
      (origin.sharedAtIngest &&
        keptFromSharedLocation(priorityPolicy, origin.kind));
    return isAllowed ? "allowed" : "refused";
  }

  async #awaitsInventory(signal: AbortSignal): Promise<boolean> {
    const { state, clock, homeOfflineAfterMs } = this.#options;
    const stored = await state.health(signal);
    if (stored?.refresh_owed_since === undefined) return false;
    const now = clock.now();
    const health = asOf(stored, now, { homeOfflineAfterMs });
    return (
      health.home_link_status === "up" &&
      now - (health.home_link_since ?? now) < INVENTORY_WAIT_MS
    );
  }
}
