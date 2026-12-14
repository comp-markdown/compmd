// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, each rating in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. Every example's stars draw, with
// their label as the text alternative and their value filled; inline ones sit in their sentence; they print as drawn;
// and the browser says nothing went wrong, the strict policy refusing nothing.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4223;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

/** Each example's label, and the stars it fills of how many. */
const RATINGS: [label: string, filled: number, of: number][] = [
  ["Four of five stars", 4, 5],
  ["Three and a half of five", 3.5, 5],
  ["Seven of ten", 7, 10],
  ["two of five", 2, 5],
  ["five of five", 5, 5],
];

let server: PreviewServer;

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

const drawing = (label: string) => `svg[role="img"][aria-label="${label}"]`;

/**
 * The frame that draws the rating labelled `label`, once one does. A plain loop rather than `expect.poll`, which runs
 * only in a test: `beforeAll` waits with it for the page's ratings.
 */
async function frameWith(page: Page, label: string): Promise<Frame> {
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    for (const frame of page.frames()) if ((await frame.locator(drawing(label)).count().catch(() => 0)) > 0) return frame;
    await page.waitForTimeout(50);
  }
  throw new Error(`No frame draws ${label} after 8 s`);
}

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let problems: string[];

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  // One page, loaded once and every rating drawn: a test that changes it (print) puts it back, and waits until it is,
  // even when it fails.
  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
    page = await browser.newPage();
    problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    for (const [label] of RATINGS) await frameWith(page, label);
  });

  afterAll(async () => {
    await browser.close();
  });

  it("draws every example's stars, each labelled, its value filled, with nothing refused or reported", async () => {
    for (const [label, filled, of] of RATINGS) {
      const frame = await frameWith(page, label);
      const stars = frame.locator(drawing(label));
      expect(await stars.locator("g[fill-opacity] path").count(), label).toBe(of);
      expect(Number(await stars.locator("clipPath rect").getAttribute("width")) / 24, label).toBe(filled);
      expect((await stars.boundingBox())?.width ?? 0, label).toBeGreaterThan(0);
    }
    expect(await page.evaluate(reported)).toEqual([]);
    expect(problems).toEqual([]);
  });

  it("sits an inline rating in its sentence, as high as the text around it", async () => {
    await frameWith(page, "two of five");
    const frame = page.locator('iframe[title="rating"]').nth(3);
    const box = await frame.boundingBox();
    const line = await page.locator("p", { hasText: "The cheese was" }).boundingBox();
    expect(box && line && box.y >= line.y - 1 && box.y + box.height <= line.y + line.height + 1).toBe(true);
  });

  it("prints its stars as drawn", async () => {
    const printing = () => page.evaluate(() => matchMedia("print").matches);
    try {
      await page.emulateMedia({ media: "print" });
      await expect.poll(printing).toBe(true);
      const frame = await frameWith(page, "Four of five stars");
      expect((await frame.locator(drawing("Four of five stars")).boundingBox())?.width ?? 0).toBeGreaterThan(0);
    } finally {
      await page.emulateMedia({ media: "screen" });
      await expect.poll(printing).toBe(false);
    }
  });
});
