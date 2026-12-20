import { describe, expect, it } from "vitest";
import { demoFiles, fileUrl, groupListed, importOf, importYaml, inPack, isListedName, isListedVersion, listedCategory, newestVersion, readDemo, readEntry, readLists, type Entry, type FetchText, type ListedPack } from "./pack-index.ts";

const INDEX = "https://index.example/v1/";

/** An index served from `files`, by path under the root; any other path is a 404. */
const served =
  (files: Record<string, string>): FetchText =>
  (url) => {
    const text = files[url.slice(INDEX.length)];
    return Promise.resolve(text === undefined ? new Response("", { status: 404, statusText: "Not Found" }) : new Response(text));
  };

const chart: ListedPack = { name: "@acme/chart", category: "data", summary: "Charts from rows", components: ["chart", "legend"], versions: ["1.2.0", "1.1.0"] };
const tabs: ListedPack = { name: "@compmd/basics", builtIn: true, category: "layout", components: ["tabs", "tab"], versions: ["0.15.0"] };
const odd: ListedPack = { name: "@acme/odd", category: "maps", components: ["odd"], versions: ["0.3.1"] };

describe("a pack index", () => {
  it("lists its packs, and the newest version of one", async () => {
    const index = served({ "packs.json": JSON.stringify({ packs: [chart, tabs] }) });
    expect(await readLists(INDEX, index)).toEqual([chart, tabs]);
    expect(await newestVersion(INDEX, "@acme/chart", index)).toBe("1.2.0");
    await expect(newestVersion(INDEX, "@acme/maps", index)).rejects.toThrow("the pack index doesn't list @acme/maps");
    await expect(readLists(INDEX, served({}))).rejects.toThrow(`${INDEX}packs.json: 404 Not Found`);
  });

  it("gives a version's entry, and its demo's files, the demo first", async () => {
    const entry: Entry = { name: "@acme/chart", version: "1.2.0", components: [], demo: { path: "demo.comp.md", files: ["data/rows.csv", "demo.comp.md"] } };
    const index = served({
      "packs/@acme/chart/1.2.0.json": JSON.stringify(entry),
      "packs/@acme/chart/1.2.0/demo.comp.md": "# Charts",
      "packs/@acme/chart/1.2.0/data/rows.csv": "a\n1\n",
    });
    expect(await readEntry(INDEX, "@acme/chart", "1.2.0", index)).toEqual(entry);
    const demo = await readDemo(INDEX, entry, index);
    expect(demo).toEqual({ path: "demo.comp.md", files: { "demo.comp.md": "# Charts", "data/rows.csv": "a\n1\n" }, binary: {}, types: { "demo.comp.md": "text/plain", "data/rows.csv": "text/plain" } });
    expect(Object.keys(demo.files)[0]).toBe("demo.comp.md");
  });

  it("gives a demo's files that aren't text as bytes, and gives the host each, of its type, by the address its destination resolves to", async () => {
    const pdf = Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0xff, 0xfe]);
    const entry: Entry = { name: "@acme/pdf", version: "0.1.0", components: [], demo: { path: "docs/demo.comp.md", files: ["docs/files/minutes.pdf", "docs/files/plan.json"] } };
    const served: Record<string, [string | Uint8Array<ArrayBuffer>, string]> = {
      "docs/demo.comp.md": ["# Minutes", "text/markdown; charset=utf-8"],
      "docs/files/plan.json": ["{}", "application/json; charset=utf-8"],
      "docs/files/minutes.pdf": [pdf, "application/pdf"],
    };
    const index: FetchText = (url) => {
      const [body, type] = served[url.slice(`${INDEX}packs/@acme/pdf/0.1.0/`.length)] ?? [];
      return Promise.resolve(body === undefined ? new Response("", { status: 404 }) : new Response(body, { headers: { "content-type": type ?? "" } }));
    };
    const demo = await readDemo(INDEX, entry, index);
    expect(demo.files).toEqual({ "docs/demo.comp.md": "# Minutes", "docs/files/plan.json": "{}" });
    expect([...(demo.binary["docs/files/minutes.pdf"] ?? [])]).toEqual([...pdf]);
    expect(demo.types).toEqual({ "docs/demo.comp.md": "text/markdown", "docs/files/plan.json": "application/json", "docs/files/minutes.pdf": "application/pdf" });

    const files = demoFiles(demo);
    const given = await files("./files/minutes.pdf");
    expect(given?.type).toBe("application/pdf");
    expect([...new Uint8Array(await given!.arrayBuffer())]).toEqual([...pdf]);
    expect(await (await files("files/plan.json"))?.text()).toBe("{}");
    expect(await files("../docs/files/plan.json")).toBeDefined();
    expect(await files("./files/missing.pdf")).toBeUndefined();
    expect(await files("https://example.org/files/plan.json")).toBeUndefined();
  });

  it("refuses a demo whose document isn't text", async () => {
    const entry: Entry = { name: "@acme/odd", version: "1.0.0", components: [], demo: { path: "demo.comp.md", files: [] } };
    const index: FetchText = () => Promise.resolve(new Response(Uint8Array.from([0xff, 0xfe])));
    await expect(readDemo(INDEX, entry, index)).rejects.toThrow("@acme/odd 1.0.0's demo, demo.comp.md, isn't text");
  });

  it("refuses a demo it can't read from the pack", async () => {
    const entry: Entry = { name: "@acme/chart", version: "1.2.0", components: [] };
    await expect(readDemo(INDEX, entry, served({}))).rejects.toThrow("@acme/chart 1.2.0 names no demo");
    const outside = { ...entry, demo: { path: "demo.comp.md", files: ["../secret"] } };
    await expect(readDemo(INDEX, outside, served({}))).rejects.toThrow("names ../secret, which isn't a path in the pack");
  });

  it("checks names, versions and paths before putting them in a URL", () => {
    expect(isListedName("@acme/chart")).toBe(true);
    expect(isListedName("chart")).toBe(false);
    expect(isListedName("@acme/../x")).toBe(false);
    expect(isListedVersion("1.2.0-beta.1")).toBe(true);
    expect(isListedVersion("1.2.0/x")).toBe(false);
    for (const path of ["", "/etc", "a//b", "a/./b", "a/../b"]) expect(inPack(path), path).toBe(false);
    expect(inPack("data/rows.csv")).toBe(true);
    expect(fileUrl(INDEX, "@acme/chart", "1.2.0", "preview.png")).toBe(`${INDEX}packs/@acme/chart/1.2.0/preview.png`);
  });

  it("writes an import of the major version, or the minor one below 1.0.0", () => {
    expect(importOf("@acme/chart", "1.2.0")).toBe("@acme/chart@1");
    expect(importOf("@acme/odd", "0.3.1")).toBe("@acme/odd@0.3");
    expect(importYaml("@acme/chart", "1.2.0", ["chart", "legend"])).toBe('md:\n  import:\n    - from: "@acme/chart@1"\n      names: [chart, legend]');
    expect(importYaml("@acme/qr-code", "0.2.0", ["qr-wifi"], ["wifiEscape"])).toBe('md:\n  import:\n    - from: "@acme/qr-code@0.2"\n      names: [qr-wifi]\n      functions: [wifiEscape]');
    expect(importYaml("@acme/text", "1.0.0", [], ["slug"])).toBe('md:\n  import:\n    - from: "@acme/text@1"\n      functions: [slug]');
  });

  it("groups packs by category, the known ones first, then any other by name, then `other`, kept by every word of a filter", () => {
    const plain: ListedPack = { name: "@acme/plain", category: "Maps & places", components: ["plain"], versions: ["1.0.0"] };
    expect(listedCategory(odd)).toBe("maps");
    expect(listedCategory(plain)).toBe("other");
    expect(listedCategory({ name: "@acme/none", components: [], versions: ["1.0.0"] })).toBe("other");
    const all = [plain, odd, chart, tabs];
    expect(groupListed(all, "")).toEqual([
      { category: "layout", packs: [tabs] },
      { category: "data", packs: [chart] },
      { category: "maps", packs: [odd] },
      { category: "other", packs: [plain] },
    ]);
    expect(groupListed(all, " LEGEND  rows ")).toEqual([{ category: "data", packs: [chart] }]);
    expect(groupListed(all, "Maps")).toEqual([{ category: "maps", packs: [odd] }]);
    expect(groupListed(all, "nothing")).toEqual([]);
    const qr: ListedPack = { name: "@acme/qr-code", category: "text", components: [], functions: ["wifiEscape"], versions: ["0.1.0"] };
    expect(groupListed([chart, qr], "wifiescape")).toEqual([{ category: "text", packs: [qr] }]);
  });
});
