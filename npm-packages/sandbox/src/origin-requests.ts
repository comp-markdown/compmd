// A frame's requests that the reader be asked about an origin again, from the button beside a refused image or file
// (docs/remote-images.md, decision 6). Code in the frame may send them as often as it likes: after a refusal, the
// reader isn't asked about that origin again for a while.

import type { ImageGate } from "./image-gate.ts";

/** How long a frame may not ask about an origin again after the reader refused it, in ms (docs/remote-images.md, decision 6). */
export const ASK_AGAIN_MS = 60_000;

/**
 * One frame's requests, which ask `gate` again (`ImageGate.askAgain`), and not again within `ASK_AGAIN_MS` of the
 * reader refusing that origin. The caller checks first that the frame was sent something of the origin.
 *
 * @example
 * const requests = new OriginRequests(gate);
 * await requests.ask("https://photos.example.com");
 */
export class OriginRequests {
  readonly #gate: ImageGate;
  /** When the reader last refused an origin the frame asked about, by origin. */
  readonly #refusedAt = new Map<string, number>();

  constructor(gate: ImageGate) {
    this.#gate = gate;
  }

  /** Asks the reader about `origin` again, unless they refused it less than `ASK_AGAIN_MS` before `now`. */
  async ask(origin: string, now: () => number = Date.now): Promise<void> {
    const refused = this.#refusedAt.get(origin);
    if (refused !== undefined && now() - refused < ASK_AGAIN_MS) return;
    if (!(await this.#gate.askAgain(origin))) this.#refusedAt.set(origin, now());
  }
}
