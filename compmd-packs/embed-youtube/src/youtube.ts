// YouTube, as an embed's provider (docs/first-components.md, Embeds): its share links, its player on
// youtube-nocookie.com, and the features the player uses, `autoplay` never among them (docs/embeds.md, decision 4).
import type { Provider } from "@comp-markdown/embed";

/** The origin YouTube's player is on, which a host gives the pack (its `network`). */
export const PLAYER_ORIGIN = "https://www.youtube-nocookie.com";

/** A video's id: 11 letters, digits, `-` and `_`. */
const VIDEO_ID = /^[\w-]{11}$/;

/** Hosts whose `/watch?v=` addresses are a video's, as a browser's address bar shows them. */
const WATCH_HOSTS = new Set(["www.youtube.com", "youtube.com", "m.youtube.com"]);

/** A video, and the second it starts at, from a share link's `t` (`42` or `42s`). */
export interface Video {
  id: string;
  start?: number;
}

/**
 * The video `url` names: a share link (`https://youtu.be/ID`, with `?t=` for a start), or a watch page's address
 * (`https://www.youtube.com/watch?v=ID`). `undefined` for any other address.
 *
 * @example
 * videoOf("https://youtu.be/M7lc1UVf-VE?t=42"); // { id: "M7lc1UVf-VE", start: 42 }
 */
export function videoOf(url: string): Video | undefined {
  const address = URL.parse(url);
  if (address?.protocol !== "https:") return undefined;
  const id = address.hostname === "youtu.be" ? address.pathname.slice(1) : WATCH_HOSTS.has(address.hostname) && address.pathname === "/watch" ? address.searchParams.get("v") : null;
  if (id === null || !VIDEO_ID.test(id)) return undefined;
  const start = /^(\d+)s?$/.exec(address.searchParams.get("t") ?? "")?.[1];
  return start === undefined ? { id } : { id, start: Number(start) };
}

/** The player's address for `url`, or `undefined` for an address that isn't a video's. */
export function playerOf(url: string): string | undefined {
  const video = videoOf(url);
  if (video === undefined) return undefined;
  const player = new URL(`/embed/${video.id}`, PLAYER_ORIGIN);
  if (video.start !== undefined) player.searchParams.set("start", String(video.start));
  return player.href;
}

export const youtube: Provider = {
  name: "YouTube",
  action: "Play",
  player: playerOf,
  allow: ["accelerometer", "clipboard-write", "encrypted-media", "gyroscope", "picture-in-picture", "web-share", "fullscreen"],
  size: { ratio: "16 / 9" },
};
