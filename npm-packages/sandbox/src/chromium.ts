/**
 * Whether the browser is Chromium's: they alone have `navigator.userAgentData`, which a secure context has. A Chromium
 * that hides it is taken for another browser, which costs time or downloads, never what a page shows.
 */
export const CHROMIUM = typeof navigator !== "undefined" && "userAgentData" in navigator;
