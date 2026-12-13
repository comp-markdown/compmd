// Pages whose configurations offer different libraries (docs/vite-per-page-config.md): each set of libraries has a
// frames' build of its own, and the bundle's manifest names them all (`frames`, `moreFrames`), so the dev server, and
// every host that serves the bundle with `respond`, serves each page's frames (docs/hosting.md, decision 8).
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { folderBundle, respond } from "@compmd/host/node";
import { createServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { compmd } from "../src/plugin.ts";

const ROOT = join(import.meta.dirname, ".out/frames-per-libraries");
const PORT = 4212;
// A server Node's `fetch` reaches listens on an address, not `localhost` (`example.test.ts`).
const HOST = "127.0.0.1";

/** An app whose root configuration offers no library, and whose `readers/` page offers one, installed beside it. */
const FILES: Record<string, string> = {
  "package.json": '{ "name": "frames-per-libraries", "private": true }',
  "compmd.config.json": "{}",
  "main.ts": 'export * from "virtual:compmd";\n',
  "readers/compmd.config.json": '{ "libraries": ["tiny-chart"] }',
  "readers/compmd.ts": 'export * from "virtual:compmd";\n',
  "node_modules/tiny-chart/package.json": '{ "name": "tiny-chart", "version": "1.0.0", "type": "module", "exports": "./index.js" }',
  "node_modules/tiny-chart/index.js": "export const tiny = 1;\n",
};

/** What a page's `virtual:compmd` says of its frames. */
type FramesExport = { sandbox: { frames: string } };

beforeAll(() => {
  rmSync(ROOT, { recursive: true, force: true });
  for (const [path, text] of Object.entries(FILES)) {
    mkdirSync(join(ROOT, path, ".."), { recursive: true });
    writeFileSync(join(ROOT, path), text);
  }
});

afterAll(() => {
  rmSync(ROOT, { recursive: true, force: true });
});

describe("pages whose configurations offer different libraries", () => {
  it("each get frames of their own, which the dev server serves", async () => {
    const dev = await createServer({ root: ROOT, configFile: false, logLevel: "silent", plugins: [compmd()], server: { host: HOST, port: PORT, strictPort: true } });
    try {
      const root = (await dev.ssrLoadModule("/main.ts")) as FramesExport;
      const readers = (await dev.ssrLoadModule("/readers/compmd.ts")) as FramesExport;
      expect(readers.sandbox.frames).not.toBe(root.sandbox.frames);
      await dev.listen();
      for (const frames of [root.sandbox.frames, readers.sandbox.frames]) {
        const response = await fetch(`http://${HOST}:${String(PORT)}/compmd/${frames}strict.html`);
        expect(response.status, frames).toBe(200);
      }
    } finally {
      await dev.close();
    }
  });

  it("are named in the bundle's manifest, so a host serving it with `out` serves each page's frames", async () => {
    const out = join(ROOT, "bundle");
    const dev = await createServer({ root: ROOT, configFile: false, logLevel: "silent", plugins: [compmd({ out })], server: { port: PORT + 1, strictPort: true } });
    try {
      const root = (await dev.ssrLoadModule("/main.ts")) as FramesExport;
      const readers = (await dev.ssrLoadModule("/readers/compmd.ts")) as FramesExport;
      const manifest = JSON.parse(readFileSync(join(out, "manifest.json"), "utf8")) as { frames: { hash: string }; moreFrames?: { hash: string }[] };
      expect(`frames/${manifest.frames.hash}/`).toBe(root.sandbox.frames);
      expect(manifest.moreFrames?.map(({ hash }) => `frames/${hash}/`)).toEqual([readers.sandbox.frames]);
      const bundle = await folderBundle(out);
      for (const frames of [root.sandbox.frames, readers.sandbox.frames]) {
        const response = await respond(new Request(`compmd://localhost/${frames}strict.html`), bundle);
        expect(response.status, frames).toBe(200);
      }
    } finally {
      await dev.close();
    }
  });
});
