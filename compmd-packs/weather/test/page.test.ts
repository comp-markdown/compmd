// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, each use in a strict frame
// of its own with the pack's built module loaded by URL, in Chrome and WebKit. The examples from the demo's CSV files
// draw: today, large, with its details; the days, each with its icon loaded and its day named; the trip's days from the
// frontmatter's date, and from the date the reader picks; the hours from the hour now. They print as drawn, and the
// browser says nothing went wrong, the strict policy refusing nothing. Those from a weather service wait for the reader to allow its origin, which a test
// doesn't: it needs no network.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4237;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

/** The examples from the CSV files, by their labels. */
const TODAY = "Berlin now: 6°C and cloudy, feels like 3°C, a light westerly wind";
const DAYS = "Berlin this week: grey, rain, then snow and a clear, cold Saturday";
const TRIP = "The trip's days: showers, snow, then clear";
const HOURS = "This afternoon: cloudy, rain from five";

let server: ViteDevServer;

beforeAll(async () => {
  server = await servePack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

const drawn = (label: string) => `[role="group"][aria-label="${label}"]`;

/** The frame that draws the use labelled `label`, once it has drawn something with `inside`. */
async function frameWith(page: Page, label: string, inside = "img"): Promise<Frame> {
  let found: Frame | undefined;
  await expect
    .poll(
      async () => {
        found = undefined;
        for (const frame of page.frames()) if ((await frame.locator(`${drawn(label)} ${inside}`).count().catch(() => 0)) > 0) found = frame;
        return found !== undefined;
      },
      { timeout: 30_000 },
    )
    .toBe(true);
  return found as Frame;
}

/** Each day's or hour's first line: its name or its clock. */
const firstLines = (frame: Frame, label: string) => frame.locator(`${drawn(label)} li time`).allInnerTexts();

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let problems: string[];

  beforeAll(async () => {
    browser = await type.launch({ headless: true, ...options });
    page = await browser.newPage();
    problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
  }, 60_000);

  afterAll(async () => {
    await browser.close();
  });

  it("draws the file's days, each with its icon loaded and its day named, with nothing refused or reported but the services' data", async () => {
    const frame = await frameWith(page, DAYS, "li");
    expect(await frame.locator(`${drawn(DAYS)} li`).count()).toBe(5);
    const icons = frame.locator(`${drawn(DAYS)} img`);
    await expect.poll(() => icons.evaluateAll((all) => all.every((icon) => (icon as HTMLImageElement).naturalWidth > 0)), { timeout: 10_000 }).toBe(true);
    expect((await firstLines(frame, DAYS))[0]).toMatch(/^Tue/);
    // The services' examples: their origins not allowed (F028), so their uses fail (W118).
    expect((await page.evaluate(reported)).filter((line) => !/^(F028 |W118 weather )/.test(line))).toEqual([]);
    expect(problems).toEqual([]);
  }, 60_000);

  it("draws today large, with its details", async () => {
    const frame = await frameWith(page, TODAY);
    const text = await frame.locator(drawn(TODAY)).innerText();
    for (const part of ["6°C", "Feels like", "3°C", "Wind", "18 km/h", "Humidity", "81%", "Chance of rain", "60%", "Sunrise", "Sunset"]) expect(text).toContain(part);
  }, 60_000);

  it("draws the trip's days from the frontmatter's date, and from the date the reader picks", async () => {
    const frame = await frameWith(page, TRIP, "li");
    expect(await firstLines(frame, TRIP)).toEqual(["Thu", "Fri", "Sat"]);
    await page.getByLabel("Arriving").fill("2026-12-04");
    await expect.poll(async () => firstLines(await frameWith(page, TRIP, "li"), TRIP), { timeout: 30_000 }).toEqual(["Fri", "Sat"]);
  }, 60_000);

  it("draws the hours from the hour now, each with its chance of rain", async () => {
    const frame = await frameWith(page, HOURS, "li");
    // WebKit may give a list item's text before it is laid out as empty: the hours are read once they show.
    await expect.poll(async () => (await firstLines(frame, HOURS))[0] ?? "").toMatch(/^1\s?PM$/);
    expect(await firstLines(frame, HOURS)).toHaveLength(8);
    expect(await frame.locator(`${drawn(HOURS)} li`).nth(4).innerText()).toContain("70%");
  }, 60_000);

  it("prints as drawn", async () => {
    await page.emulateMedia({ media: "print" });
    try {
      const frame = await frameWith(page, DAYS, "li");
      expect((await frame.locator(drawn(DAYS)).boundingBox())?.width ?? 0).toBeGreaterThan(0);
    } finally {
      await page.emulateMedia({ media: "screen" });
    }
  }, 60_000);
});
