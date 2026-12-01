// The host styles as a Vite plugin: the package's `host-styles/` folder served at a path of the site, on its dev
// server and in its build, for a page that gives the preview or a sandbox's frames a host style.

import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

/** The package's `host-styles/` folder, beside this module in `dist/`. */
const FOLDER = new URL("./host-styles/", import.meta.url);

/** Each host style's file, and the files they import, by name. */
const files = (): string[] => readdirSync(fileURLToPath(FOLDER)).filter((name) => name.endsWith(".css"));

/**
 * Serves the host styles' files at `path` (`/host-styles/`, say) on the dev server, and writes them there in the build.
 * Frames have an opaque origin, so each file is any origin's to load.
 *
 * @example
 * // vite.config.ts
 * export default { plugins: [hostStyles("/playground/host-styles/")] };
 */
export function hostStyles(path: string): Plugin {
  if (!path.startsWith("/") || !path.endsWith("/")) throw new Error(`hostStyles: "${path}" isn't a folder's path, from "/" to "/"`);
  return {
    name: "compmd-devtools:host-styles",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const asked = new URL(request.url ?? "/", "http://localhost").pathname;
        const name = asked.startsWith(path) ? asked.slice(path.length) : undefined;
        if (name === undefined || !files().includes(name)) {
          next();
          return;
        }
        response.setHeader("Content-Type", "text/css");
        response.setHeader("Access-Control-Allow-Origin", "*");
        response.end(readFileSync(new URL(name, FOLDER)));
      });
    },
    generateBundle() {
      for (const name of files()) this.emitFile({ type: "asset", fileName: `${path.slice(1)}${name}`, source: readFileSync(new URL(name, FOLDER)) });
    },
  };
}
