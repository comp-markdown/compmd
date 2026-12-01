// The host style the writer chose in the preview, kept in a cookie: the editors' language server and `compmd-pack dev`
// serve the preview on a new port each time they start, and a cookie is kept per host, not per port, as the page's
// storage is. A preference, never a secret: any page of the same host may read it.

import { hostStyleOf, type HostStyle } from "./host-styles.ts";

const COOKIE = "compmd-host-style";
/** A year, in seconds. */
const KEPT = 365 * 24 * 60 * 60;

/** The host style kept in `document`'s cookies; `undefined` when none is. */
export function chosenHostStyle(document: Document): HostStyle | undefined {
  const kept = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
  return hostStyleOf(kept);
}

/** Keeps `style` in `document`'s cookies, for every port of its host. */
export function keepHostStyle(document: Document, style: HostStyle): void {
  document.cookie = `${COOKIE}=${style}; path=/; max-age=${String(KEPT)}; SameSite=Strict`;
}
