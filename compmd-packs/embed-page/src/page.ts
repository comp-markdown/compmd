// A web page, as an embed's provider (docs/embeds.md, decision 13): the page at the address the author wrote, `https:`
// only, named by its site, with none of a player's browser features. The host's page frames it: at once for a permissive
// use given the page's origin, on the reader's confirmation of the full address for a strict one (decision 2).
import type { Provider } from "@comp-markdown/embed";

/**
 * The page `url` names, as the host frames it: `url` itself, written as a browser does (`https://compmd.dev/`), or
 * `undefined` for an address that isn't `https:` or that carries a user name or password.
 *
 * @example
 * pageOf("https://compmd.dev"); // "https://compmd.dev/"
 * pageOf("http://compmd.dev/"); // undefined
 */
export function pageOf(url: string): string | undefined {
  const address = URL.parse(url);
  if (address?.protocol !== "https:" || address.username !== "" || address.password !== "") return undefined;
  return address.href;
}

/**
 * The site the facade names: the address's host, with its port when it has one, an international name as the browser
 * spells it (`xn--…`), so one that looks like another site's shows as itself.
 *
 * @example
 * siteOf("https://compmd.dev/guides/"); // "compmd.dev"
 */
export function siteOf(url: string): string {
  return URL.parse(url)?.host ?? url;
}

export const page: Provider = {
  name: siteOf,
  action: "Open the page",
  player: pageOf,
  allow: [],
  size: { ratio: "4 / 3" },
};
