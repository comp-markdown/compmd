// The example app as its tests build it with the plugin, once beforehand (`example.build.ts`), and serve the build.
import { join } from "node:path";
import type { InlineConfig } from "vite";
import { compmd } from "../src/plugin.ts";

export const EXAMPLE = join(import.meta.dirname, "../example");
export const OUT = join(import.meta.dirname, ".out/example");

/** The example's build, its two pages, served at `port`. */
export function exampleConfig(port = 0): InlineConfig {
  const input = { main: join(EXAMPLE, "index.html"), readers: join(EXAMPLE, "readers/index.html") };
  return { root: EXAMPLE, configFile: false, logLevel: "warn", plugins: [compmd()], build: { outDir: OUT, emptyOutDir: true, target: "es2024", rolldownOptions: { input } }, preview: { port, strictPort: true } };
}
