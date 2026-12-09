// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, each use in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. Both images come from the files the
// host's page gives, with nothing refused; the divider starts where `start` says and moves with the arrow keys; the
// missing file shows the fallback in the page and is reported as W133; and on paper the two print side by side.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4259;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

const LABELS = {
  halfway: "The harbour wall before the repairs, cracked, and after, rebuilt with a railing",
  mostlyAfter: "The harbour wall, mostly after the repairs",
};

let server: ViteDevServer;

beforeAll(async () => {
  server = await servePack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The comparison labelled `label`, once both its images have decoded. */
const comparison = (label: string) => `[role="group"][aria-label="${label}"]`;

/**
 * The frame whose content matches `selector`, once there is one. A plain loop rather than `expect.poll`, which runs
 * only in a test: `beforeAll` waits with it for the page's comparisons.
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

  // One page, loaded once and every comparison drawn: a test that changes it (print) puts it back, and waits until it
  // is, even when it fails.
  beforeAll(async () => {
    browser = await type.launch({ headless: true, ...options });
    page = await browser.newPage({ colorScheme: "light" });
    problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    for (const label of Object.values(LABELS)) await frameWith(page, comparison(label));
  });

  afterAll(async () => {
    await browser.close();
  });

  /** The after image's clip in the comparison labelled `label`. */
  const clipOf = async (label: string) => (await frameWith(page, comparison(label))).locator(`${comparison(label)} img`).nth(1).evaluate((img) => getComputedStyle(img).clipPath);

  it("shows both images from the host's files, the divider where `start` says, with nothing refused", async () => {
    const frame = await frameWith(page, comparison(LABELS.halfway));
    const sizes = await frame.locator(`${comparison(LABELS.halfway)} img`).evaluateAll((images) => images.map((img) => [(img as HTMLImageElement).naturalWidth, img.getBoundingClientRect().height > 0]));
    expect(sizes).toEqual([[800, true], [800, true]]);
    expect(await clipOf(LABELS.halfway)).toBe("inset(0px 0px 0px 50%)");
    expect(await clipOf(LABELS.mostlyAfter)).toBe("inset(0px 0px 0px 20%)");
    await expect.poll(() => page.evaluate(reported), { timeout: 4_000 }).toEqual([expect.stringMatching(/^W133 /)]);
    // The missing pier's two files are the browser's only complaint: their 404s.
    expect(problems.filter((problem) => !problem.includes("404 (Not Found)"))).toEqual([]);
  });

  it("moves the divider with the arrow keys", async () => {
    const frame = await frameWith(page, comparison(LABELS.halfway));
    const handle = frame.locator(`${comparison(LABELS.halfway)} input[type=range]`);
    try {
      await handle.focus();
      await handle.press("ArrowRight");
      await handle.press("ArrowRight");
      expect(await clipOf(LABELS.halfway)).toBe("inset(0px 0px 0px 52%)");
    } finally {
      await handle.fill("50");
      await handle.dispatchEvent("input");
    }
  });

  it("shows the fallback, in the page, for the file that isn't there", async () => {
    // A use whose files can't all be had never mounts: its fallback stays in the page, with no frame.
    await expect.poll(() => page.getByText("The pier, before and after", { exact: true }).isVisible(), { timeout: 4_000 }).toBe(true);
  });

  it("prints the two images side by side, with no divider", async () => {
    const frame = await frameWith(page, comparison(LABELS.halfway));
    const printing = () => page.evaluate(() => matchMedia("print").matches);
    try {
      await page.emulateMedia({ media: "print" });
      await expect.poll(printing).toBe(true);
      const tops = await frame.locator(`${comparison(LABELS.halfway)} img`).evaluateAll((images) => images.map((img) => Math.round(img.getBoundingClientRect().top)));
      expect(new Set(tops).size).toBe(1);
      expect(await frame.locator(`${comparison(LABELS.halfway)} input`).isVisible()).toBe(false);
    } finally {
      await page.emulateMedia({ media: "screen" });
      await expect.poll(printing).toBe(false);
    }
  });
});
