// A listed pack's demo, as `?pack=` opens it: read from a pack index served by the test, never the live one.
import { describe, expect, it } from "vitest";
import { addressOf, listedDemo, listedPackOf, unopenedDemo, type FetchText } from "./listed-pack.ts";

const INDEX = "https://index.example/v1/";

/** An index of one pack, `@kit/charts`, two versions, the newest with a demo that reads a CSV file. */
const FILES: Record<string, string> = {
  "packs.json": JSON.stringify({ format: 1, packs: [{ name: "@kit/charts", versions: ["0.2.0", "0.1.0"] }] }),
  "packs/@kit/charts/0.2.0.json": JSON.stringify({ format: 1, name: "@kit/charts", version: "0.2.0", demo: { path: "demo.comp.md", files: ["demo.comp.md", "data/sales.csv"] } }),
  "packs/@kit/charts/0.2.0/demo.comp.md": "---\nmd:\n  import:\n    - from: \"@kit/charts@0\"\n      names: [chart]\n---\n\n:: chart\n",
  "packs/@kit/charts/0.2.0/data/sales.csv": "month,amount\nJan,3\n",
  "packs/@kit/charts/0.1.0.json": JSON.stringify({ format: 1, name: "@kit/charts", version: "0.1.0" }),
};

/** The index's files, and the addresses asked, in order. */
function served(files: Record<string, string> = FILES): { fetchText: FetchText; asked: string[] } {
  const asked: string[] = [];
  const fetchText: FetchText = (url) => {
    asked.push(url);
    const text = url.startsWith(INDEX) ? files[url.slice(INDEX.length)] : undefined;
    return Promise.resolve(text === undefined ? new Response("", { status: 404, statusText: "Not Found" }) : new Response(text));
  };
  return { fetchText, asked };
}

describe("a playground address naming a listed pack", () => {
  it("names the pack, and a version or none", () => {
    expect(listedPackOf("?pack=@kit/charts")).toEqual({ name: "@kit/charts" });
    expect(listedPackOf("?pack=@kit/charts&version=0.1.0")).toEqual({ name: "@kit/charts", version: "0.1.0" });
    expect(addressOf({ name: "@kit/charts", version: "0.1.0" })).toBe("?pack=@kit/charts&version=0.1.0");
  });

  it("names nothing the index couldn't list: no pack, an unscoped name, a path, a version with a slash", () => {
    expect(listedPackOf("?doc=tour")).toBeUndefined();
    expect(listedPackOf("?pack=charts")).toBeUndefined();
    expect(listedPackOf("?pack=@kit/../../x")).toBeUndefined();
    expect(listedPackOf("?pack=@kit/charts&version=../0.1.0")).toBeUndefined();
  });
});

describe("a listed pack's demo", () => {
  it("is the newest version's, with the files it reads, as the document's own", async () => {
    const { fetchText, asked } = served();
    const demo = await listedDemo({ name: "@kit/charts" }, INDEX, fetchText);
    expect(demo.request.path).toBe("demo.comp.md");
    expect(demo.request.files).toEqual({ "demo.comp.md": FILES["packs/@kit/charts/0.2.0/demo.comp.md"], "data/sales.csv": FILES["packs/@kit/charts/0.2.0/data/sales.csv"] });
    expect(demo.files.map(({ name }) => name)).toContain("data/sales.csv");
    expect(demo.name).toBe("@kit/charts 0.2.0: its demo");
    expect(demo.address).toBe("?pack=@kit/charts&version=0.2.0");
    expect(asked).toEqual([`${INDEX}packs.json`, `${INDEX}packs/@kit/charts/0.2.0.json`, `${INDEX}packs/@kit/charts/0.2.0/demo.comp.md`, `${INDEX}packs/@kit/charts/0.2.0/data/sales.csv`]);
    // Its page's host gives a use's file param the demo's own file, not one beside the playground.
    expect(await (await demo.hostFiles?.("./data/sales.csv", "file"))?.text()).toBe(FILES["packs/@kit/charts/0.2.0/data/sales.csv"]);
  });

  it("is the named version's, without reading the list", async () => {
    const { fetchText, asked } = served();
    await expect(listedDemo({ name: "@kit/charts", version: "0.1.0" }, INDEX, fetchText)).rejects.toThrow("@kit/charts 0.1.0 names no demo");
    expect(asked).toEqual([`${INDEX}packs/@kit/charts/0.1.0.json`]);
  });

  it("can't be had for a pack the index doesn't list, or a file it can't serve", async () => {
    await expect(listedDemo({ name: "@kit/maps" }, INDEX, served().fetchText)).rejects.toThrow("the pack index doesn't list @kit/maps");
    const missing = Object.fromEntries(Object.entries(FILES).filter(([path]) => !path.endsWith("sales.csv")));
    await expect(listedDemo({ name: "@kit/charts" }, INDEX, served(missing).fetchText)).rejects.toThrow(`${INDEX}packs/@kit/charts/0.2.0/data/sales.csv: 404 Not Found`);
  });

  it("reads no file an entry names outside the pack", async () => {
    const entry = JSON.stringify({ format: 1, name: "@kit/charts", version: "0.2.0", demo: { path: "demo.comp.md", files: ["demo.comp.md", "../../other/0.1.0.json"] } });
    const { fetchText, asked } = served({ ...FILES, "packs/@kit/charts/0.2.0.json": entry });
    await expect(listedDemo({ name: "@kit/charts" }, INDEX, fetchText)).rejects.toThrow("names ../../other/0.1.0.json, which isn't a path in the pack");
    expect(asked).toHaveLength(2);
  });

  it("that can't be opened is a document saying why, in its place", () => {
    const notice = unopenedDemo({ name: "@kit/maps" }, "the pack index doesn't list @kit/maps");
    expect(notice.request.files?.["demo.comp.md"]).toContain("````text\nthe pack index doesn't list @kit/maps\n````");
    expect(notice.address).toBe("?pack=@kit/maps");
  });
});
