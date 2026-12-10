// Vimeo, as an embed's provider (docs/first-components.md, Embeds): its video links, its player on player.vimeo.com
// with `dnt=1` (no tracking of the reader), and the features the player uses, `autoplay` never among them
// (docs/embeds.md, decision 4).
import type { Provider } from "@comp-markdown/embed";

/** The origin Vimeo's player is on, which a host gives the pack (its `network`). */
export const PLAYER_ORIGIN = "https://player.vimeo.com";

/** A video, and the key of an unlisted one, which its link carries and its player needs. */
export interface Video {
  id: string;
  key?: string;
}

/** A video's path: its number, then an unlisted video's key. */
const PATH = /^\/(\d+)(?:\/([0-9a-f]+))?\/?$/;

/**
 * The video `url` names: `https://vimeo.com/ID`, or an unlisted video's `https://vimeo.com/ID/KEY`. `undefined` for
 * any other address.
 *
 * @example
 * videoOf("https://vimeo.com/76979871"); // { id: "76979871" }
 */
export function videoOf(url: string): Video | undefined {
  const address = URL.parse(url);
  if (address?.protocol !== "https:" || (address.hostname !== "vimeo.com" && address.hostname !== "www.vimeo.com")) return undefined;
  const [, id, key] = PATH.exec(address.pathname) ?? [];
  if (id === undefined) return undefined;
  return key === undefined ? { id } : { id, key };
}

/** The player's address for `url`, with `dnt=1`, or `undefined` for an address that isn't a video's. */
export function playerOf(url: string): string | undefined {
  const video = videoOf(url);
  if (video === undefined) return undefined;
  const player = new URL(`/video/${video.id}`, PLAYER_ORIGIN);
  if (video.key !== undefined) player.searchParams.set("h", video.key);
  player.searchParams.set("dnt", "1");
  return player.href;
}

export const vimeo: Provider = {
  name: "Vimeo",
  action: "Play",
  player: playerOf,
  allow: ["fullscreen", "picture-in-picture", "clipboard-write", "encrypted-media", "web-share"],
  size: { ratio: "16 / 9" },
};
