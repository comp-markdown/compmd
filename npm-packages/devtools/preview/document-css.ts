// The page's look, `@compmd/devtools`' `document.css`, at `/document.css` beside the preview's page: in its build, which
// the language server embeds and serves to the frames, and on a dev server. One file for this page and for every other
// host of the preview (`compmd-pack dev`'s page links the same).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const FILE = "document.css";

/** The stylesheet's text, from the Developer Tools as they are installed. */
const stylesheet = (): string => readFileSync(fileURLToPath(import.meta.resolve("@compmd/devtools/document.css")), "utf8");

/** `document.css` beside the page, built and served. */
export function documentCss(): Plugin {
  return {
    name: "compmd-preview:document-css",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url !== `/${FILE}`) {
          next();
          return;
        }
        response.setHeader("Content-Type", "text/css");
        response.end(stylesheet());
      });
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: FILE, source: stylesheet() });
    },
  };
}
