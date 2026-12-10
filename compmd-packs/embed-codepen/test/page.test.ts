// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, the pack permissive
// with CodePen's origin (`compmd.config.json`), in Chrome and WebKit. Every request to CodePen is recorded and none
// goes out: nothing reaches CodePen before the reader's click on Run, and that click opens the pen's embed, a page this
// test stands in for, from the host's page. On paper each use prints its fallback, the link.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { problemsOn } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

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

/** The Run button of the pen labelled `label`. */
const run = (label: string) => `button[aria-label="Run: ${label}, CodePen"]`;

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let problems: string[];
  /** Every request to CodePen the page made, the embed's frame's included. */
  const codepen: string[] = [];

  beforeAll(async () => {
    browser = await type.launch({ headless: true, ...options });
    const context = await browser.newContext({ colorScheme: "light" });
    await context.route(CODEPEN, (route) => {
      codepen.push(route.request().url());
      return route.request().url() === EMBED ? route.fulfill({ contentType: "text/html", body: '<!doctype html><title>Pen</title><p id="pen">The pen</p>' }) : route.abort();
    });
    page = await context.newPage();
    problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    for (const label of LABELS) await frameWith(page, run(label));
  });

  afterAll(async () => {
    await browser.close();
  });

  const embeds = (page: Page) => page.locator('iframe[src^="https://codepen.io/"]');

  it("shows each facade at CodePen's default height", async () => {
    const heights = () => Promise.all([0, 1].map(async (n) => Math.round((await page.locator("iframe").nth(n).boundingBox())?.height ?? 0)));
    await expect.poll(heights).toEqual([300, 300]);
  });

  it("reaches nothing of CodePen's before the reader's click, and opens the pen on it", async () => {
    await page.waitForTimeout(500);
    expect(codepen).toEqual([]);
    expect(await embeds(page).count()).toBe(0);
    const [first = ""] = LABELS;
    await (await frameWith(page, run(first))).locator(run(first)).click();
    await expect.poll(() => embeds(page).count()).toBe(1);
    const embed = embeds(page).first();
    expect(await embed.getAttribute("src")).toBe(EMBED);
    expect(await embed.getAttribute("allow")).toBe("fullscreen");
    await expect.poll(() => codepen).toEqual([EMBED]);
    expect(await embed.contentFrame().locator("#pen").textContent()).toBe("The pen");
    expect(problems).toEqual([]);
  });

  it("prints each use's fallback, the link, never the facade or the pen", async () => {
    const printing = () => page.evaluate(() => matchMedia("print").matches);
    try {
      await page.emulateMedia({ media: "print" });
      await expect.poll(printing).toBe(true);
      for (const label of LABELS) await expect.poll(() => page.getByRole("link", { name: label }).isVisible()).toBe(true);
      expect(await embeds(page).first().isVisible()).toBe(false);
    } finally {
      await page.emulateMedia({ media: "screen" });
      await expect.poll(printing).toBe(false);
    }
  });
});
