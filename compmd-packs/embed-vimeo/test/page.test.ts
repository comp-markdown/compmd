// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, the pack permissive
// with Vimeo's player's origin (`compmd.config.json`), in Chrome and WebKit. Every request to Vimeo is recorded and none
// goes out: nothing reaches Vimeo before the reader's click on Play, and that click opens the player, a page this test
// stands in for, from the host's page, without autoplay. On paper each use prints its fallback, the link.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { problemsOn } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4265;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

/** The demo's videos' labels, in order. */
const LABELS = ["Vimeo's own video of its player", "The same video, smaller"];

/** Any address of Vimeo's. */
const VIMEO = /^https:\/\/([^/]+\.)?(vimeo|vimeocdn)\.com\//;

const PLAYER = "https://player.vimeo.com/video/76979871?dnt=1";

let server: ViteDevServer;

beforeAll(async () => {
  server = await servePack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The frame whose content matches `selector`, once there is one. */
async function frameWith(page: Page, selector: string): Promise<Frame> {
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    for (const frame of page.frames().filter((frame) => frame !== page.mainFrame())) if ((await frame.locator(selector).count().catch(() => 0)) > 0) return frame;
    await page.waitForTimeout(50);
  }
  throw new Error(`No frame has ${selector} after 8 s`);
}

/** The Play button of the video labelled `label`. */
const play = (label: string) => `button[aria-label="Play: ${label}, Vimeo"]`;

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let problems: string[];
  /** Every request to Vimeo the page made, the player's frame's included. */
  const vimeo: string[] = [];

  beforeAll(async () => {
    browser = await type.launch({ headless: true, ...options });
    const context = await browser.newContext({ colorScheme: "light" });
    await context.route(VIMEO, (route) => {
      vimeo.push(route.request().url());
      return route.request().url() === PLAYER ? route.fulfill({ contentType: "text/html", body: '<!doctype html><title>Player</title><p id="player">The player</p>' }) : route.abort();
    });
    page = await context.newPage();
    problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    for (const label of LABELS) await frameWith(page, play(label));
  });

  afterAll(async () => {
    await browser.close();
  });

  const players = (page: Page) => page.locator('iframe[src^="https://player.vimeo.com/"]');

  it("shows each facade whole, at the player's 16:9", async () => {
    const ratio = async (n: number) => {
      const box = await page.locator("iframe").nth(n).boundingBox();
      return (box?.width ?? 0) / (box?.height || 1);
    };
    for (const n of [0, 1]) await expect.poll(() => ratio(n)).toBeCloseTo(16 / 9, 1);
  });

  it("reaches nothing of Vimeo's before the reader's click, and opens the player on it, without autoplay", async () => {
    await page.waitForTimeout(500);
    expect(vimeo).toEqual([]);
    expect(await players(page).count()).toBe(0);
    const [first = ""] = LABELS;
    await (await frameWith(page, play(first))).locator(play(first)).click();
    await expect.poll(() => players(page).count()).toBe(1);
    const player = players(page).first();
    expect(await player.getAttribute("src")).toBe(PLAYER);
    expect(await player.getAttribute("allow")).not.toMatch(/autoplay/);
    await expect.poll(() => vimeo).toEqual([PLAYER]);
    expect(await player.contentFrame().locator("#player").textContent()).toBe("The player");
    expect(problems).toEqual([]);
  });

  it("prints each use's fallback, the link, never the facade or the player", async () => {
    const printing = () => page.evaluate(() => matchMedia("print").matches);
    try {
      await page.emulateMedia({ media: "print" });
      await expect.poll(printing).toBe(true);
      for (const label of LABELS) await expect.poll(() => page.getByRole("link", { name: label }).isVisible()).toBe(true);
      expect(await players(page).first().isVisible()).toBe(false);
    } finally {
      await page.emulateMedia({ media: "screen" });
      await expect.poll(printing).toBe(false);
    }
  });
});
