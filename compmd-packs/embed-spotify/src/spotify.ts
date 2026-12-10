// Spotify, as an embed's provider (docs/first-components.md, Embeds): its share links, its player on open.spotify.com,
// a row for a track or an episode and a list for the rest, and the features the player uses, `autoplay` never among them
// (docs/embeds.md, decision 4).
import type { PlayerSize, Provider } from "@comp-markdown/embed";

/** The origin Spotify's player is on, which a host gives the pack (its `network`). */
export const PLAYER_ORIGIN = "https://open.spotify.com";

/** What a share link names. */
export const KINDS = ["track", "album", "playlist", "episode", "show"] as const;
export type Kind = (typeof KINDS)[number];

/** What a share link names and its id, 22 letters and digits. */
export interface Item {
  kind: Kind;
  id: string;
}

/** A share link's path: an optional country (`/intl-de`), then the kind and the id. */
const PATH = /^(?:\/intl-[a-z]{2}(?:-[a-z]{2})?)?\/([a-z]+)\/([0-9A-Za-z]{22})$/;

const isKind = (kind: string): kind is Kind => (KINDS as readonly string[]).includes(kind);

/**
 * What `url` names: a share link, `https://open.spotify.com/track/ID` (an album, a playlist, an episode or a show
 * likewise), as Spotify's **Share** copies it, with `?si=` or a country in the path. `undefined` for any other address.
 *
 * @example
 * itemOf("https://open.spotify.com/intl-de/track/4cOdK2wGLETKBW3PvgPWqT?si=abc"); // { kind: "track", id: "4cOdK2wGLETKBW3PvgPWqT" }
 */
export function itemOf(url: string): Item | undefined {
  const address = URL.parse(url);
  if (address?.origin !== PLAYER_ORIGIN) return undefined;
  const [, kind = "", id = ""] = PATH.exec(address.pathname) ?? [];
  return isKind(kind) ? { kind, id } : undefined;
}

/** The player's address for `url`, or `undefined` for an address that isn't a share link. */
export function playerOf(url: string): string | undefined {
  const item = itemOf(url);
  return item && `${PLAYER_ORIGIN}/embed/${item.kind}/${item.id}`;
}

/** The player's height: a row for one track or episode, and a list for an album, a playlist or a show. */
export function sizeOf(url: string): PlayerSize {
  const kind = itemOf(url)?.kind;
  return { height: kind === "track" || kind === "episode" ? 152 : 352 };
}

export const spotify: Provider = {
  name: "Spotify",
  action: "Play",
  player: playerOf,
  allow: ["clipboard-write", "encrypted-media", "fullscreen", "picture-in-picture"],
  size: sizeOf,
};
