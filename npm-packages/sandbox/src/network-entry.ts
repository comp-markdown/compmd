// An entry of a permissive pack's network (spec §15), as a Content Security Policy source names it: an origin, every
// subdomain of a host, or every origin of a scheme. The configuration's reader (`compmd-project`) checks and normalizes
// what an app writes; this is what the sandbox does with an entry: put it in a frame's policy, and match an address
// against it as the browser does.

/**
 * An entry a policy reads as itself and nothing more: an origin, `https://*.` and a host, or `https:` alone. An origin
 * may end in `/`, which a policy reads as every path, as it reads the origin alone.
 */
const ENTRY = /^(?:https:|(?:(?:https?|wss?):\/\/(?:\*\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*|https?:\/\/\[[0-9a-f:]+\])(?::\d+)?\/?)$/i;

/** Every origin of the `https:` scheme. */
const EVERY_HTTPS_ORIGIN = "https:";

/** The wildcard of a host's subdomains, after the scheme. */
const SUBDOMAINS = "*.";

/** Whether `entry` is one a policy reads as itself and nothing more. */
export function isNetworkEntry(entry: string): boolean {
  return ENTRY.test(entry);
}

/**
 * Whether `entry` matches `address`'s origin, as the browser matches a policy's source: an origin, the same scheme,
 * host and port; `https://*.example.com`, a subdomain of `example.com` (never `example.com` itself) on `https:`, at the
 * port written (the scheme's own when none is); `https:`, any `https:` origin.
 *
 * @example
 * matchesNetworkEntry("https://*.example.com", new URL("https://tiles.example.com/a")); // true
 * matchesNetworkEntry("https://*.example.com", new URL("https://example.com/")); // false
 * matchesNetworkEntry("https:", new URL("https://anything.example/")); // true
 */
export function matchesNetworkEntry(entry: string, address: URL): boolean {
  if (!isNetworkEntry(entry)) return false;
  if (entry === EVERY_HTTPS_ORIGIN) return address.protocol === EVERY_HTTPS_ORIGIN;
  const wildcard = entry.indexOf(SUBDOMAINS);
  if (wildcard === -1) return new URL(entry).origin === address.origin;
  const parent = new URL(entry.slice(0, wildcard) + entry.slice(wildcard + SUBDOMAINS.length));
  return parent.protocol === address.protocol && parent.port === address.port && address.hostname.endsWith(`.${parent.hostname}`);
}
