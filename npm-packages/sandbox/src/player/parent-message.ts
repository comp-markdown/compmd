// Which message the player page takes (docs/embeds-under-the-host-policy.md, decision 2, threats P1 and P2): only its
// parent's, and only when it has one. A component's frame that navigates itself to the player page is that page's
// window, with the host's page as its parent, which never sends it one; a sibling frame's message isn't its parent's.

import { playerMessageOf, type PlayerMessage } from "./player-message.ts";

/** The player page's window, as far as this reads it. */
export interface PlayerWindow {
  readonly parent: unknown;
}

/**
 * The player message `event` carries for `own`, the player page's window, or `undefined` when it isn't its parent's
 * (a sibling's, its own, a window it opened) or isn't a player message.
 *
 * @example
 * window.addEventListener("message", (event) => {
 *   const message = parentMessageOf(event, window);
 *   if (message) document.body.append(providerFrame(document, message, message.title));
 * });
 */
export function parentMessageOf(event: { readonly source: unknown; readonly data: unknown }, own: PlayerWindow): PlayerMessage | undefined {
  if (own.parent === own || event.source !== own.parent) return undefined;
  return playerMessageOf(event.data);
}
