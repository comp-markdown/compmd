// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, the pack permissive
// with CodePen's origin (`compmd.config.json`), in Chrome and WebKit. Every request to CodePen is recorded and none
// goes out: the host's page opens each pen's embed, a page this test stands in for, as the page draws. On paper each
// use prints its fallback, the link.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { PLAYER_PAGES, problemsOn, providerFrame, providerFrameCount, settled } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4267;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

/** The demo's labels, in order. */
const LABELS = ["Walkers, by Louis Hoebregts", "The same pen, from its full page"];

/** Any address of CodePen's. */
const CODEPEN = /^https:\/\/([^/]+\.)?(codepen|cdpn)\.io\//;

const EMBED = "https://codepen.io/Mamboleoo/embed/XWJPxpZ?default-tab=result";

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
  /** Every request to CodePen the page made, the embed's frame's included. */
  const codepen: string[] = [];

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
    const context = await browser.newContext({ colorScheme: "light" });
    await context.route(CODEPEN, (route) => {
      codepen.push(route.request().url());
      return route.request().url() === EMBED ? route.fulfill({ contentType: "text/html", body: '<!doctype html><title>Pen</title><p id="pen">The pen</p>' }) : route.abort();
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
  const PROVIDER = "https://codepen.io/";

  it("opens each pen as the page draws, with no reader's click", async () => {
    await expect.poll(() => providerFrameCount(page, PROVIDER)).toBe(LABELS.length);
    const embed = providerFrame(page, 0, PROVIDER);
    expect(await embed.getAttribute("src")).toBe(EMBED);
    expect(await embed.getAttribute("allow")).toBe("fullscreen");
    await expect.poll(() => codepen).toEqual([EMBED, EMBED]);
    expect(await embed.contentFrame().locator("#pen").textContent()).toBe("The pen");
    expect(problems).toEqual([]);
  });

  it("shows each pen at CodePen's default height", async () => {
    const heights = () => Promise.all([0, 1].map(async (n) => Math.round((await providerFrame(page, n, PROVIDER).boundingBox())?.height ?? 0)));
    await expect.poll(heights).toEqual([300, 300]);
  });

  it("has the box's controls, and shows the open pen over the window with Expand, back with Escape", async () => {
    const [first = ""] = LABELS;
    const embed = providerFrame(page, 0, PROVIDER);
    const before = await embed.boundingBox();
    await page.getByRole("button", { name: `Expand ${first}` }).click();
    await expect.poll(async () => (await embed.boundingBox())?.height ?? 0).toBeGreaterThan((before?.height ?? 0) * 1.5);
    await page.keyboard.press("Escape");
    await expect.poll(async () => Math.round((await embed.boundingBox())?.height ?? 0)).toBe(Math.round(before?.height ?? 0));
    expect(await page.getByRole("button", { name: `Zoom in on ${first}` }).count()).toBe(1);
  });

  it("prints each use's fallback, the link, never the facade or the pen", async () => {
    const printing = () => page.evaluate(() => matchMedia("print").matches);
    try {
      await page.emulateMedia({ media: "print" });
      await expect.poll(printing).toBe(true);
      for (const label of LABELS) await expect.poll(() => page.getByRole("link", { name: label }).isVisible()).toBe(true);
      expect(await page.locator(PLAYER_PAGES).first().isVisible()).toBe(false);
    } finally {
      await page.emulateMedia({ media: "screen" });
      await expect.poll(printing).toBe(false);
    }
  });
});
