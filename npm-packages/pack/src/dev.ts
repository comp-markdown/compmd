// `compmd-pack dev` (docs/writing-a-pack.md, decision 3): the test page, served from memory, never written into the
// pack. It is the Developer Tools' preview (`@compmd/devtools`), as the editors' language server serves it: the pack's
// `demo.comp.md` rendered with the pack as a folder pack, in the strict sandbox, in host mode (each use in a strict
// frame of its own, which takes the height of what it draws), with the CompMD Inspector behind a tab. Saving the demo
// sends its text, saving a data file opens it again, and saving a source builds its module again.

import { existsSync } from "node:fs";
import { glob, readFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { basename, join, matchesGlob, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { hostStyles } from "@compmd/devtools/vite";
import { compmd, serialized } from "@compmd/vite";
import { build, createServer, type InlineConfig, type Plugin, type ViteDevServer } from "vite";
import { buildModules, moduleConfig } from "./build.ts";
import { messageOf } from "./message-of.ts";
import { readWrap } from "./wrap/config.ts";
import type { Pack } from "./pack.ts";

/** The document the test page renders, in the pack's folder, unless `servePack` is given another. */
export const DEMO = "demo.comp.md";

const PAGE = "/@compmd-pack/page.ts";
/** The page's HTML, as a build starts from it: a file the pack never has, which the test page's plugin gives. */
export const PAGE_HTML = "index.html";
const RESOLVED_PAGE = "\0compmd-pack-page";
/** The preview's routes: the demo's changes, the files it reads, and the host styles the page's look is chosen from. */
const EVENTS = "/@compmd-pack/events";
const FILES = "/@compmd-pack/files.json";
const HOST_STYLES = "/@compmd-pack/host-styles/";
/** Where the test page keeps the state files its uses saved, by their destination: `savedFiles` reads it. */
export const SAVED_FILES = "compmdPackSavedFiles";

/** The files a document reads (spec §8.6): its data and the documents it imports. */
export const READ = "**/*.{comp.md,md,yaml,yml,json,toml,csv,tsv,txt}";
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
    <link rel="icon" href="data:," />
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
 * The test page's script: the preview, on the routes beside it, with the request a host gives `document`, a path in
 * the pack's folder. The pack's folder is the document's root folder: its data files and the documents it imports are
 * there, as a host's are (spec §8.6). The preview is in an element of its own, not the body, where the sandbox puts its
 * dialog asking about an origin. The uses' state files (docs/component-state.md) are saved in the page's memory, never
 * in the pack's folder, so a component that saves is in `edit` and its files stay as written; `savedFiles` reads them.
 */
export const pageScript = (document: string): string => `import { mountPreview } from "@compmd/devtools";
import { request, sandbox } from "virtual:compmd";

const saved = new Map();
globalThis.${SAVED_FILES} = saved;

mountPreview(document.getElementById("preview"), {
  sandbox: { ...sandbox, page: "host" },
  stateFiles: { write: async (param, contents) => { saved.set(param.url, await contents.text()); } },
  // The page's look, chosen from the host styles, as in the editors' preview: the page and each use's frame link it.
  hostStyles: new URL("${HOST_STYLES}", location.href).href,
  events: "${EVENTS}",
  request: async () => {
    const response = await fetch("${FILES}");
    if (!response.ok) throw new Error(\`${FILES}: \${String(response.status)} \${response.statusText}\`);
    return { ...request, path: ${JSON.stringify(document)}, files: await response.json(), now: new Date().toISOString() };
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
function sendServerEvent(listening: Set<ServerResponse>, type: string, data: unknown): void {
  for (const response of listening) response.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
}

/** A Connect middleware, as both of Vite's servers take one. */
type Middleware = (request: IncomingMessage, response: ServerResponse, next: (error?: unknown) => void) => void;

/**
 * The preview's routes, the same in `dev`'s server and a built page's: the events, a `change` with `text()`, the
 * document's text, when a page opens (`listening` then holds the page, for the changes `dev` sends it later), and the
 * files the document reads. Anything else goes to `next`.
 */
function pageRoutes(dir: string, text: () => string, listening: Set<ServerResponse>): Middleware {
  return (request, response, next) => {
    const path = new URL(request.url ?? "/", "http://localhost").pathname;
    if (path === EVENTS) {
      response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
      listening.add(response);
      request.on("close", () => listening.delete(response));
      sendServerEvent(new Set([response]), "change", { text: text(), line: 1 });
      return;
    }
    if (path === FILES) {
      void demoFiles(dir).then((files) => {
        response.setHeader("Content-Type", "application/json");
        response.end(JSON.stringify(files));
      }, next);
      return;
    }
    next();
  };
}

/**
 * The test page of `document`, a path in the pack's folder: its HTML (at `/` in `dev`, and as the `index.html` a build
 * starts from, never written: `PAGE_HTML`), its script, whose imports of `@compmd/devtools` resolve from this package,
 * which depends on it, rather than from the pack, which doesn't; and the preview's routes (`pageRoutes`), in `dev`'s
 * server with a `change` each time the document is saved and a `reload` when a file it reads is saved.
 */
export function testPage(pack: Pack, document: string): Plugin {
  const here = fileURLToPath(import.meta.url);
  const demo = join(pack.dir, document);
  const html = join(pack.dir, PAGE_HTML);
  const listening = new Set<ServerResponse>();
  let text = "";
  return {
    name: "compmd-pack:page",
    resolveId(id, importer) {
      if (id === PAGE) return RESOLVED_PAGE;
      if (id === html) return html;
      if (importer === RESOLVED_PAGE && id.startsWith("@compmd/")) return this.resolve(id, here, { skipSelf: true });
      return undefined;
    },
    load(id) {
      if (id === RESOLVED_PAGE) return pageScript(document);
      return id === html ? pageHtml(pack.manifest.name) : undefined;
    },
    async configureServer(server) {
      text = await readFile(demo, "utf8");
      server.watcher.on("change", (file) => {
        const path = pathIn(pack.dir, file);
        if (path === document) {
          void readFile(demo, "utf8").then((saved) => {
            const line = changedLine(text, saved);
            text = saved;
            sendServerEvent(listening, "change", { text, line });
          });
        } else if (isRead(path)) {
          sendServerEvent(listening, "reload", {});
        }
      });
      server.middlewares.use(pageRoutes(pack.dir, () => text, listening));
      server.middlewares.use((request, response, next) => {
        const path = new URL(request.url ?? "/", "http://localhost").pathname;
        if (path !== "/" && path !== "/index.html") {
          next();
          return;
        }
        void server.transformIndexHtml(path, pageHtml(pack.manifest.name)).then((built) => {
          response.setHeader("Content-Type", "text/html");
          response.end(built);
        }, next);
      });
    },
    async configurePreviewServer(server) {
      text = await readFile(demo, "utf8");
      server.middlewares.use(pageRoutes(pack.dir, () => text, listening));
    },
  };
}

/**
 * The Vite configuration both servers share: the pack's folder as the root, the CompMD plugin with the pack as a folder
 * pack, the test page and the host styles.
 */
export async function pageViteConfig(pack: Pack, document: string): Promise<InlineConfig> {
  return {
    configFile: false,
    root: pack.dir,
    logLevel: "info",
    // The tools' workers are files beside their code, which Vite builds only from the package as it is.
    optimizeDeps: { exclude: ["@compmd/devtools"] },
    worker: { format: "es" },
    plugins: [compmd({ config: await pageConfig(pack) }), testPage(pack, document), hostStyles(HOST_STYLES)],
  };
}

/** `document`, checked to be in the pack's folder: the page renders it. */
export function demoIn(pack: Pack, document = DEMO): string {
  if (!existsSync(join(pack.dir, document))) throw new Error(`${document} isn't in ${pack.dir}: the test page renders it, a document that imports the pack and uses it`);
  return document;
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
 * Builds `pack`'s modules, then serves its test page on `port` (Vite's default without one), rendering `document`, a
 * `/`-separated path in the pack's folder: `demo.comp.md` without one, or another page a test renders, such as one
 * that times how fast a few uses settle. It listens on `localhost` only, unless `host` says every address (`true`),
 * for a phone or another computer on the network, or names one, as Vite's `server.host` does.
 *
 * @throws when `document` isn't in the pack's folder.
 * @example
 * const server = await servePack(await readPack("."), { port: 4200 });
 * server.printUrls();
 * const timed = await servePack(await readPack("."), { port: 4201, document: "test/two-diagrams.comp.md" });
 * const shared = await servePack(await readPack("."), { host: true }); // its network addresses in printUrls()
 */
export async function servePack(pack: Pack, options: { port?: number; host?: true | string; document?: string } = {}): Promise<ViteDevServer> {
  const document = demoIn(pack, options.document);
  for (const note of await buildModules(pack)) console.log(note);
  const shared = await pageViteConfig(pack, document);
  const server = await createServer({
    ...shared,
    appType: "custom",
    server: { ...(options.port === undefined ? {} : { port: options.port, strictPort: true }), ...(options.host === undefined ? {} : { host: options.host }) },
    plugins: [...(shared.plugins ?? []), rebuild(pack)],
  });
  await server.listen();
  return server;
}
