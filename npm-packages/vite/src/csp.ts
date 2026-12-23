// The sources a host's page adds to its content security policy (docs/hosting.md, decision 10): the frames from the
// origin, Shiki and Temml from the frames' folder in host mode, WebAssembly for Shiki's Oniguruma, the packs' files to
// fetch (in Chromium the page fetches a pack's module once for all its frames), and the registry proxy with
// `fetch: "host"`. Never scripts from the packs' folder, nor the whole origin: a pack's code runs in frames only. No Node.

import type { ReadConfig } from "./config.ts";

/** A page's policy as directives, each with its sources, as `tauri.conf.json`'s `security.csp` takes it. */
export type Csp = Record<string, string[]>;

/**
 * The sources a host's page adds to its policy for the bundle served at `origin`.
 *
 * @param origin Where the bundle is served: a custom scheme's (`compmd://localhost`), a user-content domain, or an
 *   app's own folder (`https://app.example/compmd/`).
 * @param config The configuration (`readConfig`): with registries the host fetches from, the page reaches the proxy.
 * @param player Where a desktop app serves the player page of embeds beside its scheme, `http://127.0.0.1:4270`
 *   (`tauri-plugin-compmd`'s `init_with_player`), which the page frames too.
 * @example
 * cspFor("compmd://localhost", readConfig(json));
 * // { "frame-src": ["compmd://localhost/"], "script-src": ["compmd://localhost/frames/", "'wasm-unsafe-eval'"], … }
 */
export function cspFor(origin: string, config?: Pick<ReadConfig, "registries" | "fetch">, player?: string): Csp {
  const folder = (url: string) => url.replace(/\/*$/, "/");
  const base = folder(origin);
  const frames = `${base}frames/`;
  const proxied = config !== undefined && config.fetch === "host" && Object.keys(config.registries).length > 0;
  return {
    "frame-src": [base, ...(player === undefined ? [] : [folder(player)])],
    // Compiling WebAssembly, for code highlighted with Oniguruma: only in the host's page, which runs its own code.
    "script-src": [frames, "'wasm-unsafe-eval'"],
    "connect-src": [frames, `${base}packs/`, ...(proxied ? [`${base}registry/`] : [])],
    "frame-ancestors": ["'none'"],
  };
}
