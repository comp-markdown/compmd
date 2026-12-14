// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, each use in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. Each card shows its file's details,
// which the host gives without the file's contents, with nothing refused; Download offers the reader the file, saved
// by the host's page from where it is; the missing file shows the fallback, the link, and is reported as W133; and on
// paper the card prints without its button.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { clickIn, problemsOn, reported, settled } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4261;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

const TITLES = ["The club's budget, as a spreadsheet", "The committee's minutes, 3 November", "The budget"];

let server: PreviewServer;

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The card titled `title`. */
const card = (title: string) => `.embed-file:has(.embed-file-name:text-is("${title}"))`;

/**
 * The frame whose content matches `selector`, once there is one. A plain loop rather than `expect.poll`, which runs
 * only in a test: `beforeAll` waits with it for the page's cards.
 */
async function frameWith(page: Page, selector: string): Promise<Frame> {
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    for (const frame of page.frames().filter((frame) => frame !== page.mainFrame())) if ((await frame.locator(selector).count().catch(() => 0)) > 0) return frame;
    await page.waitForTimeout(50);
  }
  throw new Error(`No frame has ${selector} after 8 s`);
}

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let problems: string[];

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  // One page, loaded once and every card drawn: a test that changes it (print) puts it back, and waits until it is,
  // even when it fails.
  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
    page = await browser.newPage({ colorScheme: "light", acceptDownloads: true });
    problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    await settled(page);
    for (const title of TITLES) await frameWith(page, card(title));
  });

  afterAll(async () => {
    await browser.close();
  });

  it("shows each file's name, kind and size, with nothing refused, and reports the missing one", async () => {
    const frame = await frameWith(page, card(TITLES[0] ?? ""));
    expect(await frame.locator(`${card(TITLES[0] ?? "")} .embed-file-details`).textContent()).toMatch(/^budget\.csv · Spreadsheet · \d+ bytes$/);
    const minutes = await frameWith(page, card(TITLES[1] ?? ""));
    expect(await minutes.locator(`${card(TITLES[1] ?? "")} .embed-file-details`).textContent()).toMatch(/^minutes\.txt · Text · \d+ bytes$/);
    await expect.poll(() => page.evaluate(reported), { timeout: 4_000 }).toEqual([expect.stringMatching(/^W133 /)]);
    // The missing programme is the browser's only complaint: its 404.
    expect(problems.filter((problem) => !problem.includes("404 (Not Found)"))).toEqual([]);
  });

  it("shows no size for a file its server compresses, as GitHub Pages does text files, whose length isn't the file's", async () => {
    const compressed = await browser.newPage({ colorScheme: "light" });
    try {
      await compressed.route("**/minutes.txt", async (route) => {
        if (route.request().method() !== "HEAD") {
          await route.continue();
          return;
        }
        const response = await route.fetch();
        await route.fulfill({ response, headers: { ...response.headers(), "content-encoding": "gzip", "content-length": "12" } });
      });
      await compressed.goto(`http://localhost:${String(PORT)}/`);
      await settled(compressed);
      const minutes = await frameWith(compressed, card(TITLES[1] ?? ""));
      expect(await minutes.locator(`${card(TITLES[1] ?? "")} .embed-file-details`).textContent()).toBe("minutes.txt · Text");
    } finally {
      await compressed.close();
    }
  });

  it("offers the reader the file when they press Download", async () => {
    const frame = await frameWith(page, card(TITLES[0] ?? ""));
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 4_000 }), clickIn(frame.locator(`${card(TITLES[0] ?? "")} button`))]);
    expect(download.suggestedFilename()).toBe("budget.csv");
  });

  it("shows the fallback, the link, in the page, for the file that isn't there", async () => {
    await expect.poll(() => page.getByRole("link", { name: "The regatta's programme" }).isVisible(), { timeout: 4_000 }).toBe(true);
  });

  it("prints the card without its button", async () => {
    const frame = await frameWith(page, card(TITLES[0] ?? ""));
    const printing = () => page.evaluate(() => matchMedia("print").matches);
    try {
      await page.emulateMedia({ media: "print" });
      await expect.poll(printing).toBe(true);
      expect(await frame.locator(`${card(TITLES[0] ?? "")} .embed-file-details`).isVisible()).toBe(true);
      expect(await frame.locator(`${card(TITLES[0] ?? "")} button`).isVisible()).toBe(false);
    } finally {
      await page.emulateMedia({ media: "screen" });
      await expect.poll(printing).toBe(false);
    }
  });
});
