// The serving contract's headers (docs/hosting.md, decision 8), which every file of the bundle is served with, in every
// host: `@compmd/vite`'s servers and `_headers`, `compmd-host`'s `respond`, and the check that a host sends them.

/**
 * The headers of each file of the bundle: frames have an opaque origin, so their files load cross-origin and a host's
 * check reads the headers; a frame document is sandboxed even when opened on its own; a path's file never changes.
 */
export const CONTRACT_HEADERS: Readonly<Record<string, string>> = {
  "Content-Security-Policy": "sandbox allow-scripts",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Expose-Headers": "*",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "max-age=31536000, immutable",
};

/** The player page's file name in the bundle (docs/embeds-under-the-host-policy.md). */
export const PLAYER_PAGE = "player.html";

/**
 * The player page's headers: the contract's without its `sandbox`, which would give the page an opaque origin and the
 * provider's page in it too, so the provider's player would draw nothing (docs/embeds-under-the-host-policy.md,
 * decision 3). Its policy is in the page itself; the frame the host's page makes for it has the player's flags.
 */
export const PLAYER_HEADERS: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(CONTRACT_HEADERS).filter(([name]) => name !== "Content-Security-Policy"));

/** The player page's path in the bundle: in a frames' build, never a pack's file of the same name. */
const PLAYER_PATH = /^frames\/[^/]+\/player\.html$/;

/**
 * The headers the file at `path` of the bundle is served with: the player page's for a frames' build's `player.html`,
 * the contract's for every other, a pack's `player.html` too, which keeps its `sandbox`.
 *
 * @param path The file's path in the bundle, as the serving contract names it: `frames/<hash>/<file>` or
 *   `packs/<place>`, without the host's prefix (`/compmd/`).
 * @example
 * contractHeadersOf("frames/0123456789abcdef/player.html"); // PLAYER_HEADERS
 * contractHeadersOf("frames/0123456789abcdef/strict.html"); // CONTRACT_HEADERS
 * contractHeadersOf("packs/@kit/bars@1.0.0/player.html"); // CONTRACT_HEADERS
 */
export function contractHeadersOf(path: string): Readonly<Record<string, string>> {
  return PLAYER_PATH.test(path) ? PLAYER_HEADERS : CONTRACT_HEADERS;
}
