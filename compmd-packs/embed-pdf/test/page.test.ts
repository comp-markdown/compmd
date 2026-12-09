// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, each use in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. pdf.js draws the PDF's pages in
// the frame, its parser in the page as the frame allows no worker, with nothing refused; Next and Previous turn the
// pages; `page` opens at another; the missing PDF shows the fallback, the link, and is reported as W133; and on paper
// the page prints without the bar.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4262;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

const PROGRAMME = "The regatta's programme";
const ENTRIES = "How to enter the regatta";

let server: ViteDevServer;

beforeAll(async () => {
  server = await servePack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The viewer labelled `label`. */
const viewer = (label: string) => `.embed-pdf[aria-label="${label}"]`;

/**
 * The frame whose content matches `selector`, once there is one. A plain loop rather than `expect.poll`, which runs
 * only in a test: `beforeAll` waits with it for the page's viewers.
 */
async function frameWith(page: Page, selector: string): Promise<Frame> {
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    for (const frame of page.frames().filter((frame) => frame !== page.mainFrame())) if ((await frame.locator(selector).count().catch(() => 0)) > 0) return frame;
    await page.waitForTimeout(50);
  }
  throw new Error(`No frame has ${selector} after 8 s`);
}

/** How many of the canvas's pixels, sampled across it, aren't white: ink on the page. */
const inked = (frame: Frame, label: string) =>
  frame.locator(`${viewer(label)} canvas`).evaluate((canvas: HTMLCanvasElement) => {
    const context = canvas.getContext("2d");
    if (context === null) return 0;
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let count = 0;
    for (let index = 0; index < data.length; index += 4 * 97) if ((data[index] ?? 255) < 200) count += 1;
    return count;
  });

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let problems: string[];
  let programme: Frame;

  // One page, loaded once and every viewer drawn: a test that changes it (a page turned, print) puts it back, and
  // waits until it is, even when it fails.
  beforeAll(async () => {
    browser = await type.launch({ headless: true, ...options });
    page = await browser.newPage({ colorScheme: "light" });
    problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    programme = await frameWith(page, viewer(PROGRAMME));
    await frameWith(page, viewer(ENTRIES));
  });

  afterAll(async () => {
    await browser.close();
  });

  it("draws the PDF's first page, with ink on it, with nothing refused, and reports the missing one", async () => {
    expect(await programme.locator(`${viewer(PROGRAMME)} .embed-pdf-count`).textContent()).toBe("Page 1 of 2");
    expect(await inked(programme, PROGRAMME)).toBeGreaterThan(20);
    await expect.poll(() => page.evaluate(reported), { timeout: 4_000 }).toEqual([expect.stringMatching(/^W133 /)]);
    // The missing minutes are the browser's only complaint: their 404.
    expect(problems.filter((problem) => !problem.includes("404 (Not Found)"))).toEqual([]);
  });

  it("turns the pages with Next and Previous", async () => {
    const count = programme.locator(`${viewer(PROGRAMME)} .embed-pdf-count`);
    try {
      await programme.getByRole("button", { name: "Next page" }).click();
      await expect.poll(() => count.textContent()).toBe("Page 2 of 2");
      expect(await programme.getByRole("button", { name: "Next page" }).isDisabled()).toBe(true);
    } finally {
      await programme.getByRole("button", { name: "Previous page" }).click();
      await expect.poll(() => count.textContent()).toBe("Page 1 of 2");
    }
  });

  it("opens at the page `page` names", async () => {
    const entries = await frameWith(page, viewer(ENTRIES));
    expect(await entries.locator(`${viewer(ENTRIES)} .embed-pdf-count`).textContent()).toBe("Page 2 of 2");
  });

  it("shows the fallback, the link, in the page, for the PDF that isn't there", async () => {
    await expect.poll(() => page.getByRole("link", { name: "The November minutes" }).isVisible(), { timeout: 4_000 }).toBe(true);
  });

  it("prints the page without the bar", async () => {
    const printing = () => page.evaluate(() => matchMedia("print").matches);
    try {
      await page.emulateMedia({ media: "print" });
      await expect.poll(printing).toBe(true);
      expect(await programme.locator(`${viewer(PROGRAMME)} canvas`).isVisible()).toBe(true);
      expect(await programme.locator(`${viewer(PROGRAMME)} .embed-pdf-bar`).isVisible()).toBe(false);
    } finally {
      await page.emulateMedia({ media: "screen" });
      await expect.poll(printing).toBe(false);
    }
  });
});
