// X, as an embed's provider (docs/embeds.md, decision 14): a post's link on x.com or twitter.com, its embed page on
// platform.twitter.com, asked not to track the reader (`dnt=true`), at a fixed height, since a post's isn't known
// before it loads.
import type { Provider } from "@comp-markdown/embed";

/** The origin X's embed pages are on, which a host gives the pack (its `network`). */
export const EMBED_ORIGIN = "https://platform.twitter.com";

/** The post's box: a post's height isn't known before it loads, so this one, which a use changes with `height`. */
export const POST_HEIGHT = 600;

/** The names X's posts' links are on. */
const HOSTS = new Set(["x.com", "www.x.com", "mobile.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"]);
/** A post's path: its author's user name, then its number. */
const PATH = /^\/\w{1,15}\/status(?:es)?\/(\d{1,20})\/?$/;

/**
 * The number of the post `url` names: `https://x.com/<user>/status/<number>`, on twitter.com too. `undefined` for any
 * other address.
 *
 * @example
 * postOf("https://x.com/jack/status/20"); // "20"
 */
export function postOf(url: string): string | undefined {
  const address = URL.parse(url);
  if (address?.protocol !== "https:" || !HOSTS.has(address.hostname) || address.username !== "" || address.password !== "") return undefined;
  return PATH.exec(address.pathname)?.[1];
}

/** The post's embed page for `url`, with `dnt=true`, or `undefined` for an address that isn't a post's. */
export function embedOf(url: string): string | undefined {
  const id = postOf(url);
  if (id === undefined) return undefined;
  const embed = new URL("/embed/Tweet.html", EMBED_ORIGIN);
  embed.searchParams.set("id", id);
  embed.searchParams.set("dnt", "true");
  return embed.href;
}

export const x: Provider = {
  name: "X",
  action: "Show the post",
  player: embedOf,
  allow: [],
  size: { height: POST_HEIGHT },
};
