// The publish check: each thing a host would refuse, or render wrong, in a pack about to be published.
import { rm, truncate } from "node:fs/promises";
import { join } from "node:path";
import { DEFAULT_MAX_PACK_SIZE } from "@compmd/registry";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { documentOf, folder, write } from "../test/folders.ts";
import { checkPack, packWarnings } from "./check.ts";
import { readPack } from "./pack.ts";

let dir: string;

/** A built pack of one component, as `compmd-pack build` leaves it. */
const PACK = {
  "package.json": { name: "@kit/charts", version: "0.1.0", compmd: "./index.comp.md", files: ["dist", "index.comp.md", "README.md"] },
  "index.comp.md": documentOf(["dist/line.js"]),
  "src/line.ts": "export default () => undefined;",
  "dist/line.js": "export default () => undefined;",
  "dist/LICENSES.md": "",
  "README.md": "# @kit/charts",
};

beforeEach(async () => {
  dir = await folder();
  await write(dir, PACK);
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const problems = async () => checkPack(await readPack(dir));

describe("checkPack", () => {
  it("finds nothing wrong with a pack as the build leaves it", async () => {
    expect(await problems()).toEqual([]);
  });

  it("finds a document whose version isn't package.json's", async () => {
    await write(dir, { "index.comp.md": documentOf(["dist/line.js"], "0.2.0") });
    expect(await problems()).toEqual(["index.comp.md's export.version is 0.2.0, package.json's version is 0.1.0: write the same in both (F022 otherwise)"]);
  });

  it("finds a category that isn't a label, which tools would list as other, and takes any label", async () => {
    await write(dir, { "package.json": { ...PACK["package.json"], compmd: { document: "./index.comp.md", category: "Charts & maps" } } });
    expect(await problems()).toEqual(['package.json\'s `compmd.category` is "Charts & maps", which tools list as other: give a short label of lowercase words joined by -, such as data or maps']);
    for (const category of ["data", "charts", "sheet-music"]) {
      await write(dir, { "package.json": { ...PACK["package.json"], compmd: { document: "./index.comp.md", category } } });
      expect(await problems()).toEqual([]);
    }
  });

  it("finds a module that isn't built, and one `files` doesn't publish", async () => {
    await rm(join(dir, "dist/line.js"));
    expect(await problems()).toEqual(["index.comp.md imports ./dist/line.js, which isn't there: run the build, or fix the import"]);
    await write(dir, { "dist/line.js": "", "package.json": { ...PACK["package.json"], files: ["index.comp.md"] } });
    expect(await problems()).toEqual(["index.comp.md imports ./dist/line.js, which package.json's `files` doesn't publish"]);
  });

  it("reads `files` as npm does: globs, and the whole folder without it", async () => {
    await write(dir, { "package.json": { ...PACK["package.json"], files: ["dist/*.js", "index.comp.md"] } });
    expect(await problems()).toEqual([]);
    await write(dir, { "package.json": { ...PACK["package.json"], files: undefined } });
    expect(await problems()).toEqual([]);
  });

  it("finds a data file, an image or a path outside the pack that a document names", async () => {
    const definition = "```compmd component=star\n---\n![](./star.svg) [Up](../../x.md)\n```\n";
    await write(dir, { "index.comp.md": `${documentOf(["dist/line.js"]).replace(/---\n$/, "")}  data:\n    - from: ./rows.csv\n      as: rows\n---\n\n${definition}` });
    expect(await problems()).toEqual([
      "index.comp.md reads ./rows.csv, which isn't there: add it, or fix the path",
      "index.comp.md links to ./star.svg, which isn't there: add it, or fix the path",
      "index.comp.md names ../../x.md, which leaves the pack or isn't a path in it",
    ]);
  });

  it("finds a chunk beside the modules, which a host couldn't load", async () => {
    await write(dir, { "dist/chunk-a1.js": "" });
    expect(await problems()).toEqual(["dist/ has dist/chunk-a1.js beside the pack's modules: a built module is one file (W121 otherwise); remove what an old build left"]);
  });

  it("finds a pack larger than a host takes by default", async () => {
    await write(dir, { "dist/big.wasm": "" });
    await truncate(join(dir, "dist/big.wasm"), DEFAULT_MAX_PACK_SIZE + 1);
    expect(await problems()).toEqual([`the pack is about 10.0 MB unpacked, more than the 10 MB a host takes by default`]);
  });

  it("takes a library pack at its own version, and finds one that isn't built", async () => {
    await write(dir, {
      "package.json": { name: "@kit/three", version: "1.0.0", compmd: { library: "dist/index.js" }, files: ["dist"] },
      "src/index.ts": 'export * from "three";',
      "node_modules/three/package.json": { name: "three", version: "0.180.0" },
    });
    await rm(join(dir, "dist/line.js"));
    expect(await problems()).toEqual(["dist/index.js is missing: run the build"]);
  });

  it("finds a library pack whose library isn't installed", async () => {
    await write(dir, {
      "package.json": { name: "@kit/three", version: "1.0.0", compmd: { library: "dist/index.js" }, files: ["dist"] },
      "src/index.ts": 'export * from "three";',
      "dist/index.js": "export {};",
    });
    await rm(join(dir, "dist/line.js"));
    expect(await problems()).toEqual(["three isn't installed: npm install"]);
  });
});

describe("a pack's fonts", () => {
  /** The pack's document with a font of two files, `fonts/serif.woff2` and `fonts/serif-bold.woff2`. */
  const withFont = () => `${documentOf(["dist/line.js"]).replace(/---\n$/, "")}  fonts:\n    serif:\n      files:\n        - { from: ./fonts/serif.woff2 }\n        - { from: ./fonts/serif-bold.woff2, weight: bold }\n---\n`;

  it("finds a font file that isn't there, and one `files` doesn't publish", async () => {
    await write(dir, { "index.comp.md": withFont(), "fonts/serif.woff2": "wOF2" });
    expect(await problems()).toEqual([
      "index.comp.md declares a font file ./fonts/serif.woff2, which package.json's `files` doesn't publish",
      "index.comp.md declares a font file ./fonts/serif-bold.woff2, which isn't there: add it, or fix the path",
    ]);
  });

  it("warns of a font file with no licence beside it, once for its folder's files", async () => {
    await write(dir, { "index.comp.md": withFont(), "fonts/serif.woff2": "wOF2", "fonts/serif-bold.woff2": "wOF2", "package.json": { ...PACK["package.json"], files: [...PACK["package.json"].files, "fonts"] } });
    expect(await problems()).toEqual([]);
    // The pack names no picture, and its component has no signature fence: those warnings come first.
    const unchecked = ["package.json's `compmd` names no `preview`: the pack index lists no pack without a picture of it (a PNG, WebP or JPEG of its components, drawn)", "index.comp.md:5:14: W105 `line` has no signature fence, so its params go through unchecked"];
    expect(await packWarnings(await readPack(dir))).toEqual([
      ...unchecked,
      "fonts/serif.woff2 has no licence beside it: put the font's licence (OFL.txt, say) in fonts/",
      "fonts/serif-bold.woff2 has no licence beside it: put the font's licence (OFL.txt, say) in fonts/",
    ]);
    await write(dir, { "fonts/OFL.txt": "SIL Open Font License" });
    expect(await packWarnings(await readPack(dir))).toEqual(unchecked);
  });
});

describe("a pack's examples", () => {
  /** The pack's document with a `note` whose signature has `examples`. */
  const withExamples = (examples: string) => `${documentOf(["dist/line.js"])}\n\`\`\`compmd component=note\nexamples:\n${examples}---\nN.\n\`\`\`\n`;

  it("runs each example, an error in one failing the check at its place", async () => {
    await write(dir, { "index.comp.md": withExamples("  - |\n    :: note[A note]\n") });
    expect(await problems()).toEqual([]);
    await write(dir, { "index.comp.md": withExamples("  - |\n    :: note[A note] {size=2}\n") });
    expect(await problems()).toEqual(["index.comp.md:15:22: F008 `note` has no param `size`, so it is ignored"]);
  });

  it("gives an example's warnings as the pack's", async () => {
    await write(dir, { "index.comp.md": withExamples("  - |\n    :: note\n") });
    const warnings = await packWarnings(await readPack(dir));
    expect(warnings.some((warning) => /^index\.comp\.md:\d+:5: W101 /.test(warning)), warnings.join("\n")).toBe(true);
  });

  it("processes the demo the pack names, with the pack, an error in it failing the check at its place", async () => {
    const demo = (use: string) => `---\nmd:\n  import:\n    - from: "@kit/charts@0"\n      names: [note]\n---\n\n${use}\n`;
    await write(dir, {
      "package.json": { ...PACK["package.json"], compmd: { document: "./index.comp.md", demo: "demo.comp.md" }, files: [...PACK["package.json"].files, "demo.comp.md"] },
      "index.comp.md": withExamples("  - |\n    :: note[A note]\n"),
      "demo.comp.md": demo(":: note[A note]"),
    });
    expect(await problems()).toEqual([]);
    await write(dir, { "demo.comp.md": demo(":: note[A note] {size=2}") });
    expect(await problems()).toEqual(["demo.comp.md:8:18: F008 `note` has no param `size`, so it is ignored"]);
  });

  it("processes the demo with the files the pack publishes, which its examples, documents of their own, read", async () => {
    const example = "````compmd {render=both}\n---\nmd:\n  data:\n    - from: ./rows.csv\n      as: rows\n---\n\nSome rows.\n````\n";
    const files = [...PACK["package.json"].files, "demo.comp.md"];
    await write(dir, {
      "package.json": { ...PACK["package.json"], compmd: { document: "./index.comp.md", demo: "demo.comp.md" }, files },
      "demo.comp.md": `# Rows\n\n${example}`,
      "rows.csv": "n\n1\n",
    });
    expect(await problems()).toEqual(["demo.comp.md:7:13: F026 `rows.csv` doesn't exist; `md.data.rows` is null"]);
    await write(dir, { "package.json": { ...PACK["package.json"], compmd: { document: "./index.comp.md", demo: "demo.comp.md" }, files: [...files, "rows.csv"] } });
    expect(await problems()).toEqual([]);
  });

  it("leaves to the reader data from another site, which nobody is asked to allow here (F028)", async () => {
    await write(dir, {
      "package.json": { ...PACK["package.json"], compmd: { document: "./index.comp.md", demo: "demo.comp.md" }, files: [...PACK["package.json"].files, "demo.comp.md"] },
      "demo.comp.md": "---\nmd:\n  data:\n    - from: https://api.example.com/rows.json\n      as: rows\n---\n\nSome rows.\n",
    });
    expect(await problems()).toEqual([]);
  });

  it("finds a pack the host can't load as one problem", async () => {
    await write(dir, { "index.comp.md": documentOf(["dist/line.js"]).replace("@kit/charts", "@kit/other") });
    const found = await problems();
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("F022");
  });
});
