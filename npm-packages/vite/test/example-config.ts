// The example app as its tests build it with the plugin, once beforehand (`example.build.ts`), and serve the build.
import { join } from "node:path";
import type { InlineConfig } from "vite";
import { compmd } from "../src/plugin.ts";

export const EXAMPLE = join(import.meta.dirname, "../example");
export const OUT = join(import.meta.dirname, ".out/example");

/** The example's build, its two pages, served at `127.0.0.1:<port>`: an address, which `fetch` reaches on any machine. */
export function exampleConfig(port = 0): InlineConfig {
  const input = { main: join(EXAMPLE, "index.html"), readers: join(EXAMPLE, "readers/index.html") };
  return { root: EXAMPLE, configFile: false, logLevel: "warn", plugins: [compmd()], build: { outDir: OUT, emptyOutDir: true, target: "es2024", rolldownOptions: { input } }, preview: { host: "127.0.0.1", port, strictPort: true } };
}
