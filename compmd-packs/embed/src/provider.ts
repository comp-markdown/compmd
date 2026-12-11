/**
 * What an embed's pack says about its provider (docs/embeds.md): what the facade shows, how its share links become its
 * player's address, and what its player needs from the browser and the box.
 *
 * @example
 * const youtube: Provider = {
 *   name: "YouTube",
 *   action: "Play",
 *   player: (url) => { const id = videoIdOf(url); return id && `https://www.youtube-nocookie.com/embed/${id}`; },
 *   allow: ["encrypted-media", "fullscreen", "picture-in-picture"],
 *   size: { ratio: "16 / 9" },
 * };
 */
export interface Provider {
  /**
   * Its name, as the facade shows it: `YouTube`; or, for a provider of many sites' pages, the name of the site of an
   * address it plays (`compmd.dev`).
   */
  name: string | ((url: string) => string);
  /** What the facade's button says: `Play` for a video, `Show the post` for a post. */
  action: string;
  /**
   * Its player's address for the address the author wrote, a share link (`https://youtu.be/…`), or `undefined` for one
   * this provider doesn't play: the use then shows its fallback, the author's link.
   */
  player: (url: string) => string | undefined;
  /**
   * Why it doesn't play `url`, for an address the author can mend (a Bluesky post's link that names its author's handle
   * rather than its DID): the warning the host reports. Without it, or for `undefined`, the warning says only that it
   * doesn't play the address.
   */
  refusal?: (url: string) => string | undefined;
  /**
   * The browser features its player uses (`fullscreen`, `encrypted-media`, …): the host keeps those of its short list
   * (docs/embeds.md, decision 3), never `autoplay`.
   */
  allow: readonly string[];
  /**
   * The player's size, which the facade takes, so the player opens in its place; or, for a provider whose players
   * differ, the size of the player of an address it plays (a song's against an album's).
   */
  size: PlayerSize | ((url: string) => PlayerSize);
}

/** A ratio of width to height for a player that scales (`16 / 9`), or a height in pixels for one of a fixed height. */
export type PlayerSize = { ratio: string } | { height: number };
