// A use's ask for a page in its box (spec §7.4, `frame`; docs/embeds.md, decisions 2 to 4), checked by the host's page:
// for a permissive use, an address of an origin the configuration gives its pack; for a strict one, any `https:`
// address, which the reader confirms. Either way, only the features a player uses.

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
  const address = addressOf(url, ["https:", "http:"]);
  if (!address || !network.some((entry) => originOf(entry) === address.origin)) return undefined;
  return pageAt(address, allow);
}

/**
 * The page a strict use may have framed for its ask once the reader confirms it, or `undefined` when its address isn't
 * an `https:` one. Of `allow`, only the features a player uses are kept, each once.
 *
 * @example
 * confirmablePageOf("https://www.youtube-nocookie.com/embed/abc", ["fullscreen", "autoplay"]);
 * // { url: "https://www.youtube-nocookie.com/embed/abc", allow: ["fullscreen"] }
 */
export function confirmablePageOf(url: string, allow: readonly string[]): ProviderPage | undefined {
  const address = addressOf(url, ["https:"]);
  return address && pageAt(address, allow);
}

/** `url` resolved, or `undefined` for one that isn't a URL of one of `schemes`. */
function addressOf(url: string, schemes: readonly string[]): URL | undefined {
  try {
    const address = new URL(url);
    return schemes.includes(address.protocol) ? address : undefined;
  } catch {
    return undefined;
  }
}

function pageAt(address: URL, allow: readonly string[]): ProviderPage {
  return { url: address.href, allow: [...new Set(allow.filter((feature) => PLAYER_FEATURES.has(feature)))] };
}
