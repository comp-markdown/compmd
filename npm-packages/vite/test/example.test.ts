// The example app, built with the plugin beforehand (`example.build.ts`) and served as a host serves it, in Chrome and
// WebKit: the app's own `stars` mounts in its page and sets its input, the strict pack's built module runs in a frame,
// checked against its hash, and the denied pack's use shows its fallback, with the reason.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, webkit, type Browser, type BrowserType, type LaunchOptions } from "playwright";
import { createServer, preview, type PreviewServer } from "vite";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { hashOf } from "@compmd/sandbox/build";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { CONTRACT_HEADERS, contractHeadersOf } from "../src/headers.ts";
import { compmd } from "../src/plugin.ts";
import { EXAMPLE, exampleConfig, OUT } from "./example-config.ts";

/** The serving contract's headers, by their names as `fetch` gives them. */
const lowered = (headers: Readonly<Record<string, string>>) => Object.fromEntries(Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]));
const LOWER_CONTRACT = lowered(CONTRACT_HEADERS);
const LOWER_PLAYER = lowered(contractHeadersOf("frames/0123456789abcdef/player.html"));

const PORT = 4196;
// A server Node's `fetch` reaches listens on an address, not `localhost`, which a machine may resolve to `::1` first:
// it would then listen on IPv6 alone, and the `fetch` reach IPv4, where nothing listens (the preview's own, CI run
// 49261528707: `exampleConfig` listened on `localhost`).
const HOST = "127.0.0.1";
const URL_ = `http://${HOST}:${String(PORT)}/`;

let server: PreviewServer;

beforeAll(async () => {
  server = await preview(exampleConfig(PORT));
});

afterAll(async () => {
  await server.close();
});

/** The frames' folder in the build, `compmd/frames/<hash>/`: the build's only one. */
const framesDir = (): string => {
  const builds = readdirSync(join(OUT, "compmd/frames"));
  expect(builds).toHaveLength(1);
  return join(OUT, "compmd/frames", builds[0] ?? "");
};

describe("the example's build", () => {
  it("has the frame documents under their hash, and the packs' files by their place", async () => {
    const frames = framesDir();
    expect(await hashOf(frames)).toBe(frames.split("/").at(-1));
    expect(existsSync(join(frames, "strict.html")) && existsSync(join(frames, "permissive.html"))).toBe(true);
    // Each pack's files as published, the trusted folder pack's too, whose document a host processing in Rust reads.
    expect(existsSync(join(OUT, "compmd/packs/@example/charts@1.0.0/charts.comp.md"))).toBe(true);
    expect(existsSync(join(OUT, "compmd/packs/@example/app@1.0.0/index.comp.md"))).toBe(true);
    // The manifest is the host's, not the page's.
    expect(existsSync(join(OUT, "compmd/manifest.json"))).toBe(false);
    expect(readFileSync(join(OUT, "_headers"), "utf8")).toContain("/compmd/frames/*\n  Content-Security-Policy: sandbox allow-scripts\n");
  });

  it("is previewed with the contract's headers, the frames' player page without its sandbox", async () => {
    const frames = `http://${HOST}:${String(PORT)}/compmd/frames/${framesDir().split("/").at(-1) ?? ""}/`;
    const headersOf = async (file: string) => Object.fromEntries([...(await fetch(`${frames}${file}`)).headers].filter(([name]) => name in LOWER_CONTRACT));
    expect(await headersOf("strict.html")).toEqual(LOWER_CONTRACT);
    expect(await headersOf("player.html")).toEqual(LOWER_PLAYER);
  });

  it("has the built module, with the hash the app gives", () => {
    const module = readFileSync(join(OUT, "compmd/packs/@example/charts@1.0.0/dist/bar.js"));
    const hash = `sha384-${createHash("sha384").update(module).digest("base64")}`;
    const bundle = readFileSync(join(OUT, "assets", readFileSync(join(OUT, "index.html"), "utf8").match(/assets\/(main-[^"]+\.js)/)?.[1] ?? ""), "utf8");
    expect(bundle).toContain(hash);
    // The frames' runtimes, in the request's policy too, so the processor checks against them (spec §7.6).
    const definition = JSON.parse(readFileSync(join(framesDir(), "library-definition.json"), "utf8")) as { runtimes: { name: string; version: string }[] };
    expect(definition.runtimes.map(({ name }) => name)).toEqual(["react", "react-dom", "svelte"]);
    const version = (definition.runtimes[0]?.version ?? "").replaceAll(".", "\\.");
    // Minified, the request's JSON is an object literal: `runtimes:[{name:"react",version:"19.3.0"}`, in any quotes.
    expect(bundle).toMatch(new RegExp(`runtimes:\\[\\{name:["'\`]react["'\`],version:["'\`]${version}["'\`]\\}`));
    // The source component compiled ahead, beside it, with the hash the page gets for its place.
    const total = readFileSync(join(OUT, "compmd/packs/@example/charts@1.0.0/Total.jsx.js"));
    expect(bundle).toContain(`sha384-${createHash("sha384").update(total).digest("base64")}`);
    // The denied pack's code is nowhere: it is never served, and its uses fall back.
    expect(existsSync(join(OUT, "compmd/packs/@example/old@1.0.0"))).toBe(false);
  });

  it("has Shiki and Temml once, in the frames' files, which the page loads too", () => {
    const frames = framesDir();
    expect(existsSync(join(frames, "highlight.js")) && existsSync(join(frames, "math.js"))).toBe(true);
    const chunks = readdirSync(join(frames, "chunks"));
    expect(chunks.some((name) => name.startsWith("cpp-")) && chunks.some((name) => name.startsWith("temml-"))).toBe(true);
    // The app's own bundle: no grammar, no Temml.
    expect(readdirSync(join(OUT, "assets")).filter((name) => /^(cpp|javascript|typescript|temml)-/.test(name))).toEqual([]);
  });
});

describe("the readers' page, with a configuration of its own (docs/vite-per-page-config.md)", () => {
  it("shares the frames, and holds the app's components compiled for them, since that page doesn't trust them", () => {
    framesDir();
    expect(existsSync(join(OUT, "compmd/packs/@example/app@1.0.0/Stars.tsx.js"))).toBe(true);
    expect(existsSync(join(OUT, "readers/index.html"))).toBe(true);
  });

  it("gives each page its own request: the root's trusts its components and every origin, the readers' neither", async () => {
    const dev = await createServer({ root: EXAMPLE, configFile: false, logLevel: "warn", plugins: [compmd()], server: { host: HOST, port: PORT + 5, strictPort: true } });
    try {
      type VirtualModuleExports = { request: { allowedOrigins: string[] | "any"; policy: { packs: Record<string, { level: string }> } }; sandbox: { trusted: Record<string, unknown> } };
      const root = (await dev.ssrLoadModule("virtual:compmd")) as VirtualModuleExports;
      const readers = (await dev.ssrLoadModule("/readers/compmd.ts")) as VirtualModuleExports;
      expect(root.request.allowedOrigins).toBe("any");
      expect(root.request.policy.packs["@example/app"]?.level).toBe("trusted");
      expect(Object.keys(root.sandbox.trusted)).toEqual(["stars"]);
      expect(readers.request.allowedOrigins).toEqual([]);
      expect(readers.request.policy.packs["@example/app"]?.level).toBe("strict");
      expect(root.request.policy.packs["@example/charts"]).toBeDefined();
      expect(readers.request.policy.packs["@example/charts"], "nothing passes from the root's configuration").toBeUndefined();
      expect(readers.sandbox.trusted, "no trusted code reaches the readers' page").toEqual({});
      // A pack only the readers' configuration lists is served as the app's are: the bundle's manifest names it.
      await dev.listen();
      const notes = await fetch(`http://${HOST}:${String(PORT + 5)}/compmd/packs/@example/notes@1.0.0/index.comp.md`);
      expect(notes.status).toBe(200);
    } finally {
      await dev.close();
    }
  });
});

describe("the example with `out`, as a desktop app builds it", () => {
  it("writes the bundle there with its manifest, and leaves the origin to the adapter", async () => {
    const out = join(import.meta.dirname, ".out/example-bundle");
    const dev = await createServer({ root: EXAMPLE, configFile: false, logLevel: "warn", plugins: [compmd({ out, source: "compmd://localhost/" })], server: { port: PORT + 4, strictPort: true } });
    try {
      const { sandbox } = (await dev.ssrLoadModule("virtual:compmd")) as { sandbox: { origin?: string; frames: string } };
      expect(sandbox.origin).toBeUndefined();
      const manifest = JSON.parse(readFileSync(join(out, "manifest.json"), "utf8")) as { source: string; frames: { hash: string } };
      expect(manifest.source).toBe("compmd://localhost/");
      expect(sandbox.frames).toBe(`frames/${manifest.frames.hash}/`);
      expect(readFileSync(join(out, sandbox.frames, "strict.html"), "utf8")).toContain("compmd://localhost/frames/ compmd://localhost/packs/");
    } finally {
      await dev.close();
    }
  });
});

describe("the example on the dev server", () => {
  it("serves the frames and the built module, and gives the page its packs", async () => {
    const dev = await createServer({ root: EXAMPLE, configFile: false, logLevel: "warn", plugins: [compmd()], server: { host: HOST, port: PORT + 1, strictPort: true } });
    await dev.listen();
    const browser = guardOutside(await chromium.launch({ headless: true, channel: "chrome" }));
    try {
      const page = await browser.newPage();
      await page.goto(`http://${HOST}:${String(PORT + 1)}/`);
      await expect.poll(() => page.getByRole("radiogroup", { name: "3 of 5" }).count(), { timeout: 4_000 }).toBe(1);
      const bars = page.frameLocator("iframe >> nth=0").locator('svg[aria-label="Pages read each day: 30, 52, 18, 41"] rect');
      await expect.poll(() => bars.count(), { timeout: 4_000 }).toBe(4);
      // The bundle's paths, under the app's folder as the origin.
      const { sandbox } = (await dev.ssrLoadModule("virtual:compmd")) as { sandbox: { origin: string; frames: string } };
      expect(sandbox.origin).toBe("/compmd/");
      expect(sandbox.frames).toMatch(/^frames\/[0-9a-f]{16}\/$/);
      const response = await fetch(`http://${HOST}:${String(PORT + 1)}${sandbox.origin}${sandbox.frames}strict.html`);
      expect(Object.fromEntries([...response.headers].filter(([name]) => name in LOWER_CONTRACT))).toEqual(LOWER_CONTRACT);
      const player = await fetch(`http://${HOST}:${String(PORT + 1)}${sandbox.origin}${sandbox.frames}player.html`);
      expect(Object.fromEntries([...player.headers].filter(([name]) => name in LOWER_CONTRACT)), "the player page without the frames' sandbox").toEqual(LOWER_PLAYER);
      const unserved = ["packs/@example/old@1.0.0/index.comp.md", "manifest.json", `${sandbox.frames}../frames.json`];
      // Refused as every host refuses them (`@compmd/host`'s `respond`): a 404 that says why, readable from any origin.
      for (const path of unserved) {
        const refused = await fetch(`http://${HOST}:${String(PORT + 1)}/compmd/${path}`);
        expect(refused.status, path).toBe(404);
        expect(await refused.text(), path).toBe("not a file of the frames or packs this host serves");
      }
      expect(outsideOf(browser)).toEqual([]);
    } finally {
      await browser.close();
      await dev.close();
    }
  });
});

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

describe.each(BROWSERS)("the example in %s", (_name, type, options) => {
  let browser: Browser;

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
  });

  afterAll(async () => {
    await browser.close();
  });

  it("mounts stars in the page, runs the built module in a frame, and falls back for the denied pack", async () => {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const requested: string[] = [];
    page.on("request", (request) => requested.push(new URL(request.url()).pathname));
    await page.goto(URL_);

    const stars = page.getByRole("radiogroup", { name: "3 of 5" });
    await expect.poll(() => stars.count(), { timeout: 4_000 }).toBe(1);
    await expect.poll(() => page.getByRole("radio", { name: "3 of 5" }).getAttribute("aria-checked")).toBe("true");
    await page.getByRole("radio", { name: "5 of 5" }).click();
    await expect.poll(() => page.locator("main").innerText()).toContain("How good was it? 5 of 5.");

    const bars = page.frameLocator("iframe >> nth=0").locator('svg[aria-label="Pages read each day: 30, 52, 18, 41"] rect');
    await expect.poll(() => bars.count(), { timeout: 4_000 }).toBe(4);
    // The pack's source component, compiled ahead: its frame loads the module by its URL, and never compiles it.
    await expect.poll(() => page.frameLocator("iframe >> nth=1").locator("p").innerText(), { timeout: 4_000 }).toBe("141 pages in all");
    expect(requested).toContain("/compmd/packs/@example/charts@1.0.0/Total.jsx.js");

    await expect.poll(() => page.locator("main").innerText()).toContain("An old gauge: 40");
    // The denied import, and nothing else.
    expect(await page.locator("#diagnostics li").allInnerTexts()).toEqual(["F026: `@example/old@1.0.0` is denied here: it draws with a library this app no longer serves; the import is dropped"]);
    // A build leaves the inspector out.
    expect(await page.locator("#inspector").evaluate((panel) => panel.shadowRoot)).toBeNull();
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe.each(BROWSERS)("the readers' page in %s", (_name, type, options) => {
  let browser: Browser;

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
  });

  afterAll(async () => {
    await browser.close();
  });

  it("runs the app's stars in a frame, never in the page", async () => {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${URL_}readers/`);
    const framed = page.frameLocator("iframe >> nth=0").getByRole("radiogroup", { name: "4 of 5" });
    await expect.poll(() => framed.count(), { timeout: 4_000 }).toBe(1);
    expect(await page.getByRole("radiogroup").count(), "nothing of the app's own code mounts in this page").toBe(0);
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe.each(BROWSERS)("the example's inspector in %s, in development", (_name, type, options) => {
  let browser: Browser;
  let dev: Awaited<ReturnType<typeof createServer>>;
  const port = PORT + 2 + BROWSERS.findIndex(([name]) => name === _name);

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  beforeAll(async () => {
    dev = await createServer({ root: EXAMPLE, configFile: false, logLevel: "warn", plugins: [compmd()], optimizeDeps: { exclude: ["@compmd/devtools"] }, server: { port, strictPort: true } });
    await dev.listen();
    browser = guardOutside(await type.launch({ headless: true, ...options }));
    // The dev server compiles the example on its first load of each mode: done here, so a test's 4 s are the page's
    // settling, not the compiling, which takes longer on a slow runner.
    const warm = await browser.newPage();
    for (const mode of ["host", "frame"]) {
      await warm.goto(`http://localhost:${String(port)}/?page=${mode}`);
      await warm.locator("#page[data-compmd-settled]").waitFor({ timeout: 50_000 });
    }
    await warm.close();
  }, 120_000);

  afterAll(async () => {
    await browser.close();
    await dev.close();
  });

  /** The example in `mode`, with its inspector on the tab `tab`. */
  async function inspect(mode: "host" | "frame", tab: string) {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`http://localhost:${String(port)}/?page=${mode}`);
    // The page above the inspector settled: its frames sized, so nothing moves the tab between finding it and the click.
    await page.locator("#page[data-compmd-settled]").waitFor({ timeout: 4_000 });
    const inspector = page.locator("#inspector");
    const button = inspector.getByRole("tab", { name: tab, exact: true });
    await button.click({ timeout: 4_000 });
    expect(await button.getAttribute("aria-selected")).toBe("true");
    return { page, inspector, errors };
  }

  it("shows the host's page, the frame it made and what that frame reports, in host mode", async () => {
    const { page, inspector, errors } = await inspect("host", "Sandbox");
    const sandbox = inspector.locator(".sandbox");
    await expect.poll(() => sandbox.innerText(), { timeout: 4_000 }).toMatch(/bar mounted in .* ms\s*reported by 1/);
    const text = await sandbox.innerText();
    expect(text).toMatch(/the host's page\s+trusted/);
    expect(text).toMatch(/stars mounted in [\d.]+ ms(?!\s*reported)/);
    expect(text).toMatch(/frame 1\s+strict\s+bar/);
    // The denied pack's import, from the inspector's own processing of the document, in the Console under the views.
    await expect.poll(() => inspector.locator(".drawer .console").innerText(), { timeout: 4_000 }).toContain("F026");
    expect(errors).toEqual([]);
    await page.close();
  });

  it("shows the page's frame and what it reports, its fallbacks among them, in frame mode", async () => {
    const { page, inspector, errors } = await inspect("frame", "Sandbox");
    const sandbox = inspector.locator(".sandbox");
    await expect.poll(() => sandbox.innerText(), { timeout: 4_000 }).toMatch(/stars shows its fallback: not-here/);
    const text = await sandbox.innerText();
    expect(text).toMatch(/frame 1\s+strict\s+the page/);
    expect(text).toMatch(/bar mounted in .* ms\s*reported by 1/);
    await inspector.getByRole("tab", { name: "Messages", exact: true }).click();
    await expect.poll(() => inspector.locator(".timeline").innerText(), { timeout: 4_000 }).toContain("render");
    expect(errors).toEqual([]);
    await page.close();
  });

  it("follows the document the app processes again, as a star's click sets its input", async () => {
    const { page, inspector, errors } = await inspect("host", "Data");
    await expect.poll(() => inspector.locator(".data").innerText(), { timeout: 4_000 }).toMatch(/rating[\s\S]*3/);
    await page.getByRole("radio", { name: "5 of 5" }).click();
    await expect.poll(() => inspector.locator(".data").innerText(), { timeout: 4_000 }).toMatch(/rating[\s\S]*5/);
    expect(errors).toEqual([]);
    await page.close();
  });
});
