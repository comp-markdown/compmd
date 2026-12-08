// The Components page as its page test uses it: built as the site builds it, with its own configuration, once
// beforehand (`components.build.ts`), with this repository's Mermaid pack packed as it is published, which the test's
// npm serves; the test serves the build.
import { hostStyles } from "@compmd/devtools/vite";
import { compmd } from "@compmd/vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { InlineConfig } from "vite";

const WEBSITE = join(import.meta.dirname, "../..");
export const OUT = join(import.meta.dirname, ".out");

/** The Mermaid pack's tarball, as `pnpm pack` writes it for npm. */
export function mermaidTarball(): Buffer {
  return readFileSync(join(OUT, readdirSync(OUT).find((file) => file.endsWith(".tgz")) ?? ""));
}

/** The page's configuration, served at `port`. */
export function componentsConfig(port = 0): InlineConfig {
  return {
    configFile: false,
    root: WEBSITE,
    base: "./",
    cacheDir: join(OUT, ".vite"),
    logLevel: "warn",
    // The host styles beside the playground, as the site serves them: a demo's page looks as the site's examples do.
    plugins: [svelte(), compmd(), hostStyles("/playground/host-styles/")],
    worker: { format: "es" },
    build: { target: "es2024", outDir: join(OUT, "site"), emptyOutDir: true, rolldownOptions: { input: { components: join(WEBSITE, "components/index.html") } } },
    preview: { port, strictPort: true, cors: { origin: "*" } },
  };
}
