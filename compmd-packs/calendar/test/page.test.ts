// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, each calendar in a
// strict frame of its own with the pack's built module loaded by URL, its events from the demo's data file, in Chrome
// and WebKit. Every example draws its months and lists its events; an event over two days marks both; the French one
// starts its weeks on Monday; the calendars print whole; and the browser says nothing went wrong, the strict policy
// refusing nothing.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4239;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

let server: PreviewServer;

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/**
 * The frames that draw a calendar, in the demo's order, once all three have. A plain loop rather than `expect.poll`,
 * which runs only in a test: `beforeAll` waits with it.
 */
async function calendars(page: Page): Promise<[Frame, Frame, Frame]> {
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    const found: Frame[] = [];
    for (const frame of page.frames()) if ((await frame.locator(".compmd-calendar caption").count().catch(() => 0)) > 0) found.push(frame);
    if (found.length === 3) return found as [Frame, Frame, Frame];
    await page.waitForTimeout(50);
  }
  throw new Error("The three calendars aren't drawn after 8 s");
}

const captionsOf = (frame: Frame) => frame.locator(".compmd-calendar caption").allInnerTexts();
const markedOf = (frame: Frame) => frame.locator(".compmd-calendar td.compmd-event").allInnerTexts();
const listedOf = (frame: Frame) => frame.locator(".compmd-calendar li").allInnerTexts();

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let found: [Frame, Frame, Frame];
  const framesNow = () => Promise.resolve(found);
  let problems: string[];

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  // One page, loaded once and the three calendars drawn: a test that changes it (a theme token, the host style, print)
  // puts it back, and waits until it is, even when it fails.
  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
    page = await browser.newPage();
    problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    found = await calendars(page);
  });

  afterAll(async () => {
    await browser.close();
  });

  it("draws every example's months and lists their events, with nothing refused or reported", async () => {
    const [month, two, french] = await framesNow();
    expect(await captionsOf(month)).toEqual(["March 2026"]);
    expect(await markedOf(month)).toEqual(["14", "21", "28"]);
    expect(await listedOf(month)).toHaveLength(3);
    expect(await captionsOf(two)).toEqual(["March 2026", "April 2026"]);
    expect(await listedOf(french)).toHaveLength(2);
    expect(await page.evaluate(reported)).toEqual([]);
    expect(problems).toEqual([]);
  });

  it("marks each day of an event over two days, and lists it as a range", async () => {
    const [, two] = await framesNow();
    expect(await markedOf(two)).toEqual(["14", "21", "28", "29", "11", "25"]);
    expect((await listedOf(two))[2]).toMatch(/^28\s*–\s*29 March/);
  });

  it("writes its names in the document's language, its weeks from the day the language starts them", async () => {
    const [month, , french] = await framesNow();
    expect(await captionsOf(french)).toEqual(["avril 2026"]);
    expect(await french.locator(".compmd-calendar th").first().getAttribute("abbr")).toBe("lundi");
    expect(await month.locator(".compmd-calendar th").first().getAttribute("abbr")).toBe("Sunday");
  });

  it("takes its look from the host's theme tokens: an event day in the accent, the spec's default where none is set", async () => {
    const [month] = await framesNow();
    const day = month.locator(".compmd-calendar td.compmd-event span").first();
    const colour = () => day.evaluate((span) => getComputedStyle(span).color);
    expect(await colour()).toBe("rgb(9, 105, 218)");
    try {
      await month.evaluate(() => {
        document.documentElement.style.setProperty("--compmd-accent", "rgb(200, 40, 40)");
      });
      expect(await colour()).toBe("rgb(200, 40, 40)");
    } finally {
      await month.evaluate(() => {
        document.documentElement.style.removeProperty("--compmd-accent");
      });
      expect(await colour()).toBe("rgb(9, 105, 218)");
    }
  });

  it("circles its event days in marker in the Hand-drawn host style, a pill again in the reference one", async () => {
    const [month] = await framesNow();
    const day = month.locator(".compmd-calendar td.compmd-event span").first();
    const mark = () =>
      day.evaluate((span) => {
        const own = getComputedStyle(span);
        return { pill: own.backgroundColor !== "rgba(0, 0, 0, 0)", loop: getComputedStyle(span, "::before").getPropertyValue("mask-image").includes("svg") };
      });
    expect(await mark()).toEqual({ pill: true, loop: false });
    const hostStyle = page.getByLabel("Host style");
    try {
      await hostStyle.selectOption("sketch");
      await expect.poll(mark, { timeout: 4_000 }).toEqual({ pill: false, loop: true });
    } finally {
      await hostStyle.selectOption("reference");
      await expect.poll(mark, { timeout: 4_000 }).toEqual({ pill: true, loop: false });
    }
  });

  it("prints its months whole", async () => {
    const [, two] = await framesNow();
    const breakInside = () => two.locator(".compmd-calendar table").first().evaluate((table) => getComputedStyle(table).breakInside);
    try {
      await page.emulateMedia({ media: "print" });
      // A frame takes the print media a moment after its page: WebKit restyles it on its next frame.
      await expect.poll(breakInside, { timeout: 4_000 }).toBe("avoid");
    } finally {
      await page.emulateMedia({ media: "screen" });
      // Not the first reading on screen: WebKit may give none ('') before the frame is styled.
      await expect.poll(breakInside, { timeout: 4_000 }).toBe("auto");
    }
  });
});
