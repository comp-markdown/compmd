// The test page's parts that aren't the browser's: its configuration, its HTML, the files the demo reads and the
// preview's routes. The page itself is tested where `@compmd/create-pack` writes packs and opens them, in Chrome and
// WebKit, and in each of CompMD's own packs.
import { rm } from "node:fs/promises";
import type { ViteDevServer } from "vite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { documentOf, folder, write } from "../test/folders.ts";
import { changedLine, demoFiles, pageConfig, pageHtml, pageScript, SAVED_FILES, servePack } from "./dev.ts";
import { savedFiles } from "./test-page.ts";
import { readPack } from "./pack.ts";

let dir: string;

beforeEach(async () => {
  dir = await folder();
  await write(dir, { "package.json": { name: "@kit/charts", version: "0.1.0", compmd: "./index.comp.md" }, "index.comp.md": documentOf([]) });
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

/**
 * Where `server` listens on `port`, at the address it bound: `localhost` is IPv4 on one machine and IPv6 on another,
 * and `fetch` may resolve it to the other one.
 */
function serverUrl(server: ViteDevServer, port: number): string {
  const bound = server.httpServer?.address();
  const host = typeof bound === "object" && bound !== null ? (bound.family === "IPv6" ? `[${bound.address}]` : bound.address) : "localhost";
  return `http://${host}:${String(port)}/`;
}

describe("the test page", () => {
  it("has the pack as a folder pack, with what the pack's own configuration adds", async () => {
    expect(await pageConfig(await readPack(dir))).toEqual({ packs: { "./": {} } });
    await write(dir, { "compmd.config.json": { libraries: ["@kit/three"], packs: { "@kit/three": {} } } });
    expect(await pageConfig(await readPack(dir))).toEqual({ libraries: ["@kit/three"], packs: { "./": {}, "@kit/three": {} } });
  });

  it("gives the demo the pack's folder as its root folder: its data and documents, not its packages or its build", async () => {
    await write(dir, {
      "demo.comp.md": "# Demo\n",
      "walks.yaml": "- title: A walk\n",
      "notes/more.comp.md": "# More\n",
      "src/chart.ts": "export {};\n",
      "node_modules/x/README.md": "# Not the demo's\n",
      "dist/built.json": "{}",
    });
    expect(Object.keys(await demoFiles(dir)).sort()).toEqual(["demo.comp.md", "index.comp.md", "notes/more.comp.md", "package.json", "walks.yaml"]);
    expect((await demoFiles(dir))["walks.yaml"]).toBe("- title: A walk\n");
  });

  it("serves the preview: the demo's text as the first change, and its files", async () => {
    await write(dir, { "demo.comp.md": "# Demo\n", "walks.yaml": "[]\n" });
    const server = await servePack(await readPack(dir), { port: 4196 });
    const at = serverUrl(server, 4196);
    try {
      const events = await fetch(new URL("@compmd-pack/events", at));
      const reader = events.body?.getReader();
      const first = new TextDecoder().decode((await reader?.read())?.value);
      expect(first).toBe(`event: change\ndata: ${JSON.stringify({ text: "# Demo\n", line: 1 })}\n\n`);
      await reader?.cancel();
      const files = (await (await fetch(new URL("@compmd-pack/files.json", at))).json()) as Record<string, string>;
      expect(files["walks.yaml"]).toBe("[]\n");
      expect(await (await fetch(at)).text()).toContain('<div id="preview"></div>');
    } finally {
      await server.close();
    }
  });

  it("serves another document when given one, and refuses one that isn't in the pack's folder", async () => {
    await write(dir, { "demo.comp.md": "# Demo\n", "test/two.comp.md": "# Two\n" });
    const server = await servePack(await readPack(dir), { port: 4197, document: "test/two.comp.md" });
    try {
      const events = await fetch(new URL("@compmd-pack/events", serverUrl(server, 4197)));
      const reader = events.body?.getReader();
      expect(new TextDecoder().decode((await reader?.read())?.value)).toContain(JSON.stringify({ text: "# Two\n", line: 1 }));
      await reader?.cancel();
    } finally {
      await server.close();
    }
    await expect(servePack(await readPack(dir), { document: "test/none.comp.md" })).rejects.toThrow("test/none.comp.md isn't in");
  });

  it("listens on localhost only, unless told every address (--host)", async () => {
    await write(dir, { "demo.comp.md": "# Demo\n" });
    const bound = (server: ViteDevServer) => (server.httpServer?.address() as { address: string } | null)?.address;
    const local = await servePack(await readPack(dir), { port: 4186 });
    try {
      expect(["127.0.0.1", "::1"]).toContain(bound(local));
    } finally {
      await local.close();
    }
    const shared = await servePack(await readPack(dir), { port: 4187, host: true });
    try {
      expect(["0.0.0.0", "::"]).toContain(bound(shared));
    } finally {
      await shared.close();
    }
  });

  it("asks the host for the document it renders, by its path", () => {
    expect(pageScript("test/two.comp.md")).toContain('path: "test/two.comp.md"');
  });

  it("saves the uses' state files in the page's memory, where savedFiles reads them", () => {
    const script = pageScript("demo.comp.md");
    expect(script).toContain(`globalThis.${SAVED_FILES} = saved;`);
    expect(script).toContain("stateFiles: { write:");
    (globalThis as Record<string, unknown>)[SAVED_FILES] = new Map([["./plan.excalidraw", "{}"]]);
    try {
      expect(savedFiles()).toEqual({ "./plan.excalidraw": "{}" });
    } finally {
      // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
      delete (globalThis as Record<string, unknown>)[SAVED_FILES];
    }
    expect(savedFiles()).toEqual({});
  });

  it("is titled by the pack, escaped", () => {
    expect(pageHtml("<b>@kit/charts</b> & co")).toContain("<title>&lt;b>@kit/charts&lt;/b> &amp; co</title>");
  });

  it("says it has no icon, so a browser asks for none and logs no missing file", () => {
    expect(pageHtml("@kit/charts")).toContain('<link rel="icon" href="data:," />');
  });
});

describe("changedLine", () => {
  it("is the first line, from 1, that differs: the line being edited", () => {
    expect(changedLine("a\nb\nc\n", "a\nB\nc\n")).toBe(2);
    expect(changedLine("a\nb\n", "a\nb\nc\n")).toBe(3);
    expect(changedLine("", "# Title\n")).toBe(1);
    expect(changedLine("a\n", "a\n")).toBe(2);
  });
});
