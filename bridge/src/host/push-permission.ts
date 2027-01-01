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
import type { EventTopics } from "../core/managers/event/index.ts";
import type { PubSub } from "../utilities/pub-sub/index.ts";
import type { Clock } from "../utilities/clock/index.ts";

/**
 * How long a saved push waits for an inventory that the connected home owes, from the first time
 * it had to wait for that one. The home tries again every 10 seconds. When Ring gives no inventory
 * for longer, the push must not be lost over it.
 */
const INVENTORY_WAIT_MS = 5 * 60_000;

/** What the answer is worked out from. */
export interface PushPermissionOptions {
  readonly state: Pick<StateStore, "health" | "location">;
  /** Tells when an inventory that was waited for is stored. */
  readonly events: Pick<PubSub<EventTopics>, "subscribe">;
  /** The lease term this core serves now, a new object for each. */
  readonly leaseTerm: () => object | undefined;
  readonly priorityPolicy: PriorityPolicy;
  readonly clock: Clock;
  readonly homeOfflineAfterMs: number;
}

/** Answers Delivery's question from State. */
export class PushPermissions {
  readonly #options: PushPermissionOptions;
  // When a push first waited for the inventory owed now. The times of the link and of the debt do
  // not tell it: a quick reconnect, or a Ring session that stays down, can leave them as they were.
  // Another core can store that inventory, so a wait counts only in the lease term it began in.
  #wait: { readonly term: unknown; readonly from: number } | undefined;

  constructor(options: PushPermissionOptions) {
    this.#options = options;
    options.events.subscribe("inventory.paid", () => {
      this.#wait = undefined;
    });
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
    const { state, clock, homeOfflineAfterMs, leaseTerm } = this.#options;
    const stored = await state.health(signal);
    if (stored?.refresh_owed_since === undefined) return false;
    const now = clock.now();
    if (asOf(stored, now, { homeOfflineAfterMs }).home_link_status !== "up") {
      this.#wait = undefined;
      return false;
    }
    const term = leaseTerm();
    if (this.#wait?.term !== term) this.#wait = undefined;
    this.#wait ??= { term, from: now };
    return now - this.#wait.from < INVENTORY_WAIT_MS;
  }
}
