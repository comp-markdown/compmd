// A page's relative destinations, resolved by the host: the processor writes them relative to the document it processed
// (spec §12.3), and a host showing several documents in one page, a review's two revisions side by side, gives each
// view its own document's base. Without a resolver they stay as written, and the page's URL is their base.
import { urlScheme } from "./html.ts";

/** What a destination is for: a link's `href`, an image's `src`, a font's file, or a `file` param's (spec §7.3). */
export type DestinationKind = "link" | "image" | "font" | "file";

/** The URL a relative destination of the document stands for, as the host resolves it against the document's base. */
export type DestinationResolver = (destination: string, kind: DestinationKind) => string;

/** Whether `destination` is relative: neither empty, nor a `#` fragment of the page, nor a URL with a scheme. */
const isRelative = (destination: string): boolean => destination !== "" && !destination.startsWith("#") && urlScheme(destination) === undefined;

/**
 * `destination` resolved by `resolve` when it is relative; as written otherwise, or without a resolver.
 *
 * @example
 * const base = (to: string) => new URL(to, "https://example.com/rev/a1/docs/notes.comp.md").href;
 * resolveDestination("img/map.png", "image", base); // "https://example.com/rev/a1/docs/img/map.png"
 * resolveDestination("#tides", "link", base); // "#tides"
 */
export function resolveDestination(destination: string, kind: DestinationKind, resolve: DestinationResolver | undefined): string {
  return resolve !== undefined && isRelative(destination) ? resolve(destination, kind) : destination;
}
