// The player page's word to its parent that it listens (docs/embeds-under-the-host-policy.md, decision 2): the host's
// page sends it the provider's page only then. A frame's `load` doesn't say its script listens, and in WebKit a message
// posted from a same-origin frame's `load` listener arrives as the frame's own, which the player page refuses; an answer
// to this arrives as the parent's in Chrome and WebKit alike.

/** The message, which carries nothing else: anyone may read it. */
export const PLAYER_READY = { compmd: "player-ready" } as const;

/**
 * Whether `data` is the player page's word that it listens.
 *
 * @example
 * isPlayerReady(PLAYER_READY); // true
 * isPlayerReady({ url: "https://a.example/" }); // false
 */
export function isPlayerReady(data: unknown): boolean {
  return typeof data === "object" && data !== null && (data as { compmd?: unknown }).compmd === PLAYER_READY.compmd;
}
