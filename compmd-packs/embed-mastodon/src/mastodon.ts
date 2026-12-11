// Mastodon, as an embed's provider (docs/embeds.md, decision 14): a post on any server, each server its own origin, so
// the provider is the post's server, as embed-page's is the page's site (decision 13). Only an address shaped like a
// post is taken, opened at its embed page, at a fixed height, since a post's isn't known before it loads.
import type { Provider } from "@comp-markdown/embed";

/** The post's box: a post's height isn't known before it loads, so this one, which a use changes with `height`. */
export const POST_HEIGHT = 600;

/** A post: its server's origin, its author's user name on that server, and its number. */
export interface Post {
  origin: string;
  user: string;
  id: string;
}

/** A post's path: its author, a user name of the server's own, then its number. */
const PATH = /^\/@(\w{1,30})\/(\d{1,20})\/?$/;

/**
 * The post `url` names: `https://<server>/@<user>/<number>`, with no user name or password before the server.
 * `undefined` for any other address: a profile's, a remote account's (`/@user@other.server/…`), an `http:` one.
 *
 * @example
 * postOf("https://mastodon.social/@Mastodon/117762358651459689"); // { origin: "https://mastodon.social", user: "Mastodon", id: "117762358651459689" }
 */
export function postOf(url: string): Post | undefined {
  const address = URL.parse(url);
  if (address?.protocol !== "https:" || address.username !== "" || address.password !== "") return undefined;
  const [, user, id] = PATH.exec(address.pathname) ?? [];
  return user === undefined || id === undefined ? undefined : { origin: address.origin, user, id };
}

/** The post's embed page for `url`, `https://<server>/@<user>/<number>/embed`, or `undefined` for one that isn't a post's. */
export function embedOf(url: string): string | undefined {
  const post = postOf(url);
  return post === undefined ? undefined : `${post.origin}/@${post.user}/${post.id}/embed`;
}

/**
 * The server the facade names: the address's host, with its port when it has one, an international name as the browser
 * spells it (`xn--…`), so one that looks like another server's shows as itself.
 *
 * @example
 * serverOf("https://mastodon.social/@Mastodon/117762358651459689"); // "mastodon.social"
 */
export function serverOf(url: string): string {
  return URL.parse(url)?.host ?? url;
}

export const mastodon: Provider = {
  name: serverOf,
  action: "Show the post",
  player: embedOf,
  allow: [],
  size: { height: POST_HEIGHT },
};
