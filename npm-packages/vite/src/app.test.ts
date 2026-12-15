import { createHash } from "node:crypto";
import { mkdtemp, mkdir, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AppError, configOf, loadApp, trustedComponents } from "./app.ts";
import { ConfigError } from "./config.ts";
import { readPack } from "./packs.ts";

let root: string;

/** Writes `files` under the app's root, by `/`-separated path. */
async function write(files: Record<string, string | object>): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    const file = join(root, ...path.split("/"));
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, typeof content === "string" ? content : JSON.stringify(content));
  }
}

const LINE_MODULE = "export default function mount(target) { target.textContent = 'line'; }\n";

/** An app with a trusted folder pack, a strict pack with a built module and a source component, and a permissive one. */
const APP = {
  "package.json": { name: "app", dependencies: { "@acme/charts": "2.1.0", "@acme/maps": "3.0.0" } },
  "compmd.config.json": {
    packs: {
      "./components": { trust: "trusted", ambient: true },
      "@acme/maps": { trust: "permissive", network: ["https://tiles.example.com"], version: "^3" },
      "@acme/charts": {},
    },
    embeds: "confirm",
  },
  "components/package.json": { name: "@acme/app", version: "1.0.0" },
  "components/index.comp.md": `---
md:
  import:
    - from: ./Stars.tsx
      names: [{name: Stars, as: stars}]
    - from: ./rating.svelte
      names: "*"
  export:
    pack: "@acme/app"
    names: [stars, {name: rating, as: rating-summary}]
---

\`\`\`compmd component=stars signature
params:
  value: number
\`\`\`

\`\`\`compmd component=rating signature
params:
  product: string
\`\`\`
`,
  "components/Stars.tsx": "export default function Stars({ value }: { value: number }) { return null; }",
  "components/rating.svelte": "<script>\n  let { product } = $props();\n</script>\n<p>{product}</p>",
  "node_modules/@acme/charts/package.json": { name: "@acme/charts", version: "2.1.0" },
  "node_modules/@acme/charts/index.comp.md": `---
md:
  import:
    - from: ./dist/line.js
      names: [line]
    - from: ./bar.jsx
      names: [bar]
  export:
    pack: "@acme/charts"
    version: "2.1.0"
    names: [line, bar]
---

\`\`\`compmd component=line signature
params:
  rows: array
\`\`\`

\`\`\`compmd component=bar signature
params:
  rows: array
\`\`\`
`,
  "node_modules/@acme/charts/dist/line.js": LINE_MODULE,
  "node_modules/@acme/charts/bar.jsx": "export default ({ rows }) => null;",
  "node_modules/@acme/maps/package.json": { name: "@acme/maps", version: "3.0.0" },
  "node_modules/@acme/maps/index.comp.md": `---
md:
  export:
    pack: "@acme/maps"
    names: [map]
---

\`\`\`jsx component=map runtime=react@19
export default ({ place }) => null;
\`\`\`

\`\`\`compmd component=map signature
params:
  place: string
\`\`\`
`,
  "pnpm-lock.yaml": "lockfileVersion: '9.0'\npackages:\n  '@acme/charts@2.1.0':\n    resolution: {integrity: sha512-charts}\n  '@acme/maps@3.0.0':\n    resolution: {integrity: sha512-maps}\n",
};

beforeEach(async () => {
  root = join(await mkdtemp(join(tmpdir(), "compmd-vite-")), "app");
  await write(APP);
});

afterEach(async () => {
  await rm(dirname(root), { recursive: true, force: true });
});

describe("configOf", () => {
  it("reads compmd.config.json, or package.json's compmd key, or none", async () => {
    expect(configOf(root).packs.size).toBe(3);
    await rm(join(root, "compmd.config.json"));
    expect(configOf(root).packs.size).toBe(0);
    await write({ "package.json": { name: "app", compmd: { imports: "listed" } } });
    expect(configOf(root).imports).toBe("listed");
  });

  it("takes a pack's `compmd`, its document's path, for no configuration", async () => {
    await rm(join(root, "compmd.config.json"));
    await write({ "package.json": { name: "@kit/badge", compmd: "./index.comp.md" } });
    expect(configOf(root).packs.size).toBe(0);
    await write({ "compmd.config.json": { imports: "listed" } });
    expect(configOf(root).imports).toBe("listed");
  });

  it("takes the configuration the plugin's options give over the files, and checks it the same way", async () => {
    expect(configOf(root, { imports: "listed" }).imports).toBe("listed");
    expect((await loadApp(root, { packs: { "./components": { trust: "trusted" } } })).trusted.map(({ name }) => name)).toEqual(["stars", "rating-summary"]);
    expect(() => configOf(root, { imports: "some" })).toThrow(/the plugin's `config`/);
  });

  it("refuses both, JSON that isn't, and a wrong configuration", async () => {
    await write({ "package.json": { name: "app", compmd: {} } });
    expect(() => configOf(root)).toThrow("the configuration is in both compmd.config.json and package.json's `compmd` key: keep one");
    await write({ "compmd.config.json": "{ packs: " });
    await rm(join(root, "package.json"));
    expect(() => configOf(root)).toThrow(/compmd\.config\.json isn't JSON/);
    await write({ "compmd.config.json": { imports: "some" } });
    expect(() => configOf(root)).toThrow(ConfigError);
  });
});

describe("trustedComponents", () => {
  it("names each component as its pack exports it, with its binding", async () => {
    const pack = await readPack(join(root, "components"));
    expect(trustedComponents(pack)).toEqual([
      { name: "stars", file: join(root, "components", "Stars.tsx"), binding: "react" },
      { name: "rating-summary", file: join(root, "components", "rating.svelte"), binding: "svelte" },
    ]);
  });

  it("takes a wildcard export, and plain components", async () => {
    await write({
      "kit/package.json": { name: "@acme/kit" },
      "kit/index.comp.md": "---\nmd:\n  import:\n    - from: ./gauge.js\n      names: [gauge]\n    - from: \"@other/x@1\"\n      names: \"*\"\n  export:\n    names: \"*\"\n---\n",
      "kit/gauge.js": "export default function mount() {}",
    });
    expect(trustedComponents(await readPack(join(root, "kit")))).toEqual([{ name: "gauge", file: join(root, "kit", "gauge.js"), binding: "plain" }]);
  });
});

describe("loadApp", () => {
  it("gives the processor every pack, with the policy and the ambient packs", async () => {
    const app = await loadApp(root);
    expect(Object.keys(app.request.packs).sort()).toEqual(["@acme/app", "@acme/charts", "@acme/maps"]);
    expect(app.request.ambient).toEqual(["@acme/app", "@compmd/basics"]);
    expect(app.request.policy.packs).toEqual({
      "@acme/app": { level: "trusted" },
      "@acme/maps": { level: "permissive", network: ["https://tiles.example.com"], host: false },
      "@acme/charts": { level: "strict" },
    });
    const [charts] = app.request.packs["@acme/charts"]!;
    expect(charts!.integrity).toBe("sha512-charts");
    expect(charts!.files["dist/line.js"]).toBe("");
    expect(charts!.files["bar.jsx"]).toBe("export default ({ rows }) => null;");
    expect(app.request.packs["@acme/app"]![0]!.files["Stars.tsx"]).toBe("");
    expect(app.warnings).toEqual([]);
  });

  it("warns of an installed pack its lock file has no integrity for, and of none without a lock file", async () => {
    await write({ "pnpm-lock.yaml": "lockfileVersion: '9.0'\npackages:\n  '@acme/charts@2.1.0':\n    resolution: {integrity: sha512-charts}\n" });
    const app = await loadApp(root);
    expect(app.request.packs["@acme/maps"]![0]!.integrity).toBeNull();
    expect(app.warnings).toEqual(["@acme/maps@3.0.0 has no integrity in pnpm-lock.yaml, so a document that pins its `integrity` won't load it (F035)"]);
    await rm(join(root, "pnpm-lock.yaml"));
    expect((await loadApp(root)).warnings).toEqual([]);
  });

  it("serves each built module, with its file's hash, and mounts the trusted components", async () => {
    const app = await loadApp(root);
    expect(app.modules).toEqual({
      "@acme/charts@2.1.0/dist/line.js": {
        path: "packs/@acme/charts@2.1.0/dist/line.js",
        integrity: `sha384-${createHash("sha384").update(LINE_MODULE).digest("base64")}`,
      },
    });
    // An installed pack is read where its folder really is, behind `node_modules`' links.
    expect(app.packs.find(({ name }) => name === "@acme/charts")?.dir).toBe(join(await realpath(root), "node_modules", "@acme", "charts"));
    expect(app.trusted.map(({ name, binding }) => `${name}:${binding}`)).toEqual(["stars:react", "rating-summary:svelte"]);
  });

  it("leaves out a pack larger than the limit, and says so", async () => {
    await write({ "compmd.config.json": { packs: { "./components": { trust: "trusted" } }, maxPackSize: "2 KB" }, "node_modules/@acme/charts/dist/line.js": `${LINE_MODULE}//${"x".repeat(2000)}\n` });
    const app = await loadApp(root);
    expect(Object.keys(app.request.packs).sort()).toEqual(["@acme/app", "@acme/maps"]);
    expect(app.request.policy.refused?.["@acme/charts"]).toMatch(/^its files are \d+ bytes, more than the 2000 this app serves$/);
    expect(app.modules).toEqual({});
    expect(app.warnings).toEqual([`@acme/charts is left out: ${app.request.policy.refused?.["@acme/charts"] ?? ""}`]);
  });

  it("warns of a name two ambient packs export, naming both, and of none they don't share", async () => {
    const fields = (name: string, components: string[]) => ({
      [`${name}/package.json`]: { name: `@kit/${name}`, version: "1.0.0" },
      [`${name}/index.comp.md`]: `---\nmd:\n  export:\n    names: "*"\n---\n\n${components.map((component) => `\`\`\`compmd component=${component}\n---\nA ${component}.\n\`\`\`\n`).join("\n")}`,
    });
    await write({
      ...fields("fields", ["field", "label"]),
      ...fields("forms", ["field", "form"]),
      ...fields("notes", ["note"]),
      "compmd.config.json": { packs: { "./fields": { ambient: true }, "./forms": { ambient: true }, "./notes": { ambient: true } } },
    });
    expect((await loadApp(root)).warnings).toEqual([
      "`field` is exported by 2 ambient packs, @kit/fields and @kit/forms: a document that uses it gets F023 and its fallback, until it imports the name from one of them",
    ]);
    await write({ "compmd.config.json": { packs: { "./fields": { ambient: true }, "./notes": { ambient: true } } } });
    expect((await loadApp(root)).warnings).toEqual([]);
  });

  it("stops at a listed pack that isn't installed or of the version asked, and a library that isn't installed", async () => {
    await write({ "compmd.config.json": { packs: { "@kit/mermaid": {}, "@acme/maps": { version: "^4" } }, libraries: ["d3"] } });
    await expect(loadApp(root)).rejects.toThrow(
      new AppError(
        [
          "@kit/mermaid is listed in the configuration, but it isn't installed: `npm install @kit/mermaid`",
          "@acme/maps is 3.0.0, which isn't `^4` as the configuration asks",
          "the library d3 isn't installed: `npm install d3`",
        ].join("\n"),
      ),
    );
  });

  it("offers the processor the libraries the configuration names, at their installed versions", async () => {
    expect((await loadApp(root)).request.policy.libraries).toBeUndefined();
    await write({
      "compmd.config.json": { libraries: ["d3", { name: "@kit/shapes", imports: ["@kit/shapes"] }] },
      "node_modules/d3/package.json": { name: "d3", version: "7.9.0" },
      "node_modules/@kit/shapes/package.json": { name: "@kit/shapes", version: "0.5.1" },
    });
    expect((await loadApp(root)).request.policy.libraries).toEqual([
      { name: "d3", version: "7.9.0" },
      { name: "@kit/shapes", version: "0.5.1" },
    ]);
  });

  it("offers the library packs the installed packs need, with no configuration listing them", async () => {
    const library = (name: string, version: string, peers = {}) => ({ name, version, compmd: { library: "index.js" }, peerDependencies: peers });
    await write({
      "compmd.config.json": { libraries: ["d3"] },
      "node_modules/d3/package.json": { name: "d3", version: "7.9.0" },
      "node_modules/@acme/maps/package.json": { name: "@acme/maps", version: "3.0.0", peerDependencies: { "@kit/shapes": "^0.5", "@kit/absent": "^1", d3: "^7" } },
      "node_modules/@kit/shapes/package.json": library("@kit/shapes", "0.5.1", { "@kit/math": "^1" }),
      "node_modules/@kit/math/package.json": library("@kit/math", "1.2.0"),
    });
    const app = await loadApp(root, undefined, { analysis: false });
    expect(app.libraries, "the configuration's, then the library packs, a library pack's own too").toEqual([
      { name: "d3", imports: ["d3"] },
      { name: "@kit/math", imports: ["@kit/math"] },
      { name: "@kit/shapes", imports: ["@kit/shapes"] },
    ]);
    expect(app.request.policy.libraries).toEqual([
      { name: "d3", version: "7.9.0" },
      { name: "@kit/math", version: "1.2.0" },
      { name: "@kit/shapes", version: "0.5.1" },
    ]);
  });

  it("stops at an error in a listed pack, and reports its warnings", async () => {
    await write({
      "node_modules/@acme/maps/index.comp.md": "---\nmd:\n  export:\n    pack: \"@acme/maps\"\n    names: [map, pin]\n---\n\n```jsx component=map\nexport default () => null;\n```\n\n```compmd component=map signature\nparams:\n  place: string\n```\n\n```jsx component=pin runtime=react@19\nexport default () => null;\n```\n",
    });
    await expect(loadApp(root)).rejects.toThrow(/the listed packs have errors:\n- @acme\/maps@3\.0\.0\/index\.comp\.md:\d+:\d+: F029 /);
    await write({
      "node_modules/@acme/maps/index.comp.md": "---\nmd:\n  export:\n    pack: \"@acme/maps\"\n    names: [map]\n---\n\n```jsx component=map\nexport default ({ place }) => null;\n```\n\n```compmd component=map signature\nparams:\n  place: string\n```\n",
    });
    const app = await loadApp(root);
    expect(app.warnings).toHaveLength(1);
    expect(app.warnings[0]).toMatch(/^@acme\/maps@3\.0\.0\/index\.comp\.md:\d+:\d+: W117 /);
  });

  it("warns where a listed pack's component and its signature fence disagree (W104)", async () => {
    await write({
      "components/Stars.tsx": "export default function Stars({ value, size }: { value: string; size?: number }) { return null; }",
      "components/rating.svelte": "<p>no props</p>",
    });
    expect((await loadApp(root)).warnings).toEqual([
      "@acme/app@1.0.0/index.comp.md:15:3: W104 the signature declares `value` as a number, which Stars.tsx's prop takes as a string",
      "@acme/app@1.0.0/index.comp.md:13:1: W104 Stars.tsx has the prop `size`, which the signature doesn't declare",
      "@acme/app@1.0.0/index.comp.md:20:3: W104 the signature declares `product`, which rating.svelte has no prop for (`product`)",
    ]);
  });

  it("leaves the analysis out when asked, with the same request", async () => {
    await write({
      "components/Stars.tsx": "export default function Stars({ value, size }: { value: string; size?: number }) { return null; }",
      "components/rating.svelte": "<p>no props</p>",
    });
    const unanalysed = await loadApp(root, undefined, { analysis: false });
    expect(unanalysed.warnings).toEqual([]);
    expect(unanalysed.request).toEqual((await loadApp(root)).request);
  });
});
