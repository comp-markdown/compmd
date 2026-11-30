// `compmd-pack dev` (docs/writing-a-pack.md, decision 3): the test page, served from memory, never written into the
// pack. It is the Developer Tools' preview (`@compmd/devtools`), as the editors' language server serves it: the pack's
// `demo.comp.md` rendered with the pack as a folder pack, in the strict sandbox, in host mode (each use in a strict
// frame of its own, which takes the height of what it draws), with the CompMD Inspector behind a tab. Saving the demo
// sends its text, saving a data file opens it again, and saving a source builds its module again.

import { existsSync } from "node:fs";
import { glob, readFile } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import { basename, join, matchesGlob, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { compmd, serialized } from "@compmd/vite";
import { build, createServer, type Plugin, type ViteDevServer } from "vite";
import { buildModules, moduleConfig } from "./build.ts";
import { messageOf } from "./message-of.ts";
import { readWrap } from "./wrap/config.ts";
import type { Pack } from "./pack.ts";

/** The document the test page renders, in the pack's folder. */
export const DEMO = "demo.comp.md";

const PAGE = "/@compmd-pack/page.ts";
const RESOLVED_PAGE = "\0compmd-pack-page";
/** The preview's routes: the demo's changes, the files it reads, and the page's look. */
const EVENTS = "/@compmd-pack/events";
const FILES = "/@compmd-pack/files.json";
const LOOK = "/@compmd-pack/document.css";

/** The files a document reads (spec §8.6): its data and the documents it imports. */
const READ = "**/*.{comp.md,md,yaml,yml,json,toml,csv,tsv,txt}";
/** The pack's folders that aren't the demo's: its packages and its build. */
const NOT_READ = new Set(["node_modules", "dist"]);

/** The test page's HTML: the preview, full window. */
export function pageHtml(title: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title.replace(/[<&]/g, (c) => (c === "<" ? "&lt;" : "&amp;"))}</title>
    <style>
      html, body, #preview { height: 100%; margin: 0; }
    </style>
  </head>
  <body>
    <div id="preview"></div>
    <script type="module" src="${PAGE}"></script>
  </body>
</html>
`;
}

/**
 * The test page's script: the preview, on the routes beside it, with the request a host gives the demo. The pack's
 * folder is the demo's root folder: its data files and the documents it imports are there, as a host's are (spec §8.6).
 * The preview is in an element of its own, not the body, where the sandbox puts its dialog asking about an origin.
 */
export const PAGE_SCRIPT = `import { mountPreview } from "@compmd/devtools";
import { request, sandbox } from "virtual:compmd";

mountPreview(document.getElementById("preview"), {
  sandbox: { ...sandbox, page: "host" },
  // The page's look, the editors' preview's: the page and each use's frame link it.
  stylesheets: [new URL("${LOOK}", location.href).href],
  events: "${EVENTS}",
  request: async () => {
    const response = await fetch("${FILES}");
    if (!response.ok) throw new Error(\`${FILES}: \${String(response.status)} \${response.statusText}\`);
    return { ...request, path: "${DEMO}", files: await response.json(), now: new Date().toISOString() };
  },
});
`;

/** The configuration the test page's `compmd()` gets: the pack as a folder pack, and what the pack's own file adds. */
export async function pageConfig(pack: Pack): Promise<Record<string, unknown>> {
  const file = join(pack.dir, "compmd.config.json");
  const own = existsSync(file) ? (JSON.parse(await readFile(file, "utf8")) as { packs?: Record<string, unknown> }) : {};
  return { ...own, packs: { "./": {}, ...own.packs } };
}

/** A path in the pack's folder, `/`-separated, as a request names its files. */
const pathIn = (dir: string, file: string): string => relative(dir, file).split(sep).join("/");

/** Whether `path`, in the pack's folder, is a file the demo reads. */
const isRead = (path: string): boolean => matchesGlob(path, READ) && !NOT_READ.has(path.split("/")[0] ?? "");

/** The files the demo reads, by their path in the pack's folder: its data and documents, not its packages or build. */
export async function demoFiles(dir: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  for await (const path of glob(READ, { cwd: dir, exclude: (found) => NOT_READ.has(basename(found)) })) {
    const named = path.split(sep).join("/");
    files[named] = await readFile(join(dir, path), "utf8");
  }
  return files;
}

/** The first line, from 1, where `after` differs from `before`: the line being edited. */
export function changedLine(before: string, after: string): number {
  const lines = before.split("\n");
  const edited = after.split("\n").findIndex((line, i) => line !== lines[i]);
  return edited === -1 ? Math.max(1, after.split("\n").length) : edited + 1;
}

/** Writes the server event `type` with `data` to each page listening. */
function send(listening: Set<ServerResponse>, type: string, data: unknown): void {
  for (const response of listening) response.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
}

/**
 * The test page: its HTML at `/`, its script, whose imports of `@compmd/devtools` resolve from this package, which
 * depends on it, rather than from the pack, which doesn't; and the preview's routes: the events, a `change` with the
 * demo's text when a page opens and each time it is saved, a `reload` when a file it reads is saved; its files; and
 * the page's look, `@compmd/devtools`' `document.css`.
 */
function testPage(pack: Pack): Plugin {
  const here = fileURLToPath(import.meta.url);
  const demo = join(pack.dir, DEMO);
  const listening = new Set<ServerResponse>();
  let text = "";
  return {
    name: "compmd-pack:page",
    resolveId(id, importer) {
      if (id === PAGE) return RESOLVED_PAGE;
      if (importer === RESOLVED_PAGE && id.startsWith("@compmd/")) return this.resolve(id, here, { skipSelf: true });
      return undefined;
    },
    load(id) {
      return id === RESOLVED_PAGE ? PAGE_SCRIPT : undefined;
    },
    async configureServer(server) {
      text = await readFile(demo, "utf8");
      server.watcher.on("change", (file) => {
        const path = pathIn(pack.dir, file);
        if (path === DEMO) {
          void readFile(demo, "utf8").then((saved) => {
            const line = changedLine(text, saved);
            text = saved;
            send(listening, "change", { text, line });
          });
        } else if (isRead(path)) {
          send(listening, "reload", {});
        }
      });
      server.middlewares.use((request, response, next) => {
        const path = new URL(request.url ?? "/", "http://localhost").pathname;
        if (path === EVENTS) {
          response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
          listening.add(response);
          request.on("close", () => listening.delete(response));
          send(new Set([response]), "change", { text, line: 1 });
          return;
        }
        if (path === LOOK) {
          void readFile(fileURLToPath(import.meta.resolve("@compmd/devtools/document.css")), "utf8").then((css) => {
            response.setHeader("Content-Type", "text/css");
            // The frames have an opaque origin: the stylesheet is theirs to load from any.
            response.setHeader("Access-Control-Allow-Origin", "*");
            response.end(css);
          }, next);
          return;
        }
        if (path === FILES) {
          void demoFiles(pack.dir).then((files) => {
            response.setHeader("Content-Type", "application/json");
            response.end(JSON.stringify(files));
          }, next);
          return;
        }
        if (path !== "/" && path !== "/index.html") {
          next();
          return;
        }
        void server.transformIndexHtml(path, pageHtml(pack.manifest.name)).then((html) => {
          response.setHeader("Content-Type", "text/html");
          response.end(html);
        }, next);
      });
    },
  };
}

/**
 * Builds the modules again when a source is saved, added or removed, one build at a time and a burst of saves as one
 * (audit B14): a build that fails, as on a syntax error, is logged, and the next save builds again. The sandbox's
 * plugin then loads the page again.
 */
function rebuild(pack: Pack): Plugin {
  const sources = join(pack.dir, "src");
  return {
    name: "compmd-pack:rebuild",
    configureServer(server) {
      server.watcher.add(sources);
      const again = serialized(
        async () => {
          const svelte = readWrap(pack.dir)?.kind === "svelte";
          for (const module of pack.modules) await build(moduleConfig(pack, module, { svelte }));
        },
        {
          onError: (error) => {
            server.config.logger.error(`[compmd-pack] ${messageOf(error)}`);
          },
        },
      );
      const onSource = (file: string): void => {
        if (file.startsWith(sources + sep) && !/\.test\.[jt]sx?$/.test(file)) again();
      };
      for (const event of ["change", "add", "unlink"] as const) server.watcher.on(event, onSource);
    },
  };
}

/**
 * Builds `pack`'s modules, then serves its test page on `port` (Vite's default without one).
 *
 * @throws when `demo.comp.md` isn't in the pack's folder.
 * @example
 * const server = await servePack(await readPack("."), { port: 4200 });
 * server.printUrls();
 */
export async function servePack(pack: Pack, options: { port?: number } = {}): Promise<ViteDevServer> {
  if (!existsSync(join(pack.dir, DEMO))) throw new Error(`${DEMO} isn't in ${pack.dir}: the test page renders it, a document that imports the pack and uses it`);
  for (const note of await buildModules(pack)) console.log(note);
  const server = await createServer({
    configFile: false,
    root: pack.dir,
    logLevel: "info",
    appType: "custom",
    server: options.port === undefined ? {} : { port: options.port, strictPort: true },
    // The tools' workers are files beside their code, which Vite builds only from the package as it is.
    optimizeDeps: { exclude: ["@compmd/devtools"] },
    worker: { format: "es" },
    plugins: [compmd({ config: await pageConfig(pack) }), testPage(pack), rebuild(pack)],
  });
  await server.listen();
  return server;
}
