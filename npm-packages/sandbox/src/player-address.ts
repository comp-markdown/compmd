// Which player page shows a provider's page (docs/embeds-under-the-host-policy.md, *YouTube in a desktop app on WebKit*):
// the one served with the frames, or, on a desktop app's own scheme, the one its adapter serves over http, since a
// browser sends a provider no referrer from such a scheme.

/** The sites that refuse to play for a page that sends no referrer, with their subdomains. */
const NEEDS_REFERRER = ["youtube.com", "youtube-nocookie.com"];

/** Whether the page at `url` is of a site that needs a referrer. */
function needsReferrer(url: string): boolean {
  const { hostname } = new URL(url);
  return NEEDS_REFERRER.some((site) => hostname === site || hostname.endsWith(`.${site}`));
}

/**
 * The address of the player page for the provider's page at `url`, next to the frame document at `frame`: on `player`,
 * the origin the host's adapter serves it on over http, when there is one. `undefined` when the provider would refuse to
 * play there: the use shows its fallback instead.
 *
 * @example
 * playerAddress("compmd://localhost/frames/1df3/strict.html", "https://www.youtube-nocookie.com/embed/abc", "http://127.0.0.1:4270");
 * // "http://127.0.0.1:4270/frames/1df3/player.html"
 */
export function playerAddress(frame: string, url: string, player?: string): string | undefined {
  const served = new URL("player.html", frame);
  if (player !== undefined) return new URL(served.pathname, player).href;
  const sendsReferrer = served.protocol === "https:" || served.protocol === "http:";
  return sendsReferrer || !needsReferrer(url) ? served.href : undefined;
}
