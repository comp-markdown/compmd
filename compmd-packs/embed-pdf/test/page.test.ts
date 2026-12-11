// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, each use in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. The card shows the PDF's details
// and pdf.js draws its first page in the preview, its parser in the page as the frame allows no worker, with nothing
// refused; Expand shows the card over the window, the host's page's box for the use; Open opens the PDF at its own address in a new tab, and Download saves it, both
// by the host's page; the missing PDF shows the fallback, the link, and is reported as W133; and on paper the card
// prints with its first page, without the buttons.
import { join } from "node:path";
import { previewPack, readPack } from "@compmd/pack";
import { problemsOn, reported, settled } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4262;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

const PROGRAMME = "The regatta's programme";

/** `PREVIEW_HEIGHT` in `src/embed-pdf.ts`: the preview's height until it is expanded. */
const PREVIEW_HEIGHT = 320;

let server: PreviewServer;

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The card labelled `label`. */
const card = (label: string) => `.embed-pdf[aria-label="${label}"]`;

/**
 * The frame whose content matches `selector`, once there is one. A plain loop rather than `expect.poll`, which runs
 * only in a test: `beforeAll` waits with it for the page's card.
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
const inked = (frame: Frame, selector: string) =>
  frame.locator(selector).evaluate((canvas: HTMLCanvasElement) => {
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

  // One page, loaded once and the card drawn: a test that changes it (Expand, print) puts it back, and waits until it
  // is, even when it fails.
  beforeAll(async () => {
    browser = await type.launch({ headless: true, ...options });
    page = await browser.newPage({ colorScheme: "light", acceptDownloads: true });
    problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    await settled(page);
    programme = await frameWith(page, card(PROGRAMME));
  });

  afterAll(async () => {
    await browser.close();
  });

  const preview = () => programme.locator(`${card(PROGRAMME)} .embed-pdf-preview`);

  it("shows the PDF's details and draws its first page, with nothing refused, and reports the missing one", async () => {
    expect(await programme.locator(`${card(PROGRAMME)} .embed-pdf-details`).textContent()).toMatch(/^programme\.pdf · PDF · 2 pages · [\d.]+ kB$/);
    expect(await inked(programme, `${card(PROGRAMME)} .embed-pdf-page >> nth=0`)).toBeGreaterThan(20);
    await expect.poll(() => page.evaluate(reported), { timeout: 4_000 }).toEqual([expect.stringMatching(/^W133 /)]);
    // The missing minutes are the browser's only complaint: their 404.
    expect(problems.filter((problem) => !problem.includes("404 (Not Found)"))).toEqual([]);
  });

  it("draws the second page once the reader scrolls to it", async () => {
    const second = `${card(PROGRAMME)} .embed-pdf-page >> nth=1`;
    await preview().evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    await expect.poll(() => inked(programme, second), { timeout: 4_000 }).toBeGreaterThan(20);
  });

  it("shows the card over the window on Expand, its text the same size and its preview filling the window, and back", async () => {
    const height = () => preview().evaluate((element) => element.getBoundingClientRect().height);
    const nameHeight = () => programme.locator(`${card(PROGRAMME)} .embed-pdf-name`).evaluate((element) => element.getBoundingClientRect().height);
    /** The size of the frame the card is in, in the host's page. */
    const frameSize = () => page.locator("iframe").first().evaluate((element) => [Math.round(element.getBoundingClientRect().width), Math.round(element.getBoundingClientRect().height)]);
    const window = page.viewportSize() ?? { width: 0, height: 0 };
    const name = await nameHeight();
    // The card as drawn, marked: over the window it is the same card, not drawn again, so the reader's focus stays.
    await programme.locator(card(PROGRAMME)).evaluate((element) => {
      element.setAttribute("data-seen", "");
    });
    try {
      await programme.getByRole("button", { name: "Expand the preview" }).click();
      await expect.poll(frameSize).toEqual([window.width, window.height]);
      await expect.poll(height).toBeGreaterThan(window.height - 200);
      expect(await nameHeight()).toBe(name);
      expect(await programme.getByRole("button", { name: "Collapse the preview" }).getAttribute("aria-expanded")).toBe("true");
      expect(await programme.locator(`${card(PROGRAMME)}[data-seen]`).count()).toBe(1);
    } finally {
      const collapse = programme.getByRole("button", { name: "Collapse the preview" });
      // Chrome sends a click to a frame by where the host's page last painted it: two of its animation frames, and the
      // frame's new place is painted.
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      if ((await collapse.count()) > 0) await collapse.click();
      await expect.poll(height).toBe(PREVIEW_HEIGHT);
      await expect.poll(async () => (await frameSize())[1] ?? 0).toBeLessThan(window.height);
    }
  });

  // What the host's page asks the browser to open, not the tab: a headless browser has no PDF viewer, and may make
  // the tab a download instead.
  it("opens the PDF at its own address in a new tab on Open", async () => {
    await page.evaluate(() => {
      const opened: string[] = [];
      Object.assign(window, { opened, openBefore: window.open.bind(window) });
      window.open = (url) => {
        opened.push(String(url));
        return null;
      };
    });
    try {
      await programme.getByRole("button", { name: "Open programme.pdf" }).click();
      await expect.poll(() => page.evaluate(() => (window as unknown as { opened: string[] }).opened), { timeout: 4_000 }).toEqual([`http://localhost:${String(PORT)}/files/programme.pdf`]);
    } finally {
      await page.evaluate(() => {
        window.open = (window as unknown as { openBefore: typeof window.open }).openBefore;
      });
    }
  });

  it("saves the PDF on Download", async () => {
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 4_000 }), programme.getByRole("button", { name: "Download programme.pdf" }).click()]);
    expect(download.suggestedFilename()).toBe("programme.pdf");
  });

  it("shows the fallback, the link, in the page, for the PDF that isn't there", async () => {
    await expect.poll(() => page.getByRole("link", { name: "The November minutes" }).isVisible(), { timeout: 4_000 }).toBe(true);
  });

  it("prints the card with its first page, without the buttons", async () => {
    const printing = () => page.evaluate(() => matchMedia("print").matches);
    const pages = programme.locator(`${card(PROGRAMME)} .embed-pdf-page`);
    try {
      await page.emulateMedia({ media: "print" });
      await expect.poll(printing).toBe(true);
      expect(await pages.nth(0).isVisible()).toBe(true);
      expect(await pages.nth(1).isVisible()).toBe(false);
      expect(await programme.locator(`${card(PROGRAMME)} .embed-pdf-buttons`).isVisible()).toBe(false);
    } finally {
      await page.emulateMedia({ media: "screen" });
      await expect.poll(printing).toBe(false);
    }
  });
});
