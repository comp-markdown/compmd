// Instagram, as an embed's provider (docs/embeds.md, decision 14): a post's or a reel's link, its embed page on
// www.instagram.com, at a fixed height, since a post's isn't known before it loads.
import type { Provider } from "@comp-markdown/embed";

/** The origin Instagram's embed pages are on, which a host gives the pack (its `network`). */
export const EMBED_ORIGIN = "https://www.instagram.com";

/**
 * The post's box: a post's height isn't known before it loads, and every post has a picture, so this one, which a use
 * changes with `height`.
 */
export const POST_HEIGHT = 720;

/** The names Instagram's posts' links are on. */
const HOSTS = new Set(["instagram.com", "www.instagram.com"]);
/** A post's or a reel's path, after its author's user name or not: its short code. */
const PATH = /^(?:\/[\w.]{1,30})?\/(?:p|reels?|tv)\/([\w-]{5,64})\/?$/;

/**
 * The short code of the post `url` names: `https://www.instagram.com/p/<code>/`, or a reel's, `/reel/<code>/`.
 * `undefined` for any other address.
 *
 * @example
 * postOf("https://www.instagram.com/p/BsOGulcndj-/"); // "BsOGulcndj-"
 */
export function postOf(url: string): string | undefined {
  const address = URL.parse(url);
  if (address?.protocol !== "https:" || !HOSTS.has(address.hostname) || address.username !== "" || address.password !== "") return undefined;
  return PATH.exec(address.pathname)?.[1];
}

/** The post's embed page for `url`, or `undefined` for an address that isn't a post's or a reel's. */
export function embedOf(url: string): string | undefined {
  const code = postOf(url);
  return code === undefined ? undefined : `${EMBED_ORIGIN}/p/${code}/embed/`;
}

export const instagram: Provider = {
  name: "Instagram",
  action: "Show the post",
  player: embedOf,
  allow: [],
  size: { height: POST_HEIGHT },
};
