// Where the bundle is served, as a host's adapter gives the page (docs/hosting.md, decision 9): `tauri-plugin-compmd`
// sets it with an initialization script, an Electron preload or a server's page the same way, so a page names none.

/** What a host's adapter sets on the page: `globalThis.__COMPMD__`. */
interface AdapterGlobals {
  origin?: unknown;
  player?: unknown;
}

/** The text the host's adapter gave the page as `name`, if it gave one. */
function given(name: keyof AdapterGlobals): string | undefined {
  const value = (globalThis as { __COMPMD__?: AdapterGlobals }).__COMPMD__?.[name];
  return typeof value === "string" ? value : undefined;
}

/** The bundle's origin the host's adapter gave the page (`globalThis.__COMPMD__.origin`), if it gave one. */
export const givenOrigin = (): string | undefined => given("origin");

/**
 * The http origin the host's adapter serves the player page of embeds on (`globalThis.__COMPMD__.player`), if it gave
 * one: for a bundle on a scheme of the app's own (docs/embeds-under-the-host-policy.md).
 */
export const givenPlayer = (): string | undefined => given("player");
