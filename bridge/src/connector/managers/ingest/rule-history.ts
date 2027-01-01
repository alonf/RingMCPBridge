// Which household rules held before the current ones (iteration 005, RW). A paired camera's press
// that only Ring's history shows is found some time after it was made. If a rule dropped presses
// then, it stays untold, also when the rule is gone by the time of the read.
import type { EarlierRules } from "../../access/outbox-store/index.ts";
import type { EventRule } from "../../../utilities/config/index.ts";

export class RuleHistory {
  readonly #read: (signal: AbortSignal) => Promise<readonly EarlierRules[]>;
  #saved: readonly EarlierRules[] | undefined;
  // The changes of this process. A read may find one of them again, which does no harm.
  readonly #noted: EarlierRules[] = [];

  constructor(read: (signal: AbortSignal) => Promise<readonly EarlierRules[]>) {
    this.#read = read;
  }

  /** Reads, once, what earlier processes saved. */
  async load(signal: AbortSignal): Promise<void> {
    this.#saved ??= await this.#read(signal);
  }

  /** These rules held until now. */
  note(earlier: EarlierRules): void {
    this.#noted.push(earlier);
  }

  /** The rules that held at some moment from `from` to `to`, without the current ones. */
  between(from: number, to: number): readonly (readonly EventRule[])[] {
    const ended = [...(this.#saved ?? []), ...this.#noted]
      .filter(({ until }) => until > from)
      .sort((a, b) => a.until - b.until);
    return ended
      .filter((_, n) => (ended[n - 1]?.until ?? from) <= to)
      .map(({ rules }) => rules);
  }
}
