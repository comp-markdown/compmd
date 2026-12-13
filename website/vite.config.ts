import { blogSources, changeOf, ClientCache, fileFor, isPagePath, sendBlogFile, SharedBuild } from "@compmd/blog";
import { hostStyles } from "@compmd/devtools/vite";
import { compmd } from "@compmd/vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { chromium, type Browser } from "playwright-core";
import { defineConfig, type Plugin } from "vite";
import { BLOG_FOLDER, blogLayout, BLOG_PATH, buildBlog, SHARED_FILES, SITE_FOLDER } from "./build/blog.ts";
import { BLOG_CHANGED } from "./src/blog-changed.ts";
import { bookPages, type BookPage, type BookProps } from "./build/book.ts";
import { snapshotsOf } from "./build/plugin.ts";
import { guidePages, type GuidePage } from "./build/guide-pages.ts";
import { PRINT, printJobs, printPdf } from "./build/print.ts";
import { specPages } from "./build/versions.ts";
import { prerendered, relocated, type RenderedPage } from "./build/prerender.ts";
import { sectionsOf, sitePages } from "./build/search.ts";
import { COMPANION, renderSpecPage, SPEC, SPEC_FOLDER } from "./build/companion.ts";
import { serveFolder } from "./build/static.ts";

const REPO = join(import.meta.dirname, "..");
const SPEC_FILES = [SPEC, COMPANION].map((file) => join(REPO, SPEC_FOLDER, file));

/**
 * In the dev server, what the spec's and the guides' pages link in their head: the stylesheets `src/spec.ts` imports,
 * which the build inlines, so a page paints styled before its script runs. The script removes them (`data-dev`).
 */
const devStylesheets = (rendered: RenderedPage): RenderedPage => ({
  ...rendered,
  head: `${rendered.head}${["/src/base.css", "/src/spec.css"].map((href) => `<link rel="stylesheet" href="${href}" data-dev>`).join("")}`,
});

/** In the dev server, what the build assembles into the site (`scripts/assemble.ts`): the logo. */
function assembled(): Plugin {
  return {
    name: "compmd-assembled",
    configureServer(server) {
      server.middlewares.use(serveFolder("/logo/", join(import.meta.dirname, "../branding")));
    },
  };
}

/**
 * The frames have an opaque origin, so what they load from the site, the playground's host styles among them, loads
 * cross-origin; `@compmd/vite` gives its own files, under `compmd/`, the same header.
 */
const cors = { origin: "*" };

/**
 * In the dev server, the spec page, with its companion, rendered from the working tree, again after either changes; the
 * build prerenders it.
 */
function specInDev(): Plugin {
  let rendered: ReturnType<typeof renderSpecPage> | undefined;
  return {
    name: "compmd-spec-dev",
    apply: "serve",
    configureServer(server) {
      server.watcher.add(SPEC_FILES);
      server.watcher.on("change", (file) => {
        if (!SPEC_FILES.includes(file)) return;
        rendered = undefined;
        server.ws.send({ type: "full-reload" });
      });
    },
    transformIndexHtml: {
      order: "pre",
      async handler(html, { filename, server }) {
        if (!server || !filename.endsWith(join("spec", "index.html"))) return html;
        const { renderSpecPage: renderPage } = (await server.ssrLoadModule("/src/server.ts")) as { renderSpecPage: (props: object) => RenderedPage };
        rendered ??= renderSpecPage((path) => readFileSync(join(REPO, path), "utf8"), "https://github.com/comp-markdown/compmd/blob/main/");
        const { html: text, toc, draft } = await rendered;
        return prerendered(html, devStylesheets(renderPage({ html: text, toc, root: "../", draft, versions: [] })), () => "");
      },
    },
  };
}

/** In the dev server, the search index (`build/search.ts`), made from the working tree each time it is asked for. */
function searchInDev(): Plugin {
  return {
    name: "compmd-search-dev",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (new URL(request.url ?? "/", "http://localhost").pathname !== "/search.json") {
          next();
          return;
        }
        const index = async () => {
          const { renderPage } = (await server.ssrLoadModule("/src/server.ts")) as { renderPage: () => RenderedPage };
          const read = (path: string) => readFileSync(join(REPO, path), "utf8");
          const { html } = await renderSpecPage(read, "https://github.com/comp-markdown/compmd/blob/main/");
          const guides = await guidePages((path) => read(join("guides", path)), "https://github.com/comp-markdown/compmd/blob/main/");
          response.setHeader("Content-Type", "application/json");
          response.end(JSON.stringify(sectionsOf(sitePages(renderPage().body, html, guides))));
        };
        index().catch(next);
      });
    },
  };
}

/** A book's or a chapter's address in the guides, with its folder there: `developers/`, `developers/quick-start/`. */
const BOOK = /^\/guides\/([a-z-]+\/(?:[a-z0-9-]+\/)?)$/;

/**
 * In the dev server, the guides' pages rendered from the working tree, all of them when it starts, and again at the
 * next request after a chapter or a contents changes: the shelf, `/guides/`, a book's `/guides/<book>/` and a chapter's `/guides/<book>/<slug>/`, which the build
 * prerenders. A book's and a chapter's addresses are served from the shelf's page.
 */
function guideInDev(): Plugin {
  const guide = join(import.meta.dirname, "../guides");
  const render = () => {
    const rendering = guidePages((path) => readFileSync(join(guide, path), "utf8"), "https://github.com/comp-markdown/compmd/blob/main/");
    // A guide that fails to render fails the page asked for, not the server, before any page is asked for.
    rendering.catch(() => undefined);
    return rendering;
  };
  let pages: Promise<GuidePage[]> | undefined;
  /** Each book's page to print, made only when one is asked for: the PDFs are. */
  let books: Promise<BookPage[]> | undefined;
  return {
    name: "compmd-guide-dev",
    apply: "serve",
    configureServer(server) {
      // Rendered ahead, so the first page asked for comes as fast as the others.
      pages = render();
      server.watcher.add(guide);
      server.watcher.on("change", (file) => {
        // A book's own files: the chapters and the contents, not what the guides' tests write into `test/.out/`.
        if (!/^(?:[^/\\]+[/\\])?[^/\\]+\.md$/.test(relative(guide, file))) return;
        // Rendered again when a page is next asked for, so a burst of changes renders once.
        pages = undefined;
        books = undefined;
        server.ws.send({ type: "full-reload" });
      });
      server.middlewares.use((request, _response, next) => {
        if (BOOK.test(request.url ?? "")) request.url = "/guides/index.html";
        next();
      });
    },
    transformIndexHtml: {
      order: "pre",
      async handler(html, { filename, server, originalUrl }) {
        if (!server || !filename.endsWith(join("guides", "index.html"))) return html;
        const folder = `guides/${BOOK.exec(originalUrl ?? "")?.[1] ?? ""}`;
        const { renderGuidePage, renderBookPage } = (await server.ssrLoadModule("/src/server.ts")) as {
          renderGuidePage: (props: GuidePage["props"]) => RenderedPage;
          renderBookPage: (props: BookProps) => RenderedPage;
        };
        pages ??= render();
        const page = (await pages).find((candidate) => candidate.folder === folder);
        if (page) return prerendered(relocated(html, page.root), devStylesheets(renderGuidePage(page.props)), () => "");
        if (!folder.endsWith(`/${PRINT}`)) return html;
        books ??= bookPages((path) => readFileSync(join(guide, path), "utf8"), "https://github.com/comp-markdown/compmd/blob/main/");
        const book = (await books).find((candidate) => candidate.folder === folder);
        return book ? prerendered(relocated(html, book.root), devStylesheets(renderBookPage(book.props)), () => "") : html;
      },
    },
  };
}

/**
 * In the dev server, the blog (`build/blog.ts`) from the working tree, drafts included, built again for each page asked
 * for, as `cblo dev` builds it, in the layout made from the site's header and footer as they are then. The files a page
 * asks for, its frames' among them, come from the same build (`SharedBuild`), which a change of any file the server
 * watches drops too. A save in the blog, or in a file the site shares with its posts, reloads the blog's open pages
 * (`src/blog-reload.ts`, on Vite's channel), and one its page's script is made from builds that again (docs/blog.md,
 * decision 2).
 */
function blogInDev(): Plugin {
  const base = `/${BLOG_PATH}`;
  const clients = new ClientCache();
  const shared = new Set(Object.values(SHARED_FILES).map((file) => join(SITE_FOLDER, file)));
  return {
    name: "compmd-blog-dev",
    apply: "serve",
    configureServer(server) {
      const sources = blogSources(BLOG_FOLDER);
      const built = new SharedBuild(async () => {
        const { renderBlogLayout } = (await server.ssrLoadModule("/src/server.ts")) as { renderBlogLayout: (props: { content: string }) => RenderedPage };
        const page = readFileSync(join(BLOG_FOLDER, "index.html"), "utf8").replace("</body>", `<script type="module" src="/src/blog-reload.ts"></script></body>`);
        const template = await server.transformIndexHtml(base, page);
        const layout = blogLayout(template, (props) => devStylesheets(renderBlogLayout(props)), () => "");
        return buildBlog({ layout, drafts: true, clients });
      });
      server.watcher.on("all", (_event, file) => {
        built.drop();
        void sources.then((blog) => {
          const change = changeOf(blog, file) ?? (shared.has(file) ? "page" : undefined);
          if (change === undefined) return;
          if (change === "client") clients.forget();
          server.ws.send(BLOG_CHANGED);
        });
      });
      server.middlewares.use((request, response, next) => {
        const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
        if (!pathname.startsWith(base)) {
          next();
          return;
        }
        const respond = async () => {
          if (isPagePath(pathname)) built.drop();
          const { site } = await built.get();
          const file = fileFor(site, base, pathname);
          if (file === undefined) {
            next();
            return;
          }
          sendBlogFile(response, site, file);
        };
        respond().catch(next);
      });
    },
  };
}

/**
 * In the dev server, a PDF asked for (the books' and the draft spec's), printed from the working tree's page when it is
 * asked for, as the build prints it (`build/print.ts`) but for the examples' pictures: a few seconds, in the installed
 * Chrome.
 */
function pdfInDev(): Plugin {
  let browser: Promise<Browser> | undefined;
  return {
    name: "compmd-pdf-dev",
    apply: "serve",
    configureServer(server) {
      const jobs = printJobs(specPages([]));
      server.middlewares.use((request, response, next) => {
        const job = jobs.find(({ pdf }) => new URL(request.url ?? "/", "http://localhost").pathname === `/${pdf}`);
        if (!job) {
          next();
          return;
        }
        const print = async () => {
          browser ??= chromium.launch({ channel: "chrome" });
          const page = await (await browser).newPage({ colorScheme: "light" });
          try {
            const origin = server.resolvedUrls?.local[0] ?? `http://localhost:${String(server.config.server.port)}/`;
            // Without the examples' pictures: the dev server's playground is another server's, which may not be running.
            const pdf = await printPdf(page, new URL(job.page, origin).href, { previews: false });
            response.setHeader("Content-Type", "application/pdf");
            response.end(pdf);
          } finally {
            await page.close();
          }
        };
        print().catch(next);
      });
      server.httpServer?.on("close", () => {
        void browser?.then((launched) => launched.close());
      });
    },
  };
}

export default defineConfig({
  base: "./",
  // `compmd()` gives the site its own pack (`app/`, trusted) and the sandbox's frames, under `compmd/`; the playground's
  // page gets its own configuration, `playground/compmd.config.json`, in which readers' documents trust nothing of the
  // site's (docs/vite-per-page-config.md). The Developer Tools' host styles beside the playground, which its menu and the
  // site's framed examples give the frames.
  plugins: [snapshotsOf(join(import.meta.dirname, "content"), import.meta.dirname), assembled(), specInDev(), guideInDev(), blogInDev(), searchInDev(), pdfInDev(), svelte(), compmd(), hostStyles("/playground/host-styles/")],
  build: {
    target: "es2024",
    rolldownOptions: { input: { index: "index.html", spec: "spec/index.html", guides: "guides/index.html", components: "components/index.html", conformance: "conformance/index.html", blog: "blog/index.html", playground: "playground/index.html" } },
  },
  // The Developer Tools' workers are files of their own, which Vite builds only in a package it doesn't pre-bundle.
  worker: { format: "es" },
  optimizeDeps: { exclude: ["@compmd/devtools"] },
  preview: { cors },
  server: {
    cors,
    fs: { allow: [".."] },
    // `guideInDev` watches `guides/` for the books' Markdown. Not what the guides' tests write as they run, nor their
    // examples: a page or a `tsconfig.json` written there would reload every page, and re-optimize the dependencies
    // while a page renders.
    watch: { ignored: ["**/guides/test/**", "**/guides/*/examples/**", "**/guides/node_modules/**"] },
  },
});
