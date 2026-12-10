// A permissive use's ask for a page in its box (spec §7.4, `frame`; docs/embeds.md, decisions 2 to 4), checked by the
// host's page: an address of an origin the configuration gives the use's pack, with only the features a player uses.

/** The features a provider's player uses, which alone its page may be given; never `autoplay` (docs/embeds.md, decision 4). */
const PLAYER_FEATURES: ReadonlySet<string> = new Set(["encrypted-media", "fullscreen", "picture-in-picture", "clipboard-write", "web-share", "accelerometer", "gyroscope"]);

/** A page the host's page may frame in a use's box: its address, resolved, and the features its frame delegates. */
export interface ProviderPage {
  url: string;
  allow: string[];
}

/** `entry`'s origin, as a URL gives it; `undefined` for one that isn't a URL. */
function originOf(entry: string): string | undefined {
  try {
    return new URL(entry).origin;
  } catch {
    return undefined;
  }
}

/**
 * The page a use may have framed for its ask, or `undefined` when its address isn't a web page's of one of `network`,
 * its pack's origins. Of `allow`, only the features a player uses are kept, each once.
 *
 * @example
 * providerPageOf("https://www.youtube-nocookie.com/embed/abc", ["https://www.youtube-nocookie.com"], ["fullscreen", "autoplay"]);
 * // { url: "https://www.youtube-nocookie.com/embed/abc", allow: ["fullscreen"] }
 */
export function providerPageOf(url: string, network: readonly string[], allow: readonly string[]): ProviderPage | undefined {
  let address: URL;
  try {
    address = new URL(url);
  } catch {
    return undefined;
  }
  if (address.protocol !== "https:" && address.protocol !== "http:") return undefined;
  if (!network.some((entry) => originOf(entry) === address.origin)) return undefined;
  return { url: address.href, allow: [...new Set(allow.filter((feature) => PLAYER_FEATURES.has(feature)))] };
}
