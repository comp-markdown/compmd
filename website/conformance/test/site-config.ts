// The conformance page as its page test uses it: built as the site builds it, with its own configuration, once
// beforehand (`conformance.build.ts`); the test serves the build.
import { hostStyles } from "@compmd/devtools/vite";
import { compmd } from "@compmd/vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { join } from "node:path";
import type { InlineConfig } from "vite";

const WEBSITE = join(import.meta.dirname, "../..");
export const OUT = join(import.meta.dirname, ".out");

/** The page's configuration, served at `port`. */
export function conformanceConfig(port = 0): InlineConfig {
  return {
    configFile: false,
    root: WEBSITE,
    base: "./",
    cacheDir: join(OUT, ".vite"),
    logLevel: "warn",
    // The host styles beside the playground, as the site serves them: the page's look is the site's examples'.
    plugins: [svelte(), compmd(), hostStyles("/playground/host-styles/")],
    worker: { format: "es" },
    optimizeDeps: { exclude: ["@compmd/devtools"] },
    build: { target: "es2024", outDir: join(OUT, "site"), emptyOutDir: true, rolldownOptions: { input: { conformance: join(WEBSITE, "conformance/index.html") } } },
    preview: { port, strictPort: true, cors: { origin: "*" } },
  };
}
