// A pack written by `createPack`, as its author gets it (docs/create-pack.md, C4; docs/writing-a-pack.md): it holds no
// build, check or test page of its own, its scripts are `compmd-pack`'s, it builds into one module with no import left
// but the runtimes', the build's check holds, and its test page renders the component in the strict sandbox, in Chrome
// and WebKit, in light and dark. The packs are written, checked, built and served once beforehand (`packs.setup.ts`).
import { RUNTIMES } from "@compmd/sandbox/build";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { readPack, servePack } from "@compmd/pack";
import { reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, inject, it } from "vitest";
import { compmdPack, LIBRARY, PACKS, SHARING, WRAPPED } from "./packs.ts";

/** The bare and relative imports left in a built module, static and dynamic. */
const importsOf = (module: string): string[] => [...module.matchAll(/\b(?:import|from)\s*\(?\s*["']([^"']+)["']/g)].map((match) => match[1] ?? "");

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

/** How many of the page's frames are off their content's height by more than a pixel: a frame the host hasn't sized yet. */
async function unfittedFrames(page: Page): Promise<number> {
  const frames = page.locator("iframe");
  let unfitted = 0;
  for (let i = 0; i < (await frames.count()); i += 1) {
    const frame = frames.nth(i);
    const content = await frame.contentFrame().locator("body").evaluate((body) => body.scrollHeight);
    const height = await frame.evaluate((element) => element.getBoundingClientRect().height);
    if (Math.abs(height - content) > 1) unfitted += 1;
  }
  return unfitted;
}

/**
 * The test page at `port`, once `selector` shows in its first use's frame and the host has sized every frame, so the
 * page's layout no longer moves. A plain loop rather than `expect.poll`, which runs only in a test: `beforeAll` opens
 * the page with it.
 */
async function testPage(browser: Browser, port: number, selector: string): Promise<{ page: Page; errors: string[] }> {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`http://localhost:${String(port)}/`);
  // Host mode: each use in a frame of its own; the demo's first use is the one checked.
  const drawn = page.locator("iframe").first().contentFrame().locator(selector);
  const deadline = Date.now() + 8_000;
  while ((await drawn.count()) === 0 || (await unfittedFrames(page)) > 0) {
    if (Date.now() > deadline) throw new Error(`The test page at ${String(port)} doesn't show ${selector} in frames of its size after 8 s`);
    await page.waitForTimeout(50);
  }
  return { page, errors };
}

/** Serves the built pack in `folder` at `port` while the tests of the block it is called in run. */
function served(folder: string, port: number): void {
  let server: ViteDevServer;
  beforeAll(async () => {
    server = await servePack(await readPack(folder), { port });
  });
  afterAll(async () => {
    await server.close();
  });
}

describe.each(PACKS)("a pack of $variant", ({ created: { folder, component }, port, shows }) => {
  served(folder, port);

  it("holds only what is its own: no build, check or test page", () => {
    for (const path of ["vite.config.ts", "scripts", "demo"]) expect(existsSync(join(folder, path)), path).toBe(false);
    const { scripts } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as { scripts: Record<string, string> };
    expect(scripts).toMatchObject({ build: "compmd-pack build", dev: "compmd-pack dev", test: "compmd-pack test" });
  });

  it("builds into one module, with no import left but the runtimes'", () => {
    expect(readdirSync(join(folder, "dist")).filter((file) => file.endsWith(".js"))).toEqual([`${component}.js`]);
    const module = readFileSync(join(folder, "dist", `${component}.js`), "utf8");
    const runtimes = new Set(RUNTIMES.flatMap((runtime) => runtime.imports));
    expect(importsOf(module).filter((specifier) => !runtimes.has(specifier))).toEqual([]);
    // It imports no runtime, so it needs none from the host (spec §6.4).
    expect((JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as { peerDependencies?: unknown }).peerDependencies).toBeUndefined();
    expect(module).toMatch(/export\s*\{[^}]*as default/);
  });

  it("checks in its build that its document's version is package.json's", () => {
    const manifest = join(folder, "package.json");
    const written = readFileSync(manifest, "utf8");
    writeFileSync(manifest, written.replace('"version": "0.1.0"', '"version": "0.2.0"'));
    try {
      expect(() => compmdPack(folder, "build")).toThrow(/export\.version is 0\.1\.0, package\.json's version is 0\.2\.0/);
    } finally {
      writeFileSync(manifest, written);
    }
  });

  describe.each(BROWSERS)("its test page in %s", (_browser, type, launch) => {
    let browser: Browser;
    let page: Page;
    let errors: string[];

    afterEach(() => {
      expect(outsideOf(browser)).toEqual([]);
    });

    // One page, loaded once and its first use drawn: a test that changes it (Show boxes, the scheme, the host style)
    // puts it back, and waits until it is, even when it fails.
    beforeAll(async () => {
      browser = guardOutside(await type.launch({ headless: true, ...launch }));
      ({ page, errors } = await testPage(browser, port, `[aria-label="${shows.label}"]`));
    });

    afterAll(async () => {
      await browser.close();
    });

    it("renders the component in the strict sandbox, with no diagnostics", async () => {
      const drawn = page.locator("iframe").first().contentFrame().locator(`[aria-label="${shows.label}"]`);
      expect(await drawn.textContent()).toContain(shows.text);
      expect(await page.evaluate(reported)).toEqual([]);
      expect(errors).toEqual([]);
    });

    it("cuts no use short: each frame holds all of what it shows", async () => {
      // A frame is its box's inside (docs/sizing-components.md), so its body is never shorter than it: a frame off its
      // content is content cut short. That a box is the size its component needs is `@compmd/sandbox`'s own test.
      await expect.poll(() => unfittedFrames(page), { timeout: 4_000 }).toBe(0);
    });

    it("outlines each use's box with Show boxes, and moves nothing", async () => {
      const box = page.locator(".compmd-component").first();
      const shown = () => box.evaluate((element) => ({ outline: getComputedStyle(element).outlineStyle, rect: JSON.stringify(element.getBoundingClientRect()) }));
      const before = await shown();
      expect(before.outline).toBe("none");
      try {
        await page.getByLabel("Show boxes").check();
        await expect.poll(shown).toEqual({ outline: "dashed", rect: before.rect });
      } finally {
        await page.getByLabel("Show boxes").uncheck();
        await expect.poll(shown).toEqual(before);
      }
    });

    it("switches the page between light and dark, and the frame follows", async () => {
      const frame = page.locator("iframe").first().contentFrame();
      const scheme = () => frame.locator(":root").evaluate((root) => getComputedStyle(root).colorScheme);
      try {
        await page.getByLabel("Colour scheme").selectOption("dark");
        await expect.poll(scheme).toBe("dark");
      } finally {
        await page.getByLabel("Colour scheme").selectOption("light");
        await expect.poll(scheme).toBe("light");
      }
    });

    it("shows the page in the host style chosen, and each use's frame follows", async () => {
      const frame = page.locator("iframe").first().contentFrame();
      // Terminal's green phosphor, in the page's pane and in the use's frame.
      const ink = async () => ({
        page: await page.locator(".preview-page").evaluate((pane) => getComputedStyle(pane).color),
        frame: await frame.locator("body").evaluate((body) => getComputedStyle(body).color),
      });
      const before = await ink();
      const menu = page.getByRole("combobox", { name: /Host style/ });
      try {
        await menu.selectOption("terminal");
        await expect.poll(ink).toEqual({ page: "rgb(61, 255, 139)", frame: "rgb(61, 255, 139)" });
      } finally {
        await menu.selectOption("reference");
        await expect.poll(ink).toEqual(before);
      }
    });
  });
});

describe("a pack of an npm package's component", () => {
  const {
    created: { folder },
    port,
  } = WRAPPED;
  served(folder, port);

  it("pins the package, lists its own props that map as params, and says why the rest aren't", () => {
    const manifest = JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as { dependencies: Record<string, string> };
    expect(manifest.dependencies).toEqual({ "react-qr-code": "2.2.0" });
    const wrap = JSON.parse(readFileSync(join(folder, "compmd.wrap.json"), "utf8")) as { kind: string; params: string[]; label?: string };
    expect(wrap).toMatchObject({ kind: "react", label: "title" });
    expect(wrap.params).toEqual(expect.arrayContaining(["value", "bgColor", "fgColor", "level", "title"]));
    expect(wrap.params).not.toContain("size");
    expect(inject("wrapNotes")).toContain("`size` isn't a param: a size in pixels: the component fits its box, which the use sizes");
  });

  it("writes its signature between the generated comments, from the package's types", () => {
    const document = readFileSync(join(folder, "index.comp.md"), "utf8");
    expect(document).toContain("<!-- compmd-pack:generated from react-qr-code 2.2.0's types and compmd.wrap.json;");
    expect(document).toMatch(/```compmd component=qr-code signature\nparams:\n {2}value: string\n/);
    expect(document).toMatch(/\n {2}level: L \| M \| Q \| H\?\n|\n {2}level: L \| M \| H \| Q\?\n/);
    expect(document).toContain("<!-- /compmd-pack:generated -->");
  });

  it("builds into one module, React left to the frames' import map", () => {
    const module = readFileSync(join(folder, "dist/qr-code.js"), "utf8");
    const runtimes = new Set(RUNTIMES.flatMap((runtime) => runtime.imports));
    expect(importsOf(module).filter((specifier) => !runtimes.has(specifier))).toEqual([]);
    expect(importsOf(module)).toContain("react");
  });

  describe.each(BROWSERS)("its test page in %s", (_browser, type, launch) => {
    let browser: Browser;
    let page: Page;
    let errors: string[];

    afterEach(() => {
      expect(outsideOf(browser)).toEqual([]);
    });

    beforeAll(async () => {
      browser = guardOutside(await type.launch({ headless: true, ...launch }));
      ({ page, errors } = await testPage(browser, port, "svg title"));
    });

    afterAll(async () => {
      await browser.close();
    });

    it("draws its demo in the strict sandbox, the fallback as its title", async () => {
      expect(await page.locator("iframe").first().contentFrame().locator("svg title").textContent()).toBe("qr-code, as text");
      expect(await page.evaluate(reported)).toEqual([]);
      expect(errors).toEqual([]);
    });

    it("is in host mode, in the tools' shadow root: its example's Show code works, with the code's bar on its desk", async () => {
      const example = page.locator(".compmd-both").first();
      const code = example.locator("pre");
      const toggle = example.locator(".compmd-code-toggle");
      await expect.poll(() => code.isVisible()).toBe(false);
      try {
        await toggle.click();
        await expect.poll(() => code.isVisible()).toBe(true);
        const desk = await example.locator(".compmd-code-bar").evaluate((bar) => getComputedStyle(bar).backgroundColor);
        expect(desk).not.toBe("rgba(0, 0, 0, 0)");
      } finally {
        if (await code.isVisible()) await toggle.click();
        await expect.poll(() => code.isVisible()).toBe(false);
      }
    });
  });
});

describe("a library pack", () => {
  const { folder } = LIBRARY;

  it("builds into one module, with no chunk, and no import left but the runtimes'", () => {
    expect(readdirSync(join(folder, "dist")).filter((file) => file.endsWith(".js"))).toEqual(["index.js"]);
    const module = readFileSync(join(folder, "dist/index.js"), "utf8");
    expect(importsOf(module)).toEqual(["react"]);
    // The part it loads on demand is in the module, in whichever quotes the minifier writes.
    expect(module).toMatch(/["'`]later["'`]/);
  });

  it("keeps its own version, whatever its library's, and takes its runtimes as peers", () => {
    const manifest = JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as { version: string; peerDependencies?: Record<string, string>; compmd: unknown };
    expect(manifest.version).toBe("0.1.0");
    expect(manifest.peerDependencies).toEqual({ react: "^19.3.0" });
    const template = JSON.parse(readFileSync(join(import.meta.dirname, "../template/library/package.json"), "utf8")) as { compmd: unknown };
    expect(manifest.compmd).toEqual(template.compmd);
  });
});

describe("a pack that shares a library pack", () => {
  it("leaves the library it names in peerDependencies out of its module", () => {
    const { folder } = SHARING;
    expect(readdirSync(join(folder, "dist")).filter((file) => file.endsWith(".js"))).toEqual(["gauge.js"]);
    expect(importsOf(readFileSync(join(folder, "dist/gauge.js"), "utf8"))).toEqual(["@kit/tiny"]);
  });
});
