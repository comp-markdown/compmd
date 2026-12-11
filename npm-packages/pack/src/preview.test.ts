// The test page built and previewed: its routes, its HTML, and its build gone when the server closes. The page itself
// is tested in Chrome and WebKit in each of CompMD's own packs, which load it this way.
import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import type { PreviewServer } from "vite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { documentOf, folder, write } from "../test/folders.ts";
import { readPack } from "./pack.ts";
import { previewPack } from "./preview.ts";

let dir: string;

beforeEach(async () => {
  dir = await folder();
  await write(dir, { "package.json": { name: "@kit/charts", version: "0.1.0", compmd: "./index.comp.md" }, "index.comp.md": documentOf([]) });
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

/** Where `server` listens, at the address it bound: `localhost` is IPv4 on one machine and IPv6 on another. */
function serverUrl(server: PreviewServer): string {
  const bound = server.httpServer.address();
  if (typeof bound !== "object" || bound === null) throw new Error("the preview server isn't listening");
  return `http://${bound.family === "IPv6" ? `[${bound.address}]` : bound.address}:${String(bound.port)}/`;
}

describe("previewPack", () => {
  it("serves the page built: its HTML, the demo's text as the first change, and its files", async () => {
    await write(dir, { "demo.comp.md": "# Demo\n", "walks.yaml": "[]\n" });
    const server = await previewPack(await readPack(dir), { port: 4198 });
    const at = serverUrl(server);
    try {
      const html = await (await fetch(at)).text();
      expect(html).toContain('<div id="preview"></div>');
      // Built: the script is a file of the build, not the module `dev` transforms on request.
      expect(html).not.toContain("/@compmd-pack/page.ts");
      const events = await fetch(new URL("@compmd-pack/events", at));
      const reader = events.body?.getReader();
      expect(new TextDecoder().decode((await reader?.read())?.value)).toBe(`event: change\ndata: ${JSON.stringify({ text: "# Demo\n", line: 1 })}\n\n`);
      await reader?.cancel();
      const files = (await (await fetch(new URL("@compmd-pack/files.json", at))).json()) as Record<string, string>;
      expect(files["walks.yaml"]).toBe("[]\n");
    } finally {
      await server.close();
    }
    expect(existsSync(server.config.build.outDir)).toBe(false);
    expect(existsSync(`${dir}/index.html`)).toBe(false);
  });

  it("serves the pack's folder at its paths, as `dev` does, without its packages, and a file that isn't there as a 404", async () => {
    await write(dir, { "demo.comp.md": "# Demo\n", "images/wall.svg": "<svg/>", "node_modules/x/index.js": "export {};\n" });
    const server = await previewPack(await readPack(dir), { port: 4200 });
    const at = serverUrl(server);
    try {
      const image = await fetch(new URL("images/wall.svg", at));
      expect(image.headers.get("content-type")).toContain("image/svg+xml");
      expect(await image.text()).toBe("<svg/>");
      expect(existsSync(join(server.config.build.outDir, "node_modules"))).toBe(false);
      expect((await fetch(new URL("images/none.svg", at))).status).toBe(404);
    } finally {
      await server.close();
    }
  });

  it("renders another document when given one, and refuses one that isn't in the pack's folder", async () => {
    await write(dir, { "demo.comp.md": "# Demo\n", "test/two.comp.md": "# Two\n" });
    const server = await previewPack(await readPack(dir), { port: 4199, document: "test/two.comp.md" });
    try {
      const events = await fetch(new URL("@compmd-pack/events", serverUrl(server)));
      const reader = events.body?.getReader();
      expect(new TextDecoder().decode((await reader?.read())?.value)).toContain(JSON.stringify({ text: "# Two\n", line: 1 }));
      await reader?.cancel();
    } finally {
      await server.close();
    }
    await expect(previewPack(await readPack(dir), { document: "test/none.comp.md" })).rejects.toThrow("test/none.comp.md isn't in");
  });
});
