import { randomUUID } from "node:crypto";
import type { Clock } from "../../../utilities/clock/index.ts";

/** Owner-only browser handoffs. Keep receiver credentials out of URLs, cookies and persistent storage. */
export class BrowserPlayback {
  readonly #entries = new Map<
    string,
    { uri: string; token: string; until: number; timer: NodeJS.Timeout }
  >();

  readonly #origin: string;
  readonly #clock: Clock;
  constructor(origin: string, clock: Clock) {
    this.#origin = origin;
    this.#clock = clock;
  }

  issue(uri: string, token: string) {
    const id = randomUUID();
    const ttl = 300_000;
    if (this.#entries.size >= 1024) return undefined;
    const timer = setTimeout(() => {
      this.#remove(id);
    }, ttl);
    timer.unref();
    this.#entries.set(id, {
      uri,
      token,
      until: this.#clock.now() + ttl,
      timer,
    });
    return new URL("/admin/play/" + id, this.#origin).href;
  }

  #remove(id: string) {
    const entry = this.#entries.get(id);
    if (entry) clearTimeout(entry.timer);
    this.#entries.delete(id);
  }

  close() {
    for (const id of this.#entries.keys()) this.#remove(id);
  }

  /** Called only after the web handler verifies the owner session on this request. */
  request(id: string, incoming: Request) {
    const entry = this.#entries.get(id);
    if (!entry || this.#clock.now() >= entry.until) return undefined;
    const headers = new Headers({ authorization: "Bearer " + entry.token });
    const range = incoming.headers.get("range");
    if (range !== null) headers.set("range", range);
    return new Request(entry.uri, { headers, signal: incoming.signal });
  }
}
