// How far one camera's history was read (iteration 005, RW). Two questions, with two answers:
// - May the camera's place move? As soon as Ring's list reached what is not needed any more, as in
//   the release before this one. A place that waits lets a press come back that a rule dropped, once
//   the rule is removed.
// - May something be missing? That is stricter, and decides whether the history is read again and
//   reported. The part before what is needed is read for what Ring lists late, and can only add
//   something: it counts for neither.
import type { RingHistoryEntry, WantedHistory } from "./ring-port.ts";

export class HistoryProgress {
  readonly entries: RingHistoryEntry[] = [];
  readonly #wanted: WantedHistory;
  // Ring lists from new to old. Once a page did not, an old event says nothing about later pages.
  #previous = Infinity;
  #isInOrder = true;
  #hasNeeded = false;
  #canMoveOn = false;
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

  /** The camera's place may move: an entry that is not needed came, in any order, or an empty page. */
  get canMoveOn(): boolean {
    return this.#canMoveOn;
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
    this.#canMoveOn ||= page.length === 0;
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
    const isOlder = at <= this.#wanted.needed;
    this.#hasNeeded = isOlder && (this.#hasNeeded || this.#isInOrder);
    this.#canMoveOn ||= isOlder;
  }

  #skipUnreadable(): void {
    if (this.#hasNeeded) this.#isOlderUnreadable = true;
    else this.#isNeededUnreadable = true;
  }
}
