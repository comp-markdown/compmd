// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, the pack permissive
// with YouTube's player's origin (`compmd.config.json`), in Chrome and WebKit. Every request to Google is recorded and
// none goes out: the host's page opens each player, a page this test stands in for, as the page draws, without
// autoplay. On paper each use prints its fallback, the link.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { PLAYER_PAGES, problemsOn, providerFrame, providerFrameCount, settled } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4263;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

/** The demo's videos' labels, in order. */
const LABELS = ["The video YouTube's player documentation embeds", "The same video, from 0:30"];

/** Any address of Google's, YouTube's among them. */
const GOOGLE = /^https:\/\/([^/]+\.)?(youtube|youtube-nocookie|youtu|ytimg|googlevideo|ggpht|google|gstatic|doubleclick)\.(com|be|net)\//;

const PLAYER = "https://www.youtube-nocookie.com/embed/M7lc1UVf-VE";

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
  /** Every request to Google the page made, the player's frame's included. */
  const google: string[] = [];

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
    const context = await browser.newContext({ colorScheme: "light" });
    await context.route(GOOGLE, (route) => {
      google.push(route.request().url());
      return route.request().url() === PLAYER ? route.fulfill({ contentType: "text/html", body: '<!doctype html><title>Player</title><p id="player">The player</p>' }) : route.abort();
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
  const PROVIDER = "https://www.youtube-nocookie.com/";

  it("opens each video's player as the page draws, with no reader's click, without autoplay", async () => {
    await expect.poll(() => providerFrameCount(page, PROVIDER)).toBe(LABELS.length);
    const player = providerFrame(page, 0, PROVIDER);
    expect(await player.getAttribute("src")).toBe(PLAYER);
    expect(await player.getAttribute("allow")).not.toMatch(/autoplay/);
    expect(await player.getAttribute("allow")).toMatch(/fullscreen/);
    await expect.poll(() => google.toSorted()).toEqual([PLAYER, `${PLAYER}?start=30`]);
    expect(await player.contentFrame().locator("#player").textContent()).toBe("The player");
    expect(problems).toEqual([]);
  });

  it("shows each player whole, at its 16:9", async () => {
    const box = await providerFrame(page, 0, PROVIDER).boundingBox();
    expect(box?.height ?? 0).toBeGreaterThan(100);
    expect(Math.abs((box?.width ?? 0) / (box?.height ?? 1) - 16 / 9)).toBeLessThan(0.02);
  });

  it("has the box's controls, and shows the open player over the window with Expand, back with Escape", async () => {
    const [first = ""] = LABELS;
    const player = providerFrame(page, 0, PROVIDER);
    const before = await player.boundingBox();
    await page.getByRole("button", { name: `Expand ${first}` }).click();
    await expect.poll(async () => (await player.boundingBox())?.width ?? 0).toBeGreaterThan((before?.width ?? 0) * 1.5);
    await page.keyboard.press("Escape");
    await expect.poll(async () => Math.round((await player.boundingBox())?.width ?? 0)).toBe(Math.round(before?.width ?? 0));
    expect(await page.getByRole("button", { name: `Zoom in on ${first}` }).count()).toBe(1);
  });

  it("prints each use's fallback, the link, never the facade or the player", async () => {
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
