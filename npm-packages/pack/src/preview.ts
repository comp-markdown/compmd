// `compmd-pack preview` and the pack's browser tests (docs/writing-a-pack.md, decision 3): the test page built with
// `vite build` into a temporary folder outside the pack, and served from there by Vite's preview server. A built page
// has no dependency optimizer, which on `dev`'s server may reload every open page when it finds a dependency late.

import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { build, preview, type PreviewServer } from "vite";
import { buildModules } from "./build.ts";
import { demoIn, PAGE_HTML, pageViteConfig } from "./dev.ts";
import type { Pack } from "./pack.ts";

/**
 * Builds `pack`'s modules and its test page, rendering `document` (`demo.comp.md` without one, or another page a test
 * renders), then serves the built page on `port` (Vite's preview default without one), on `localhost` only unless
 * `host` says every address (`true`) or names one. The build is in a temporary folder outside the pack, with a copy of
 * the pack's folder without its `node_modules` (the document's root folder, at the same paths as `dev` serves it), and
 * deleted when the server closes. A file that isn't there is a 404, as in `dev`, not the page's HTML.
 *
 * @throws when `document` isn't in the pack's folder, or the page doesn't build.
 * @example
 * const server = await previewPack(await readPack("."), { port: 4200 });
 * await page.goto("http://localhost:4200/");
 * await server.close(); // and the build is gone
 */
export async function previewPack(pack: Pack, options: { port?: number; host?: true | string; document?: string } = {}): Promise<PreviewServer> {
  const document = demoIn(pack, options.document);
  for (const note of await buildModules(pack)) console.log(note);
  const outDir = await mkdtemp(join(tmpdir(), "compmd-pack-preview-"));
  try {
    const shared = await pageViteConfig(pack, document);
    await build({ ...shared, logLevel: "warn", build: { outDir, emptyOutDir: true, rolldownOptions: { input: join(pack.dir, PAGE_HTML) } } });
    // The pack's folder is the document's root folder, its images and data at their paths, as `dev` serves them: the
    // build's own files win.
    await cp(pack.dir, outDir, { recursive: true, force: false, filter: (path) => !relative(pack.dir, path).split(sep).includes("node_modules") });
    const server = await preview({
      ...shared,
      // A page application's fallback would answer a file that isn't there with the page's HTML.
      appType: "mpa",
      build: { outDir },
      preview: { ...(options.port === undefined ? {} : { port: options.port, strictPort: true }), ...(options.host === undefined ? {} : { host: options.host }) },
    });
    const close = server.close.bind(server);
    server.close = async () => {
      await close();
      await rm(outDir, { recursive: true, force: true });
    };
    return server;
  } catch (error) {
    await rm(outDir, { recursive: true, force: true });
    throw error;
  }
}
