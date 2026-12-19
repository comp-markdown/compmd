// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, each use in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. The test page saves the uses' state
// files in its memory, so its uses are in `edit`. Excalidraw draws the garden plan with nothing refused and nothing
// fetched from another site; a stroke in the new drawing saves its file, which reads back as the drawing; the drawing
// that is done shows without Excalidraw's tools and saves nothing; and Expand shows a drawing over the window.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { clickIn, problemsOn, reported, savedFiles, settled } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4263;
const POLL = { timeout: 4_000 };

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

const GARDEN = "Garden plan: the beds, the shed and the path";
const NEXT_YEAR = "Next year's plan, still to draw";
const AGREED = "The plan we agreed on, 3 December";

/** W110 on each use, while the processor implements the spec's 1.1. CMD-806 removes it with the revision 1.2. */
const WRITTEN_FOR_1_2 = "`@comp-markdown/excalidraw@1.0.0` is written for CompMD 1.2; this processor implements 1.1";

/** Chrome's line for Excalidraw's `unload` listener, which it no longer allows in a frame. */
const UNLOAD_REFUSED = "Permissions policy violation: unload is not allowed in this document.";

let server: PreviewServer;

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The drawing labelled `label`. */
const drawing = (label: string) => `.compmd-excalidraw[aria-label="${label}"]`;

/**
 * The frame whose content matches `selector`, once there is one. A plain loop rather than `expect.poll`, which runs
 * only in a test: `beforeAll` waits with it for the drawings.
 */
async function frameWith(page: Page, selector: string): Promise<Frame> {
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    for (const frame of page.frames().filter((frame) => frame !== page.mainFrame())) if ((await frame.locator(selector).count().catch(() => 0)) > 0) return frame;
    await page.waitForTimeout(50);
  }
  throw new Error(`No frame has ${selector} after 8 s`);
}

/** The elements of a saved drawing's file that aren't deleted, by their type. */
function typesIn(text: string | undefined): string[] {
  if (text === undefined) return [];
  const { elements } = JSON.parse(text) as { elements: { type: string; isDeleted?: boolean }[] };
  return elements.filter((element) => element.isDeleted !== true).map((element) => element.type);
}

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let problems: string[];
  /**
   * The addresses the page asked for that weren't there. A set: the host's page asks again for a file it didn't get,
   * each time a use asks (`HostFiles.answer`), as the file may be there by then.
   */
  const missing = new Set<string>();
  let garden: Frame;
  let nextYear: Frame;
  let agreed: Frame;

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
    page = await browser.newPage({ colorScheme: "light", viewport: { width: 1100, height: 900 } });
    problems = problemsOn(page);
    page.on("response", (response) => {
      if (response.status() === 404) missing.add(response.url());
    });
    await page.goto(`http://localhost:${String(PORT)}/`);
    await settled(page);
    garden = await frameWith(page, `${drawing(GARDEN)} canvas`);
    nextYear = await frameWith(page, `${drawing(NEXT_YEAR)} canvas`);
    agreed = await frameWith(page, `${drawing(AGREED)} canvas`);
  });

  afterAll(async () => {
    await browser.close();
  });

  it("draws each drawing with Excalidraw, with nothing refused and nothing reported, the new one's missing file too", async () => {
    await expect.poll(() => garden.locator(`${drawing(GARDEN)} [data-testid="toolbar-rectangle"]`).count(), POLL).toBe(1);
    // Until the spec's revision 1.2 is cut (CMD-806), the processor implements 1.1 and warns on each use.
    expect((await page.evaluate(reported)).filter((line) => !line.endsWith(WRITTEN_FOR_1_2))).toEqual([]);
    // The new drawing's file, not there yet, is a 404. Excalidraw listens for `unload`, which Chrome no longer allows
    // in the frame: it says so and never calls the listener, which only resets the keys held down.
    expect([...missing]).toEqual([`http://localhost:${String(PORT)}/files/next-year.excalidraw`]);
    expect(problems.filter((problem) => !problem.includes("404 (Not Found)") && !problem.includes(UNLOAD_REFUSED))).toEqual([]);
  });

  it("draws the drawing's text and Excalidraw's own in their fonts, bundled, with no font refused", async () => {
    const loaded = () => garden.evaluate(() => [...document.fonts].filter((face) => face.status === "loaded").map((face) => face.family).sort());
    await expect.poll(async () => [...new Set(await loaded())], POLL).toEqual(expect.arrayContaining(["Assistant", "Virgil"]));
    expect(problems.filter((line) => /font/i.test(line))).toEqual([]);
  });

  it("saves the new drawing's file once the reader draws in it, and the file reads back as the drawing", async () => {
    // The tool's radio input is hidden under its label, the button the reader clicks.
    await clickIn(nextYear.locator(`${drawing(NEXT_YEAR)} label`, { has: nextYear.locator('[data-testid="toolbar-rectangle"]') }));
    const canvas = nextYear.locator(`${drawing(NEXT_YEAR)} canvas.interactive`);
    const box = await canvas.boundingBox();
    if (box === null) throw new Error("The new drawing's canvas has no box");
    // In the right half: the tool's shape panel covers the canvas's top left once the tool is picked.
    const start = { x: box.width * 0.55, y: box.height * 0.3 };
    expect(await canvas.evaluate((element, point) => document.elementFromPoint(point.x, point.y) === element, start)).toBe(true);
    await page.mouse.move(box.x + start.x, box.y + start.y);
    await page.mouse.down();
    await page.mouse.move(box.x + start.x + 160, box.y + start.y + 80, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => typesIn((await page.evaluate(savedFiles))["./files/next-year.excalidraw"]), POLL).toEqual(["rectangle"]);
    expect(Object.keys(await page.evaluate(savedFiles))).toEqual(["./files/next-year.excalidraw"]);
  });

  it("shows the drawing that is done without Excalidraw's tools, and saves nothing for it", async () => {
    expect(await agreed.locator(`${drawing(AGREED)} [data-testid="toolbar-rectangle"]`).count()).toBe(0);
    await clickIn(agreed.locator(`${drawing(AGREED)} canvas.interactive`));
    await page.keyboard.press("Delete");
    expect(await page.evaluate(savedFiles)).not.toHaveProperty(["./files/garden-plan.excalidraw"]);
  });

  it("shows a drawing over the window on the box's Expand, and back", async () => {
    const window = page.viewportSize() ?? { width: 0, height: 0 };
    // The box's Expand shows the whole box over the window, its border and padding around the frame.
    const boxHeight = () => page.locator("iframe").first().evaluate((element) => Math.round(element.closest(".compmd-component")?.getBoundingClientRect().height ?? 0));
    const expand = page.getByRole("button", { name: `Expand ${GARDEN}` });
    try {
      await clickIn(expand);
      await expect.poll(boxHeight, POLL).toBe(window.height);
      await expect.poll(() => garden.locator(`${drawing(GARDEN)} canvas.interactive`).evaluate((element) => element.getBoundingClientRect().height), POLL).toBeGreaterThan(window.height - 50);
    } finally {
      const close = page.getByRole("button", { name: `Close ${GARDEN}` });
      if ((await close.count()) > 0) await clickIn(close);
      await expect.poll(boxHeight, POLL).toBeLessThan(window.height);
    }
  });
});
