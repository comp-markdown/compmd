// SoundCloud, as an embed's provider (docs/first-components.md, Embeds): its track and playlist links, its player on
// w.soundcloud.com, a row for a track and a list for a playlist, and the features the player uses, `autoplay` never
// among them (docs/embeds.md, decision 4).
import type { PlayerSize, Provider } from "@comp-markdown/embed";

/** The origin SoundCloud's player is on, which a host gives the pack (its `network`). */
export const PLAYER_ORIGIN = "https://w.soundcloud.com";

/** A track's or a playlist's page, as the player takes it: `https://soundcloud.com/…`, with no query. */
export interface Sound {
  kind: "track" | "playlist";
  page: string;
}

/** A name in a SoundCloud address: an artist's or a track's. */
const NAME = "[a-z0-9_-]+";
const TRACK = new RegExp(`^/(${NAME})/(${NAME})/?$`);
const PLAYLIST = new RegExp(`^/(${NAME})/sets/(${NAME})/?$`);

/** An artist's own pages, whose addresses look like a track's. */
const PROFILE_PAGES = new Set(["tracks", "albums", "sets", "reposts", "likes", "followers", "following", "popular-tracks", "comments"]);

/**
 * The track or playlist `url` names: `https://soundcloud.com/ARTIST/TRACK`, or a playlist's
 * `https://soundcloud.com/ARTIST/sets/PLAYLIST`, as SoundCloud's **Share** copies them (its `si` and `utm_` left out).
 * `undefined` for any other address.
 *
 * @example
 * soundOf("https://soundcloud.com/forss/flickermood?si=abc"); // { kind: "track", page: "https://soundcloud.com/forss/flickermood" }
 */
export function soundOf(url: string): Sound | undefined {
  const address = URL.parse(url);
  if (address?.protocol !== "https:" || !["soundcloud.com", "www.soundcloud.com", "m.soundcloud.com"].includes(address.hostname)) return undefined;
  const path = address.pathname.toLowerCase();
  const playlist = PLAYLIST.exec(path);
  if (playlist) return { kind: "playlist", page: `https://soundcloud.com/${playlist[1] ?? ""}/sets/${playlist[2] ?? ""}` };
  const track = TRACK.exec(path);
  if (track && !PROFILE_PAGES.has(track[2] ?? "")) return { kind: "track", page: `https://soundcloud.com/${track[1] ?? ""}/${track[2] ?? ""}` };
  return undefined;
}

/** The player's address for `url`, or `undefined` for an address that isn't a track's or a playlist's. */
export function playerOf(url: string): string | undefined {
  const sound = soundOf(url);
  if (sound === undefined) return undefined;
  const player = new URL("/player/", PLAYER_ORIGIN);
  player.searchParams.set("url", sound.page);
  return player.href;
}

/** The player's height: a row for a track, and a list for a playlist. */
export function sizeOf(url: string): PlayerSize {
  return { height: soundOf(url)?.kind === "playlist" ? 450 : 166 };
}

export const soundcloud: Provider = {
  name: "SoundCloud",
  action: "Play",
  player: playerOf,
  allow: ["encrypted-media"],
  size: sizeOf,
};
