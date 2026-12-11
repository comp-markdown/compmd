// A permissive frame's network: its parent sends the directives for its pack's origins (`networkPolicy`), and the
// frame adds them as its second policy (`narrowed`), with everything else its first policy allows and nothing more.

import { isNetworkEntry } from "../network-entry.ts";

/**
 * The directives that give a permissive frame `origins`, its pack's network (spec §15), for its parent to send in
 * `level`.
 *
 * @throws Error for an entry that isn't an origin (`https://tiles.example.com`), a host's subdomains
 * (`https://*.example.com`) or `https:`.
 */
export function networkPolicy(origins: readonly string[]): string {
  const wrong = origins.find((origin) => !isNetworkEntry(origin));
  if (wrong !== undefined) throw new Error(`\`${wrong}\` isn't an origin a permissive pack may reach`);
  const listed = origins.join(" ");
  const or = (sources: string) => [sources, listed].filter(Boolean).join(" ") || "'none'";
  // Fonts as `blob:` too: a document's own, whose files the host gives, as a strict frame's are.
  return [`connect-src ${or("")}`, `img-src ${or("data: blob:")}`, `font-src ${or("'self' blob:")}`, `media-src ${or("")}`].join("; ");
}

/**
 * The second policy of a permissive frame whose first is `first`: nothing but what `first` allows, `network` adds and
 * nested frames of `strictUrl`, its `strict.html`, since `default-src 'none'` covers every other kind of request.
 */
export function narrowed(first: string, network: string, strictUrl: string): string {
  return ["default-src 'none'", first, network, `frame-src ${strictUrl}`, `child-src ${strictUrl}`].join("; ");
}
