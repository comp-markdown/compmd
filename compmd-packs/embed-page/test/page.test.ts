// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, the pack permissive with
// `https://compmd.dev` (`compmd.config.json`), in Chrome and WebKit. Every request to compmd.dev is recorded and none goes
// out: the host's page opens each page, which this test stands in for, as the page draws, with none of a player's
// features. On paper each use prints its fallback, the link.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { PLAYER_PAGES, problemsOn, providerFrame, providerFrameCount, settled } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4268;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

/** The demo's pages: each one's label and address, in order. */
const PAGES = [
  ["CompMD's site", "https://compmd.dev/"],
  ["The Author's Guide", "https://compmd.dev/guides/authors/"],
] as const;

/** Any address of compmd.dev's. */
const SITE = /^https:\/\/compmd\.dev\//;

let server: PreviewServer;

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let problems: string[];
  /** Every request to compmd.dev the page made, the pages' frames' included. */
  const site: string[] = [];

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
    const context = await browser.newContext({ colorScheme: "light" });
    await context.route(SITE, (route) => {
      const url = route.request().url();
      site.push(url);
      const known = PAGES.find(([, address]) => address === url);
      return known === undefined ? route.abort() : route.fulfill({ contentType: "text/html", body: `<!doctype html><title>${known[0]}</title><p id="page">${known[0]}</p>` });
    });
    page = await context.newPage();
    problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    await settled(page);
  });

  afterAll(async () => {
    await browser.close();
  });

  /** Where the provider's pages are, which the host's page frames through its player page. */
  const PROVIDER = "https://compmd.dev/";

  it("opens each page as the page draws, with no reader's click and none of a player's features", async () => {
    await expect.poll(() => providerFrameCount(page, PROVIDER)).toBe(PAGES.length);
    for (const [n, [label, address]] of PAGES.entries()) {
      const frame = providerFrame(page, n, PROVIDER);
      expect(await frame.getAttribute("src")).toBe(address);
      expect(await frame.getAttribute("allow")).toBe("");
      expect(await frame.contentFrame().locator("#page").textContent()).toBe(label);
    }
    await expect.poll(() => [...site].sort()).toEqual(PAGES.map(([, address]) => address).sort());
    expect(problems).toEqual([]);
  });

  it("has the box's controls, and shows the open page over the window with Expand, back with Escape", async () => {
    const [[first]] = PAGES;
    const frame = providerFrame(page, 0, PROVIDER);
    const before = await frame.boundingBox();
    await page.getByRole("button", { name: `Expand ${first}` }).click();
    await expect.poll(async () => (await frame.boundingBox())?.width ?? 0).toBeGreaterThan(before?.width ?? 0);
    // A window wider than 4:3 fits the page to its height, at its ratio, where it stays: as wide as the window's height
    // allows, so how much wider than in the page depends on the window.
    const ratio = async () => {
      const box = await frame.boundingBox();
      return box === null ? 0 : Math.round((box.width / box.height) * 100) / 100;
    };
    await expect.poll(ratio).toBe(1.33);
    await page.keyboard.press("Escape");
    await expect.poll(async () => Math.round((await frame.boundingBox())?.width ?? 0)).toBe(Math.round(before?.width ?? 0));
    expect(await page.getByRole("button", { name: `Zoom in on ${first}` }).count()).toBe(1);
  });

  it("prints each use's fallback, the link, never the facade or the page", async () => {
    const printing = () => page.evaluate(() => matchMedia("print").matches);
    try {
      await page.emulateMedia({ media: "print" });
      await expect.poll(printing).toBe(true);
      for (const [label] of PAGES) await expect.poll(() => page.getByRole("link", { name: label }).isVisible()).toBe(true);
      expect(await page.locator(PLAYER_PAGES).first().isVisible()).toBe(false);
    } finally {
      await page.emulateMedia({ media: "screen" });
      await expect.poll(printing).toBe(false);
    }
  });
});
