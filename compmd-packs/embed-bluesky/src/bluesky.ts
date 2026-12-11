// Bluesky, as an embed's provider (docs/embeds.md, decision 14): a post's link that names its author's DID, its embed
// page on embed.bsky.app, at a fixed height, since a post's isn't known before it loads. A link that names a handle is
// refused with a warning saying where the DID is: resolving the handle would ask Bluesky before the post opens.
import type { Provider } from "@comp-markdown/embed";

/** The origin Bluesky's embed pages are on, which a host gives the pack (its `network`). */
export const EMBED_ORIGIN = "https://embed.bsky.app";

/** The post's box: a post's height isn't known before it loads, so this one, which a use changes with `height`. */
export const POST_HEIGHT = 600;

/** A post: its author's DID and its record key. */
export interface Post {
  did: string;
  rkey: string;
}

/** A DID Bluesky's accounts have: `did:plc:` and 24 letters and digits, or `did:web:` and a host name. */
const DID = /^did:(?:plc:[a-z2-7]{24}|web:[a-z0-9.-]+)$/i;
/** A record key (the AT Protocol's), other than `.` and `..`. */
const RKEY = /^(?!\.{1,2}$)[A-Za-z0-9._:~-]{1,512}$/;
/** A post's path: its author, a DID or a handle, and its record key. */
const PATH = /^\/profile\/([^/]+)\/post\/([^/]+)\/?$/;

/** The author and the record key of a post's link on bsky.app, whichever names the author; `undefined` for any other. */
function partsOf(url: string): { author: string; rkey: string } | undefined {
  const address = URL.parse(url);
  if (address?.protocol !== "https:" || address.hostname !== "bsky.app" || address.username !== "" || address.password !== "") return undefined;
  const [, author, rkey] = PATH.exec(address.pathname) ?? [];
  if (author === undefined || rkey === undefined || !RKEY.test(rkey)) return undefined;
  return { author: decodeURIComponent(author), rkey };
}

/**
 * The post `url` names, a link on bsky.app that names its author's DID:
 * `https://bsky.app/profile/did:plc:…/post/…`. `undefined` for a link that names a handle, and for any other address.
 *
 * @example
 * postOf("https://bsky.app/profile/did:plc:z72i7hdynmk6r22z27h6tvur/post/3n4dlnvtgi22g"); // { did: "did:plc:z72i…", rkey: "3n4dlnvtgi22g" }
 */
export function postOf(url: string): Post | undefined {
  const parts = partsOf(url);
  if (parts === undefined || !DID.test(parts.author)) return undefined;
  return { did: parts.author, rkey: parts.rkey };
}

/** The post's embed page for `url`, or `undefined` for an address that isn't a post's link with a DID. */
export function embedOf(url: string): string | undefined {
  const post = postOf(url);
  return post === undefined ? undefined : `${EMBED_ORIGIN}/embed/${post.did}/app.bsky.feed.post/${post.rkey}`;
}

/** The warning for a post's link that names its author's handle, which the author mends with the DID. */
export function refusalOf(url: string): string | undefined {
  const parts = partsOf(url);
  if (parts === undefined || parts.author.startsWith("did:")) return undefined;
  return `Bluesky's embed needs the post's link with its author's DID, not the handle ${parts.author}: https://bsky.app/profile/did:plc:…/post/${parts.rkey}. Bluesky's "Embed post", in the post's menu, gives the DID, in its at:// address.`;
}

export const bluesky: Provider = {
  name: "Bluesky",
  action: "Show the post",
  player: embedOf,
  refusal: refusalOf,
  allow: [],
  size: { height: POST_HEIGHT },
};
