// The host's page's side of the player page's handshake (docs/embeds-under-the-host-policy.md, decision 2): the provider's
// page goes to the player page once it says it listens, and only to the frame the host's page made for it.

import type { PlayerMessage } from "./player-message.ts";
import { isPlayerReady } from "./player-ready.ts";

/** A window's `message` events, as `answerWhenReady` uses them: a `Window` has them. */
export interface MessageTarget {
  addEventListener(type: "message", listener: (event: { source: unknown; data: unknown }) => void): void;
  removeEventListener(type: "message", listener: (event: { source: unknown; data: unknown }) => void): void;
}

/** A frame whose page `answerWhenReady` answers: an `HTMLIFrameElement` is one. */
export interface AnsweredFrame {
  readonly contentWindow: { postMessage(message: unknown, origin: string): void } | null;
}

/**
 * Sends `message` to the page in `frame`, to `origin`, the first time that page says it listens (`PLAYER_READY`) in
 * `window`, its parent: never for another window's word, which a component's frame could send, and only once.
 *
 * @example
 * answerWhenReady(window, frame, { url: "https://www.youtube-nocookie.com/embed/abc", allow: [], title: "A talk" }, "https://frames.example");
 */
export function answerWhenReady(window: MessageTarget, frame: AnsweredFrame, message: PlayerMessage, origin: string): void {
  const answer = (event: { source: unknown; data: unknown }): void => {
    const page = frame.contentWindow;
    if (page === null || event.source !== page || !isPlayerReady(event.data)) return;
    window.removeEventListener("message", answer);
    page.postMessage(message, origin);
  };
  window.addEventListener("message", answer);
}
