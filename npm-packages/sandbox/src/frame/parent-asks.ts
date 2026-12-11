// A frame's end of its asks (`ASKS`): window messages to its parent, with the key its parent's `hello` gave
// (`frameAsks`, docs/sandbox-protocol.md, *The asks*).

import { ASK, type AskSink } from "../protocol/messages.ts";

/**
 * Where a frame posts its asks: `parent`'s window, each with `key`. The frame's origin is opaque, so it names none: the
 * message goes to whatever document `parent` holds, the one that made the frame and gave it the key.
 *
 * @example
 * serveParent(port, handlers, parentAsks(window.parent, key));
 */
export function parentAsks(parent: Window, key: string): AskSink {
  return {
    postMessage: (message) => {
      parent.postMessage({ type: ASK, key, message }, "*");
    },
  };
}
