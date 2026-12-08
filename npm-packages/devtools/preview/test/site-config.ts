// The preview page as a site: how `preview.build.ts` builds it, beforehand, and how the test serves the build.
import { compmd } from "@compmd/vite";
import { hostStyles } from "@compmd/devtools/vite";
import { join } from "node:path";
import type { InlineConfig, PluginOption } from "vite";

export const OUT = join(import.meta.dirname, ".out");

/** The site's configuration, with `plugins` beside its own, served at `port`. */
export function siteConfig(port: number, plugins: PluginOption[] = []): InlineConfig {
  return {
    configFile: false,
    root: join(import.meta.dirname, ".."),
    base: "./",
    cacheDir: join(OUT, ".vite"),
    logLevel: "warn",
    plugins: [compmd(), hostStyles("/host-styles/"), ...plugins],
    worker: { format: "es" },
    build: { target: "es2024", outDir: join(OUT, "site"), emptyOutDir: true },
    preview: { port, strictPort: true },
  };
}
