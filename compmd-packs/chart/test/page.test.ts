// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, each chart in a strict
// frame of its own with the pack's built module loaded by URL, its rows from the demo's data files, in Chrome and
// WebKit. Every example draws, labelled, filling its box; a legend names the series; the text follows the colour
// scheme; charts print as drawn; and the browser says nothing went wrong, the strict policy refusing nothing.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4236;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

/** Every example's label, in the demo's order. */
const CHARTS = [
  "Sales by region, side by side",
  "Sales by month",
  "Sales by month and region",
  "Each region's share of the month",
  "Sales by month, across",
  "Sales over the months",
  "Sales over the months, stacked",
  "Population by area",
  "Population by area, sized by parks",
  "How long commutes take",
  "Visits by day and time",
  "Bugs fixed by team and week",
  "Commute times by mode",
  "Sales by region",
  "Each month's share of sales",
  "Books read by month",
];

let server: PreviewServer;

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

const chart = (label: string) => `[role="img"][aria-label="${label}"]`;

/**
 * The frame that draws the chart labelled `label`, once it has. A plain loop rather than `expect.poll`, which runs only
 * in a test: `beforeAll` waits with it for the page's charts.
 */
async function frameWith(page: Page, label: string): Promise<Frame> {
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    for (const frame of page.frames()) if ((await frame.locator(`${chart(label)} svg`).count().catch(() => 0)) > 0) return frame;
    await page.waitForTimeout(50);
  }
  throw new Error(`No frame draws ${label} after 8 s`);
}

/** The size of the chart labelled `label`, in pixels. */
async function sizeOf(page: Page, label: string): Promise<{ width: number; height: number }> {
  const box = await (await frameWith(page, label)).locator(chart(label)).boundingBox();
  return { width: Math.round(box?.width ?? 0), height: Math.round(box?.height ?? 0) };
}

/** The chart labelled `label` once the host has sized its frame: a frame starts 1 pixel tall until then. */
async function sized(page: Page, label: string): Promise<void> {
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    const size = await sizeOf(page, label);
    if (Math.min(size.width, size.height) > 100) return;
    await page.waitForTimeout(50);
  }
  throw new Error(`${label} isn't sized after 8 s`);
}

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let problems: string[];

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  // One page, in light, loaded once and every chart drawn and sized: a test that changes it (scheme, print) puts it
  // back, and waits until it is, even when it fails.
  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
    page = await browser.newPage({ colorScheme: "light" });
    problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    for (const label of CHARTS) await sized(page, label);
  });

  afterAll(async () => {
    await browser.close();
  });

  it("draws every example, each labelled, with nothing refused or reported", async () => {
    for (const label of CHARTS) {
      const size = await sizeOf(page, label);
      expect(Math.min(size.width, size.height), label).toBeGreaterThan(100);
    }
    expect(await page.evaluate(reported)).toEqual([]);
    expect(problems).toEqual([]);
  });

  it("fills its box: 20rem tall by default, the height a use gives, the column's width", async () => {
    const plain = await sizeOf(page, "Sales by month");
    expect(plain.height).toBe(320);
    expect((await sizeOf(page, "Sales by month, across")).height).toBe(224);
    expect((await sizeOf(page, "Books read by month")).height).toBe(192);
    const svg = await (await frameWith(page, "Sales by month")).locator(`${chart("Sales by month")} svg`).boundingBox();
    expect(Math.round(svg?.width ?? 0)).toBe(plain.width);
  });

  it("keeps every chart in its box, with its legend, every axis's text whole", async () => {
    for (const label of CHARTS) {
      const frame = await frameWith(page, label);
      const outside = () =>
        frame.locator(chart(label)).evaluate((box) => {
          const { top, bottom, left, right } = box.getBoundingClientRect();
          const within = (element: Element) => {
            const rect = element.getBoundingClientRect();
            return rect.top >= top - 0.5 && rect.bottom <= bottom + 0.5 && rect.left >= left - 0.5 && rect.right <= right + 0.5;
          };
          return [box.firstElementChild, ...box.querySelectorAll("text")].filter((element) => element !== null && !within(element)).map((element) => element?.textContent ?? element?.tagName);
        });
      // In view, as a reader sees it: Chrome sizes no frame off screen. Until it has its size and the chart is drawn at
      // it, as the host lays the frame out.
      await (await frame.frameElement()).evaluate((element: Element) => {
        element.scrollIntoView({ block: "center" });
      });
      await expect.poll(outside, { timeout: 4_000, message: label }).toEqual([]);
    }
  }, 20_000);

  it("leaves a log heatmap's cells of 0 empty, the rest coloured on a log scale", async () => {
    const frame = await frameWith(page, "Bugs fixed by team and week");
    // Eight rows, three of them 0.
    expect(await frame.locator(`${chart("Bugs fixed by team and week")} g[aria-label="cell"] rect`).count()).toBe(5);
  });

  it("draws a bar per row, and a legend naming the series in the data's order", async () => {
    const bars = await frameWith(page, "Sales by month");
    // Not counting their shine, the same bars again, hidden from a screen reader.
    expect(await bars.locator(`${chart("Sales by month")} g[aria-label="bar"]:not([aria-hidden]) rect`).count()).toBe(8);
    const legend = await frameWith(page, "Sales by month and region");
    expect(await legend.locator(chart("Sales by month and region")).innerText()).toMatch(/North[\s\S]*South/);
    const heatmap = await frameWith(page, "Visits by day and time");
    expect(await heatmap.locator(`${chart("Visits by day and time")} svg`).count()).toBe(2);
  });

  it("draws its text in the page's colours, light and dark", async () => {
    const colourOf = async () => {
      const frame = await frameWith(page, "Sales by month");
      return frame.locator(chart("Sales by month")).evaluate((element) => getComputedStyle(element.querySelector("svg") ?? element).color);
    };
    const light = await colourOf();
    try {
      await page.emulateMedia({ colorScheme: "dark" });
      await expect.poll(colourOf, { timeout: 4_000 }).not.toBe(light);
    } finally {
      await page.emulateMedia({ colorScheme: "light" });
      await expect.poll(colourOf, { timeout: 4_000 }).toBe(light);
    }
  });

  it("draws a chart without series in colour, with its shine and shadow, in the strict frame", async () => {
    const frame = await frameWith(page, "Books read by month");
    const look = await frame.locator(chart("Books read by month")).evaluate((element) => {
      const bar = element.querySelector('g[aria-label="bar"]:not([aria-hidden]) rect');
      const shine = element.querySelector('g[aria-label="bar"][aria-hidden] rect');
      return {
        fill: bar ? getComputedStyle(bar).fill : "",
        filter: bar ? getComputedStyle(bar.parentElement ?? bar).filter : "",
        shine: shine ? getComputedStyle(shine).fill : "",
      };
    });
    expect(look.fill).toBe("rgb(66, 105, 208)");
    expect(look.filter).toMatch(/drop-shadow/);
    expect(look.shine).toMatch(/url\(.*#compmd-chart-\d+-shine/);
  });

  it("prints its charts as drawn", async () => {
    const printing = () => page.evaluate(() => matchMedia("print").matches);
    try {
      await page.emulateMedia({ media: "print" });
      await expect.poll(printing).toBe(true);
      expect((await sizeOf(page, "Sales by region")).width).toBeGreaterThan(100);
    } finally {
      await page.emulateMedia({ media: "screen" });
      await expect.poll(printing).toBe(false);
    }
  });
});
