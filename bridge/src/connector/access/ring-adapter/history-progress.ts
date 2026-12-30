// How far one camera's history was read (iteration 005, RW). A read goes back further than it needs
// to, for what Ring lists late. That older part can only add something: when Ring does not give it,
// or gives it damaged, the camera counts as read all the same, as it would without the extra part.
import type { RingHistoryEntry, WantedHistory } from "./ring-port.ts";

export class HistoryProgress {
  readonly entries: RingHistoryEntry[] = [];
  readonly #wanted: WantedHistory;
  // Ring lists from new to old. Once a page did not, an old event says nothing about later pages.
  #previous = Infinity;
  #isInOrder = true;
  #hasNeeded = false;
  // An entry that could not be read may be the press someone missed (K16).
  #isNeededUnreadable = false;
  #isOlderUnreadable = false;

  constructor(wanted: WantedHistory) {
    this.#wanted = wanted;
  }

  /** All that is needed was read. A needed event that comes after it in Ring's list ends that. */
  get hasNeeded(): boolean {
    return this.#hasNeeded;
  }

  /** An entry that was needed, or may have been, could not be read. */
  get isUnreadable(): boolean {
    const isOlderNeeded = this.#isOlderUnreadable && !this.#hasNeeded;
    return this.#isNeededUnreadable || isOlderNeeded;
  }

  /**
   * Takes Ring's next page, with `undefined` for each entry that could not be read. Returns true
   * when the pages after it can hold nothing that is wanted.
   */
  addPage(page: readonly (RingHistoryEntry | undefined)[]): boolean {
    let isReached = false;
    for (const entry of page) {
      if (entry === undefined) {
        this.#skipUnreadable();
        continue;
      }
      this.#note(entry.occurred_at);
      if (entry.occurred_at <= this.#wanted.from) isReached = true;
      else this.entries.push(entry);
    }
    return isReached && this.#isInOrder;
  }

  #note(at: number): void {
    this.#isInOrder &&= at <= this.#previous;
    this.#previous = at;
    this.#hasNeeded =
      at <= this.#wanted.needed && (this.#hasNeeded || this.#isInOrder);
  }

  #skipUnreadable(): void {
    if (this.#hasNeeded) this.#isOlderUnreadable = true;
    else this.#isNeededUnreadable = true;
  }
}
