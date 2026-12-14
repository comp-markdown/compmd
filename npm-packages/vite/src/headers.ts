// The serving contract's headers (docs/hosting.md, decision 8), which every file of the bundle is served with: the
// dev and preview servers set them, and a `_headers` file gives them to a static host that reads one (H2). They are
// the sandbox's, which its check checks hosts against; the frames' player page goes without the `sandbox`
// (docs/embeds-under-the-host-policy.md, decision 3). No Node.

import { CONTRACT_HEADERS, contractHeadersOf, PLAYER_PAGE } from "@compmd/sandbox/check";

export { CONTRACT_HEADERS, contractHeadersOf };

/** The bundle's folders a host serves, under its origin: `manifest.json` isn't one, being the host's. */
export const SERVED = ["frames/", "packs/"] as const;

/**
 * A `_headers` file (as Cloudflare and Netlify read it) giving the bundle's files under `prefix` the contract's
 * headers, then taking the `sandbox` off the frames' player page: a file gets every rule that matches it, and
 * `! Content-Security-Policy` detaches what an earlier rule set (Cloudflare's syntax; Netlify documents none, so there
 * the player page keeps its `sandbox` and the hosting check says so).
 *
 * @param prefix The bundle's URL path on the site, ending in `/`: `/compmd/` for an app's `compmd/` folder.
 * @example
 * headersFile("/compmd/"); // "/compmd/frames/*\n  Content-Security-Policy: sandbox allow-scripts\n…"
 */
export function headersFile(prefix: string): string {
  const lines = Object.entries(CONTRACT_HEADERS).map(([name, value]) => `  ${name}: ${value}`);
  const rules = SERVED.map((folder) => [`${prefix}${folder}*`, ...lines].join("\n"));
  return [...rules, `${prefix}frames/:hash/${PLAYER_PAGE}\n  ! Content-Security-Policy`].join("\n\n") + "\n";
}
