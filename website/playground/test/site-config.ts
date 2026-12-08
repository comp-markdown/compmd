// The playground as its page tests use it: built as the site builds it, once beforehand (`playground.build.ts`), with
// its own configuration and again with npm replaced by the local registry `npm.test.ts` runs; each test file serves a
// build at a port of its own.
import { hostStyles } from "@compmd/devtools/vite";
import { compmd } from "@compmd/vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { InlineConfig } from "vite";

const EDITOR = join(import.meta.dirname, "..");
export const OUT = join(import.meta.dirname, ".out");

/** The port of the local registry the npm build fetches packs from. */
export const REGISTRY_PORT = 4241;

/** The playground's builds: with its own configuration, and with npm the local registry. */
export type PlaygroundBuild = "playground" | "npm";

/** The folder `pnpm pack` writes the Mermaid pack's tarball to. */
export const TARBALLS = join(OUT, "tarball");

/** The Mermaid pack's tarball, as `pnpm pack` writes it for npm. */
export function mermaidTarball(): Buffer {
  return readFileSync(join(TARBALLS, readdirSync(TARBALLS).find((file) => file.endsWith(".tgz")) ?? ""));
}

/** The playground's configuration for `build`, built into `.out/<build>` and served at `port`. */
export function playgroundConfig(build: PlaygroundBuild, port = 0): InlineConfig {
  const own = JSON.parse(readFileSync(join(EDITOR, "compmd.config.json"), "utf8")) as Record<string, unknown>;
  const config = build === "npm" ? { ...own, registries: { "*": `http://127.0.0.1:${String(REGISTRY_PORT)}/` } } : own;
  return {
    configFile: false,
    root: EDITOR,
    base: "./",
    // Its own cache, where the sandbox's frames are built: the two builds run at the same time.
    cacheDir: join(OUT, build, ".vite"),
    logLevel: "warn",
    // The host styles beside the playground, as the site serves them.
    plugins: [svelte(), compmd({ config }), hostStyles("/host-styles/")],
    worker: { format: "es" },
    build: { target: "es2024", outDir: join(OUT, build, "site"), emptyOutDir: true },
    preview: { port, strictPort: true, cors: { origin: "*" } },
  };
}
