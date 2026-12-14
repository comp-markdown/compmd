// The requests a page makes, for the site check to say what kept its network busy when it never went quiet (CMD-721):
// the ones still open, and the ones started lately. Chrome's network goes quiet after half a second with no request
// open, so a page that keeps starting short requests is never quiet with none open at the moment it is asked.

/** A request as the log keeps it: what it asked for, from where, and when it started and ended (ms, the log's clock). */
export interface LoggedRequest {
  url: string;
  /** Its resource type: `document`, `script`, `fetch`, … */
  type: string;
  /** The URL of the frame that made it, or the worker's. */
  from: string;
  started: number;
  ended?: number;
}

/** How many of the requests started lately a report names, the latest first. */
const LATEST = 10;

/**
 * Each request a page made, kept as itself rather than by its URL, so a URL asked for twice is two requests, the
 * second still open once the first is answered.
 */
export class RequestLog {
  readonly #requests = new Map<object, LoggedRequest>();
  readonly #now: () => number;

  /** @param now the clock, in milliseconds. */
  constructor(now: () => number = () => performance.now()) {
    this.#now = now;
  }

  /** `request` started; `request` is the key its end is told by. */
  started(request: object, details: Omit<LoggedRequest, "started" | "ended">): void {
    this.#requests.set(request, { ...details, started: this.#now() });
  }

  /** `request` was answered, or failed. */
  ended(request: object): void {
    const logged = this.#requests.get(request);
    if (logged) logged.ended = this.#now();
  }

  /** The requests not answered yet, oldest first. */
  open(): LoggedRequest[] {
    return [...this.#requests.values()].filter((request) => request.ended === undefined);
  }

  /**
   * What kept the network busy: the requests still open, each with how long it has been, and how many started in the
   * last `windowMs`, with the latest of them, each with when it started and how long it took.
   */
  report(windowMs: number): string {
    const now = this.#now();
    const ms = (value: number): string => `${value.toFixed(0)} ms`;
    const open = this.open().map((request) => `${request.url} (${request.type}, from ${request.from}, open ${ms(now - request.started)})`);
    const recent = [...this.#requests.values()].filter((request) => request.started >= now - windowMs).reverse();
    const latest = recent.slice(0, LATEST).map((request) => {
      const took = request.ended === undefined ? "still open" : `took ${ms(request.ended - request.started)}`;
      return `${request.url} (${request.type}, from ${request.from}, ${ms(now - request.started)} ago, ${took})`;
    });
    return [
      `open: ${open.join("; ") || "none"}`,
      `started in the last ${ms(windowMs)}: ${String(recent.length)}${latest.length > 0 ? `, the latest: ${latest.join("; ")}` : ""}`,
    ].join("\n");
  }
}
