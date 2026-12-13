import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { cp, mkdtemp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { compile, hashOf } from "@compmd/sandbox/build";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadApp } from "./app.ts";
import { buildBundle, MANIFEST, moreFramesOf, registriesOf, servedModules, type BuiltBundle } from "./bundle.ts";
import { headersFile } from "./headers.ts";

let root: string;
let out: string;
let built: BuiltBundle;

const LINE_MODULE = "export default function mount(target) { target.textContent = 'line'; }\n";
const BAR = "export default function Bar() { return <svg aria-label=\"bars\" />; }\n";
const DIAL = "<p>dial</p>\n<style>p { color: teal; }</style>\n";

/** `sha384-…` of `text`. */
const sha384 = (text: string): string => `sha384-${createHash("sha384").update(text).digest("base64")}`;

/** An app with a trusted folder pack, a strict pack with a built module, and a denied pack. */
const APP: Record<string, string | object> = {
  "package.json": { name: "app", dependencies: { "@acme/charts": "2.1.0", "@acme/old": "1.0.0" } },
  "compmd.config.json": {
    packs: { "./components": { trust: "trusted", ambient: true }, "@acme/charts": {} },
    deny: [{ pack: "@acme/old", reason: "it is old" }],
  },
  "components/package.json": { name: "@acme/app", version: "1.0.0" },
  "components/index.comp.md": "---\nmd:\n  import:\n    - from: ./gauge.js\n      names: [gauge]\n  export:\n    names: \"*\"\n---\n\n```compmd component=gauge signature\nparams:\n  value: number\n```\n",
  "components/gauge.js": "export default function mount() {}",
  "node_modules/@acme/charts/package.json": { name: "@acme/charts", version: "2.1.0" },
  "node_modules/@acme/charts/index.comp.md": [
    "---\nmd:\n  import:\n    - from: ./dist/line.js\n      names: [line]\n    - from: ./bar.jsx\n      names: [bar]\n    - from: ./dial.svelte\n      names: [dial]",
    "  export:\n    names: [line, bar, dial]\n---\n",
    ...["line", "bar", "dial"].map((name) => `\`\`\`compmd component=${name} signature\nparams:\n  rows: array\n\`\`\`\n`),
  ].join("\n"),
  "node_modules/@acme/charts/bar.jsx": BAR,
  "node_modules/@acme/charts/dial.svelte": DIAL,
  "node_modules/@acme/charts/dist/line.js": LINE_MODULE,
  "node_modules/@acme/charts/README.md": "Charts.",
  "node_modules/@acme/charts/node_modules/dep/index.js": "a dependency of its own",
  "node_modules/@acme/charts/.cache/x": "hidden",
  "node_modules/@acme/old/package.json": { name: "@acme/old", version: "1.0.0" },
  "node_modules/@acme/old/index.comp.md": "---\nmd:\n  export:\n    names: []\n---\n",
  "pnpm-lock.yaml": "lockfileVersion: '9.0'\npackages:\n  '@acme/charts@2.1.0':\n    resolution: {integrity: sha512-charts}\n",
  "out/keep.txt": "the host's own",
  "out/frames/0123456789abcdef/strict.html": "an earlier build",
};

/** Every file under `dir`, by `/`-separated path. */
async function filesUnder(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(dir.length + 1).split("\\").join("/"))
    .sort();
}

beforeAll(async () => {
  root = join(await mkdtemp(join(tmpdir(), "compmd-bundle-")), "app");
  for (const [path, content] of Object.entries(APP)) {
    const file = join(root, ...path.split("/"));
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, typeof content === "string" ? content : JSON.stringify(content));
  }
  out = join(root, "out");
  built = await buildBundle({ root, out, source: "compmd://localhost" });
});

afterAll(async () => {
  await rm(dirname(root), { recursive: true, force: true });
});

describe("moreFramesOf", () => {
  it("names each configuration's frames' build other than the root's, once, in order", () => {
    expect(moreFramesOf([{ hash: "a" }, { hash: "b" }, { hash: "a" }, { hash: "c" }, { hash: "b" }])).toEqual({ moreFrames: [{ hash: "b" }, { hash: "c" }] });
  });

  it("names none when every configuration has the root's, or there is only the root", () => {
    expect(moreFramesOf([{ hash: "a" }, { hash: "a" }])).toEqual({});
    expect(moreFramesOf([{ hash: "a" }])).toEqual({});
    expect(moreFramesOf([])).toEqual({});
  });
});

describe("buildBundle", () => {
  it("writes the frames under their hash, in place of an earlier build, and leaves the host's own files", async () => {
    const { hash } = built.manifest.frames;
    expect(await readdir(join(out, "frames"))).toEqual([hash]);
    expect(await hashOf(join(out, "frames", hash))).toBe(hash);
    expect(await readFile(join(out, "keep.txt"), "utf8")).toBe("the host's own");
    expect(existsSync(join(out, ".staging"))).toBe(false);
  });

  it("names the custom scheme's frames in their policies, and records it", async () => {
    expect(built.manifest.source).toBe("compmd://localhost/");
    expect(await readFile(join(out, "frames", built.manifest.frames.hash, "strict.html"), "utf8")).toContain("compmd://localhost/frames/");
  });

  it("writes each pack's files as published, but its own dependencies, hidden files and denied packs", async () => {
    expect(await filesUnder(join(out, "packs"))).toEqual([
      "@acme/app@1.0.0/gauge.js",
      "@acme/app@1.0.0/index.comp.md",
      "@acme/app@1.0.0/package.json",
      "@acme/charts@2.1.0/README.md",
      "@acme/charts@2.1.0/bar.jsx",
      "@acme/charts@2.1.0/bar.jsx.js",
      "@acme/charts@2.1.0/dial.svelte",
      "@acme/charts@2.1.0/dial.svelte.js",
      "@acme/charts@2.1.0/dist/line.js",
      "@acme/charts@2.1.0/index.comp.md",
      "@acme/charts@2.1.0/package.json",
    ]);
  });

  it("describes the bundle in its manifest, as compmd-host reads it", async () => {
    const manifest = JSON.parse(await readFile(join(out, MANIFEST), "utf8")) as unknown;
    expect(manifest).toEqual(built.manifest);
    const { packs, libraries, ambient, policy, format } = built.manifest;
    expect(format).toBe(1);
    const hashed = async (path: string) => sha384(await readFile(join(out, "packs/@acme/charts@2.1.0", path), "utf8"));
    const modules = { "dist/line.js": sha384(LINE_MODULE), "bar.jsx.js": await hashed("bar.jsx.js"), "dial.svelte.js": await hashed("dial.svelte.js") };
    expect(packs).toEqual([
      { pack: "@acme/charts", version: "2.1.0", integrity: "sha512-charts", trust: "strict", modules },
      { pack: "@acme/old", version: "1.0.0", trust: "strict", modules: {} },
      { pack: "@acme/app", version: "1.0.0", trust: "trusted", modules: {} },
    ]);
    expect(libraries).toEqual([]);
    expect(ambient).toEqual(["@acme/app", "@compmd/basics"]);
    expect(policy.deny).toEqual([{ pack: "@acme/old", reason: "it is old" }]);
    expect(policy.runtimes?.map(({ name }) => name)).toEqual(["react", "react-dom", "svelte"]);
    expect(built.manifest.registries).toBeUndefined();
  });

  it("names the registries, who fetches from them and the size cap, when the configuration names registries", () => {
    const registries = { "@kit": "https://npm.kit.example/" };
    expect(registriesOf({ registries, fetch: "host", maxPackSize: 2_000_000 })).toEqual({ registries, fetch: "host", maxPackSize: 2_000_000 });
    expect(registriesOf({ registries, fetch: "direct" })).toEqual({ registries, fetch: "direct" });
    expect(registriesOf({ registries: {}, fetch: "host", maxPackSize: 1 })).toEqual({});
  });

  it("compiles a pack's source components beside them, as a frame's compiler would", async () => {
    const at = join(out, "packs/@acme/charts@2.1.0");
    expect(await readFile(join(at, "bar.jsx.js"), "utf8")).toBe((await compile({ name: "bar", language: "jsx", code: BAR })).code);
    const dial = await compile({ name: "dial", language: "svelte", code: DIAL });
    // A Svelte component's styles in its module, as its `css` export.
    expect(await readFile(join(at, "dial.svelte.js"), "utf8")).toBe(`${dial.code}\nexport const css = ${JSON.stringify(dial.css)};\n`);
    // A trusted pack's are the app's bundler's.
    expect(existsSync(join(out, "packs/@acme/app@1.0.0/gauge.js.js"))).toBe(false);
  });

  it("gives the frames each built module by the place the processor names, a compiled one by its source's", async () => {
    const app = await loadApp(root);
    const served = servedModules(app, built.manifest.packs);
    const integrity = (path: string) => built.manifest.packs[0]?.modules[path] ?? "";
    expect(served).toEqual({
      "@acme/charts@2.1.0/dist/line.js": { path: "packs/@acme/charts@2.1.0/dist/line.js", integrity: sha384(LINE_MODULE) },
      "@acme/charts@2.1.0/bar.jsx": { path: "packs/@acme/charts@2.1.0/bar.jsx.js", integrity: integrity("bar.jsx.js") },
      "@acme/charts@2.1.0/dial.svelte": { path: "packs/@acme/charts@2.1.0/dial.svelte.js", integrity: integrity("dial.svelte.js") },
    });
  });

  it("copies an app whose own folder is the pack, leaving out the bundle written inside it", async () => {
    const own = join(dirname(root), "own");
    const files: Record<string, string> = {
      // The bundle is written into `dist/`, a folder the pack publishes.
      "package.json": JSON.stringify({ name: "@acme/own", version: "1.0.0", files: ["dist/"] }),
      "index.comp.md": "---\nmd:\n  export:\n    names: []\n---\n",
      "dist/keep.js": "export {};\n",
    };
    for (const [path, text] of Object.entries(files)) {
      await mkdir(dirname(join(own, path)), { recursive: true });
      await writeFile(join(own, path), text);
    }
    await buildBundle({ root: own, config: { packs: { "./": {} } }, out: join(own, "dist/compmd") });
    expect(await filesUnder(join(own, "dist/compmd/packs"))).toEqual(["@acme/own@1.0.0/dist/keep.js", "@acme/own@1.0.0/index.comp.md", "@acme/own@1.0.0/package.json"]);
  });

  it("copies what a folder pack's `files` publishes, what npm always adds, and what its documents need", async () => {
    const kit = join(dirname(root), "kit");
    const files: Record<string, string> = {
      "package.json": JSON.stringify({ name: "@acme/kit", version: "2.0.0", files: ["./dist/", "!dist/skip.js"] }),
      "index.comp.md": "---\nmd:\n  export:\n    names: []\n---\n",
      "README.md": "Kit.",
      "LICENSE": "MIT",
      "dist/kit.js": "export {};\n",
      "src/kit.test.ts": "a test, which isn't published",
    };
    for (const [path, text] of Object.entries(files)) {
      await mkdir(dirname(join(kit, path)), { recursive: true });
      await writeFile(join(kit, path), text);
    }
    const out = join(kit, "out");
    await buildBundle({ root: kit, config: { packs: { "./": {} } }, out });
    expect(await filesUnder(join(out, "packs"))).toEqual(["@acme/kit@2.0.0/LICENSE", "@acme/kit@2.0.0/README.md", "@acme/kit@2.0.0/dist/kit.js", "@acme/kit@2.0.0/index.comp.md", "@acme/kit@2.0.0/package.json"]);
  });

  it("copies what a folder pack without `files` names, and nothing else of its folder", async () => {
    const card = join(dirname(root), "card");
    const definition = ["```compmd component=card", "params:", "  href: string", "---", "![A star](./icons/star.svg) [More]({{href}}) [Guide][guide]", "", "[guide]: ../guide.comp.md#start", "```"].join("\n");
    const files: Record<string, string> = {
      "package.json": JSON.stringify({ name: "@acme/card", version: "1.0.0", compmd: "./parts/index.comp.md" }),
      "parts/index.comp.md": `---\nmd:\n  export:\n    names: "*"\n  data:\n    - from: ./rows.csv\n      as: rows\n      fallback: ./none.csv\n  fonts:\n    Harbour:\n      fallback: body\n      files:\n        - from: ../fonts/harbour.woff2\n---\n\n${definition}\n`,
      "parts/rows.csv": "n\n1\n",
      "parts/none.csv": "n\n",
      "parts/icons/star.svg": "<svg/>",
      "guide.comp.md": "# Guide\n",
      "fonts/harbour.woff2": "woff2",
      "fonts/OFL.txt": "a licence nothing names",
      "notes/draft.md": "not the pack's",
    };
    for (const [path, text] of Object.entries(files)) {
      await mkdir(dirname(join(card, path)), { recursive: true });
      await writeFile(join(card, path), text);
    }
    const out = join(card, "out");
    await buildBundle({ root: card, config: { packs: { "./": {} } }, out });
    expect(await filesUnder(join(out, "packs/@acme/card@1.0.0"))).toEqual(["fonts/harbour.woff2", "guide.comp.md", "package.json", "parts/icons/star.svg", "parts/index.comp.md", "parts/none.csv", "parts/rows.csv"]);
  });

  it("refuses a folder pack without `files` whose definitions name a path no one can list", async () => {
    const icons = join(dirname(root), "icons");
    const definition = ["```compmd component=icon", "params:", "  name: string", "---", "![]({{name}}.svg) ![](./icons/{{name}}.svg)", "```"].join("\n");
    await mkdir(icons, { recursive: true });
    await writeFile(join(icons, "package.json"), JSON.stringify({ name: "@acme/icons", version: "1.0.0" }));
    await writeFile(join(icons, "index.comp.md"), `---\nmd:\n  export:\n    names: "*"\n---\n\n${definition}\n`);
    await expect(buildBundle({ root: icons, config: { packs: { "./": {} } }, out: join(icons, "out") })).rejects.toThrow(
      "@acme/icons: `./icons/{{name}}.svg` can't be known until the pack is used, so its package.json's `files` must list what it may name",
    );
  });

  it("copies nothing a pack's `files` matches outside its folder", async () => {
    const parent = join(dirname(root), "parent");
    const inner = join(parent, "inner");
    await mkdir(inner, { recursive: true });
    await writeFile(join(parent, "secret.txt"), "the folder above the pack");
    await writeFile(join(inner, "package.json"), JSON.stringify({ name: "@acme/inner", version: "1.0.0", files: ["../**", "/index.comp.md"] }));
    await writeFile(join(inner, "index.comp.md"), "---\nmd:\n  export:\n    names: []\n---\n");
    const out = join(inner, "out");
    await buildBundle({ root: inner, config: { packs: { "./": {} } }, out });
    expect(await filesUnder(join(out, "packs"))).toEqual(["@acme/inner@1.0.0/index.comp.md", "@acme/inner@1.0.0/package.json"]);
  });

  it("stops at a pack's component that doesn't compile", async () => {
    const broken = join(dirname(root), "broken");
    await cp(root, broken, { recursive: true });
    await writeFile(join(broken, "node_modules/@acme/charts/bar.jsx"), "export default () => <svg;\n");
    await expect(buildBundle({ root: broken, out: join(broken, "out") })).rejects.toThrow(/^@acme\/charts@2\.1\.0: `bar\.jsx` doesn't compile: /);
  });

  it("writes the contract's headers for a static host", async () => {
    expect(await readFile(join(out, "_headers"), "utf8")).toBe(headersFile("/"));
  });

  it("builds for an http origin without a source", async () => {
    const plain = join(root, "plain");
    const { manifest } = await buildBundle({ root, out: plain });
    expect(manifest.source).toBeUndefined();
    expect(await readFile(join(plain, "frames", manifest.frames.hash, "strict.html"), "utf8")).not.toContain("compmd://");
  });
});
