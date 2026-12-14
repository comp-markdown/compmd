// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, each use in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. Both images come from the files the
// host's page gives, with nothing refused; the divider starts where `start` says and moves with the arrow keys; the
// missing file shows the fallback in the page and is reported as W133; and on paper the two print side by side.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { problemsOn, reported, settled } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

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

let server: PreviewServer;

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT });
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

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  // One page, loaded once and every comparison drawn: a test that changes it (print) puts it back, and waits until it
  // is, even when it fails.
  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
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

  it("drags the divider from anywhere on the picture to its edge, with its grip showing", async () => {
    const frame = await frameWith(page, comparison(LABELS.halfway));
    const picture = frame.locator(comparison(LABELS.halfway));
    const handle = frame.locator(`${comparison(LABELS.halfway)} input[type=range]`);
    try {
      expect(await frame.locator(`${comparison(LABELS.halfway)} .before-after-grip`).isVisible()).toBe(true);
      // The frame in its box for good, then the pointer moved until the picture's own frame sees it: Chrome routes a
      // press into a frame by where it last presented it (`clickIn`'s reason), and a drag has no `clickIn`.
      await settled(page);
      const box = await picture.boundingBox();
      if (box === null) throw new Error("the picture isn't laid out");
      const y = box.y + box.height / 2;
      // Where the divider is, in percent: within a pixel of where the pointer is, which the page rounds.
      const divider = async () => Number(/([\d.]+)%\)$/.exec(await clipOf(LABELS.halfway))?.[1]);
      // Chrome passes input to a frame of another origin on, so each check waits for the last move to land.
      const near = (percent: number) => async () => Math.abs((await divider()) - percent) < 0.5;
      const over = async () => {
        await page.mouse.move(box.x + box.width * 0.1, y);
        return picture.evaluate((element) => element.matches(":hover"));
      };
      await expect.poll(over, { timeout: 4_000 }).toBe(true);
      await page.mouse.down();
      await expect.poll(near(10)).toBe(true);
      await page.mouse.move(box.x + box.width * 0.4, y, { steps: 4 });
      await expect.poll(near(40)).toBe(true);
      // To the right edge, still pressed. (Past it the pointer leaves the frame, which Chrome stops telling of moves, so
      // the divider stays where the pointer left, as near the edge as the reader's last move inside.)
      // Two pixels in: Chrome rounds a pointer to whole pixels, and the frame's last one is its edge.
      await page.mouse.move(box.x + box.width - 2, y, { steps: 4 });
      await expect.poll(async () => (await divider()) > 99.5).toBe(true);
      await page.mouse.up();
      // Released, the pointer no longer moves it. The range has the focus from the press: a key after the move takes the
      // divider one step left of where the move left it (the range's value, whole percent): 99 if it stayed, 49 had the
      // move taken it.
      await page.mouse.move(box.x + box.width * 0.5, y, { steps: 2 });
      await page.keyboard.press("ArrowLeft");
      await expect.poll(near(99)).toBe(true);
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
