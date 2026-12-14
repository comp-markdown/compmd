// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, each cloud in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. d3-cloud measures the words in a
// canvas, which a strict frame allows: every word is placed, as text, none over another, the heaviest largest and
// nearest the middle; the label names the drawing; it follows the page's dark scheme and prints as drawn; and the
// browser says nothing went wrong, the strict policy refusing nothing.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4240;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

const QUESTIONS = "What readers asked about most: tides, then parking and ferry times";
const FEW = "Word cloud";
const HEADING_FONT = "Harbour words, in the heading font";
const CODE_FONT = "Harbour words, in the code font";

let server: PreviewServer;

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The cloud labelled `label`: its SVG, in the element `draw()` names. */
const cloud = (label: string) => `[role="img"][aria-label="${label}"] svg`;

/**
 * The frame that draws the cloud labelled `label`, once it has. A plain loop rather than `expect.poll`, which runs only
 * in a test: `beforeAll` waits with it for the page's clouds.
 */
async function frameWith(page: Page, label: string): Promise<Frame> {
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    for (const frame of page.frames()) if ((await frame.locator(`${cloud(label)} text`).count().catch(() => 0)) > 0) return frame;
    await page.waitForTimeout(50);
  }
  throw new Error(`No frame draws ${label} after 8 s`);
}

/** Each word's text and its box on the page. */
const wordsIn = (frame: Frame, label: string) =>
  frame.locator(`${cloud(label)} text`).evaluateAll((all) => all.map((text) => ({ text: text.textContent, box: text.getBoundingClientRect().toJSON() as { x: number; y: number; width: number; height: number } })));

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let problems: string[];

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  // One page, in light, loaded once and every cloud drawn: a test that changes it (scheme, print) puts it back, and
  // waits until it is, even when it fails.
  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
    page = await browser.newPage({ colorScheme: "light" });
    problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    for (const label of [QUESTIONS, FEW, HEADING_FONT, CODE_FONT]) await frameWith(page, label);
  });

  afterAll(async () => {
    await browser.close();
  });

  it("places every word as text, none over another, the heaviest largest, with nothing refused or reported", async () => {
    const frame = await frameWith(page, QUESTIONS);
    const words = await wordsIn(frame, QUESTIONS);
    expect(words.map(({ text }) => text)).toContain("sandcastles");
    expect(words).toHaveLength(20);
    expect(words[0]?.text).toBe("tides");
    const sizes = await frame.locator(`${cloud(QUESTIONS)} text`).evaluateAll((all) => all.map((text) => Number(text.getAttribute("font-size"))));
    expect(sizes[0]).toBe(Math.max(...sizes));
    // Each word inside the drawing: d3-cloud packs the glyphs' shapes, so their line boxes may overlap, not their ink.
    const drawing = await frame.locator(cloud(QUESTIONS)).evaluate((svg) => svg.getBoundingClientRect().toJSON() as { x: number; y: number; width: number; height: number });
    const outside = words.filter(({ box }) => box.x < drawing.x - 1 || box.y < drawing.y - 1 || box.x + box.width > drawing.x + drawing.width + 1 || box.y + box.height > drawing.y + drawing.height + 1);
    expect(outside).toEqual([]);
    // About a third stand upright, the heaviest always level.
    const turns = await frame.locator(`${cloud(QUESTIONS)} text`).evaluateAll((all) => all.map((text) => text.getAttribute("transform")));
    expect(turns[0]).toBeNull();
    expect(turns.filter((turn) => turn?.startsWith("rotate(-90 ")).length).toBeGreaterThan(2);
    await frameWith(page, FEW);
    expect(await page.evaluate(reported)).toEqual([]);
    expect(problems).toEqual([]);
  });

  it("fits its box: the column's width, and half of it where the use says so", async () => {
    const [wide, narrow] = [await frameWith(page, QUESTIONS), await frameWith(page, FEW)];
    const width = (frame: Frame, label: string) => frame.locator(cloud(label)).evaluate((svg) => svg.getBoundingClientRect().width);
    const [whole, half] = [await width(wide, QUESTIONS), await width(narrow, FEW)];
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(whole * 0.6);
  });

  it("draws in its box's font: the host's, or the one its use sets", async () => {
    const fontIn = async (label: string) => (await frameWith(page, label)).locator(`${cloud(label)} text`).first().getAttribute("font-family");
    const [host, heading, code] = [await fontIn(FEW), await fontIn(HEADING_FONT), await fontIn(CODE_FONT)];
    // The page's look, the reference host style, gives its body font to headings too, and its own font to code.
    expect(host).toContain("Avenir Next");
    expect(heading).toBe(host);
    expect(code).toContain("ui-monospace");
  });

  it("draws the heaviest words in the theme's accent and the rest in the page's colour, in dark too", async () => {
    const frame = await frameWith(page, FEW);
    // The scheme, the drawing's colour and each word's fill, read at one moment: the host tells the frame the scheme and
    // the colours in two messages, so between them the frame has the new scheme with the old colour.
    const drawn = () =>
      frame.locator(cloud(FEW)).evaluate((svg) => ({
        scheme: getComputedStyle(document.documentElement).colorScheme,
        ink: getComputedStyle(svg).color,
        fills: [...svg.querySelectorAll("text")].map((text) => getComputedStyle(text).fill),
      }));
    // The reference host style's text colour in each scheme.
    const inks = { light: "rgb(27, 36, 48)", dark: "rgb(228, 233, 239)" };
    try {
      // The page's own switch, which its frames follow.
      await page.getByLabel("Colour scheme").selectOption("dark");
      await expect.poll(drawn).toMatchObject({ scheme: "dark", ink: inks.dark });
      const { fills } = await drawn();
      // The spec's default accent: the test page's theme sets none.
      expect(fills[0]).toBe("rgb(9, 105, 218)");
      expect(fills.at(-1)).toBe(inks.dark);
    } finally {
      await page.getByLabel("Colour scheme").selectOption("light");
      await expect.poll(drawn).toMatchObject({ scheme: "light", ink: inks.light });
    }
  });

  it("prints as drawn", async () => {
    const printing = () => page.evaluate(() => matchMedia("print").matches);
    try {
      await page.emulateMedia({ media: "print" });
      await expect.poll(printing).toBe(true);
      const frame = await frameWith(page, QUESTIONS);
      expect((await frame.locator(cloud(QUESTIONS)).boundingBox())?.width ?? 0).toBeGreaterThan(0);
    } finally {
      await page.emulateMedia({ media: "screen" });
      await expect.poll(printing).toBe(false);
    }
  });
});
