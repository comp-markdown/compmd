// What the host's page sends the player page (docs/embeds-under-the-host-policy.md, decision 2): the provider's page its
// checks passed, and the title the provider's frame has for assistive technology.

import type { ProviderPage } from "../provider-page.ts";

/** A provider's page for the player page to frame, and its frame's title. */
export interface PlayerMessage extends ProviderPage {
  title: string;
}

/**
 * `data` as a player message, or `undefined` when it isn't one: a web page's address (`https:` or `http:`), its
 * features as strings, and a title. The host's page checked the page; this only keeps a message of another shape out.
 *
 * @example
 * playerMessageOf({ url: "https://www.youtube-nocookie.com/embed/abc", allow: ["fullscreen"], title: "A talk" }); // the same
 * playerMessageOf({ url: "javascript:alert(1)", allow: [], title: "" }); // undefined
 */
export function playerMessageOf(data: unknown): PlayerMessage | undefined {
  if (typeof data !== "object" || data === null) return undefined;
  const { url, allow, title } = data as Record<string, unknown>;
  if (typeof url !== "string" || typeof title !== "string" || !Array.isArray(allow) || !allow.every((feature) => typeof feature === "string")) return undefined;
  if (!URL.canParse(url) || !["https:", "http:"].includes(new URL(url).protocol)) return undefined;
  return { url, allow, title };
}
