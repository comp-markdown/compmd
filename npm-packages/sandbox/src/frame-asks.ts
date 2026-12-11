// A parent's end of its frame's asks (`ASKS`: `open`, `expand`, `frame`): window messages from the frame, not port
// messages. A reader's click in the frame reaches the parent's window, its activation and the frame's focus, before a
// window message the click made; a port's message, between two processes, may come first, and the parent would see no
// click in the frame (docs/sandbox-protocol.md, *The asks*).

import { ASK, type AskSource } from "./protocol/messages.ts";

/** A frame's asks, with the key its `hello` gives it: the parent takes only those its window's messages carry with it. */
export interface FrameAsks extends AskSource {
  readonly key: string;
}

type Listener = (event: { data: unknown }) => void;

/** A new key: 128 random bits, in hex. A frame of a plain `http:` page has no `crypto.randomUUID`. */
function newKey(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * The asks of `iframe`'s document, by a new key: messages to its parent's window whose `source` is the frame's window and
 * that carry the key. A document the frame navigated to has the same window but not the key, which only its parent's
 * `hello` gives, after a load the parent started.
 *
 * @example
 * const asks = frameAsks(iframe);
 * iframe.contentWindow?.postMessage({ type: HELLO, version: SANDBOX_VERSION, key: asks.key }, "*", [port2]);
 * connectChild(port1, { level: "strict", binds, asks, expand: (on) => expansion.ask(on) });
 */
export function frameAsks(iframe: HTMLIFrameElement): FrameAsks {
  const key = newKey();
  const parent = iframe.ownerDocument.defaultView;
  const taking = new Map<Listener, (event: MessageEvent) => void>();
  return {
    key,
    addEventListener: (_type, listener) => {
      const take = ({ source, data }: MessageEvent) => {
        if (source === null || source !== iframe.contentWindow || typeof data !== "object" || data === null) return;
        const { type, key: given, message } = data as { type?: unknown; key?: unknown; message?: unknown };
        if (type === ASK && given === key) listener({ data: message });
      };
      taking.set(listener, take);
      parent?.addEventListener("message", take);
    },
    removeEventListener: (_type, listener) => {
      const take = taking.get(listener);
      if (take) parent?.removeEventListener("message", take);
      taking.delete(listener);
    },
  };
}
