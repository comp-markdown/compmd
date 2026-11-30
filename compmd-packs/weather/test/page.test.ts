// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, each forecast in a strict
// frame of its own with the pack's built module loaded by URL, its data the demo's files (named conditions in a CSV, WMO
// codes in JSON), in Chrome and WebKit. Every example draws its days with their icons, labelled; the French one in French; it prints as drawn; and
// the strict policy refuses nothing.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4237;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

/** Each example's label, and how many days it shows. */
const FORECASTS: [label: string, days: number][] = [
  ["Berlin this week: grey, rain, then snow and a clear, cold Saturday", 5],
  ["The next two days: grey, then rain", 2],
  ["Berlin cette semaine : gris, pluie, puis neige", 5],
];

let server: ViteDevServer;

beforeAll(async () => {
  server = await servePack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

const forecast = (label: string) => `[role="group"][aria-label="${label}"]`;

/** The frame that draws the forecast labelled `label`, once it has. */
async function frameWith(page: Page, label: string): Promise<Frame> {
  let found: Frame | undefined;
  await expect
    .poll(
      async () => {
        for (const frame of page.frames()) if ((await frame.locator(`${forecast(label)} li`).count().catch(() => 0)) > 0) found = frame;
        return found !== undefined;
      },
      { timeout: 30_000 },
    )
    .toBe(true);
  return found as Frame;
}

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  const problems: string[] = [];

  beforeAll(async () => {
    browser = await type.launch({ headless: true, ...options });
    page = await browser.newPage();
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => {
      if (/Content.Security.Policy|Refused to/i.test(message.text())) problems.push(message.text());
    });
    await page.goto(`http://localhost:${String(PORT)}/`);
  }, 60_000);

  afterAll(async () => {
    await browser.close();
  });

  it("draws every example's days, each with its icon loaded, with nothing refused or reported", async () => {
    for (const [label, days] of FORECASTS) {
      const frame = await frameWith(page, label);
      expect(await frame.locator(`${forecast(label)} li`).count(), label).toBe(days);
      const icons = frame.locator(`${forecast(label)} img`);
      await expect.poll(() => icons.evaluateAll((all) => all.every((icon) => (icon as HTMLImageElement).naturalWidth > 0)), { timeout: 10_000 }).toBe(true);
    }
    expect(await page.locator("#diagnostics li").allInnerTexts()).toEqual([]);
    expect(problems).toEqual([]);
  }, 120_000);

  it("writes the days in the document's language", async () => {
    const english = await frameWith(page, FORECASTS[0]?.[0] ?? "");
    const french = await frameWith(page, FORECASTS[2]?.[0] ?? "");
    const firstDay = (frame: Frame, label: string) => frame.locator(`${forecast(label)} li time`).first().innerText();
    expect(await firstDay(english, FORECASTS[0]?.[0] ?? "")).toMatch(/^Tue/);
    expect(await firstDay(french, FORECASTS[2]?.[0] ?? "")).toMatch(/^mar/);
  }, 60_000);

  it("prints its forecast as drawn", async () => {
    await page.emulateMedia({ media: "print" });
    try {
      const label = FORECASTS[0]?.[0] ?? "";
      const frame = await frameWith(page, label);
      expect((await frame.locator(forecast(label)).boundingBox())?.width ?? 0).toBeGreaterThan(0);
    } finally {
      await page.emulateMedia({ media: "screen" });
    }
  }, 60_000);
});
