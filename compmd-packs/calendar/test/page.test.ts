// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, each calendar in a
// strict frame of its own with the pack's built module loaded by URL, its events from the demo's data file, in Chrome
// and WebKit. Every example draws its months and lists its events; an event over two days marks both; the French one
// starts its weeks on Monday; the calendars print whole; and the strict policy refuses nothing.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4239;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

let server: ViteDevServer;

beforeAll(async () => {
  server = await servePack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The frames that draw a calendar, in the demo's order, once all three have. */
async function calendars(page: Page): Promise<[Frame, Frame, Frame]> {
  let found: Frame[] = [];
  await expect
    .poll(
      async () => {
        found = [];
        for (const frame of page.frames()) if ((await frame.locator(".compmd-calendar caption").count().catch(() => 0)) > 0) found.push(frame);
        return found.length;
      },
      { timeout: 30_000 },
    )
    .toBe(3);
  return found as [Frame, Frame, Frame];
}

const captionsOf = (frame: Frame) => frame.locator(".compmd-calendar caption").allInnerTexts();
const markedOf = (frame: Frame) => frame.locator(".compmd-calendar td.compmd-event").allInnerTexts();
const listedOf = (frame: Frame) => frame.locator(".compmd-calendar li").allInnerTexts();

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let found: [Frame, Frame, Frame] | undefined;
  /** The three calendars' frames, looked for once, in a test: `expect.poll` runs only there. */
  const framesNow = async () => (found ??= await calendars(page));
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

  it("draws every example's months and lists their events, with nothing refused or reported", async () => {
    const [month, two, french] = await framesNow();
    expect(await captionsOf(month)).toEqual(["March 2026"]);
    expect(await markedOf(month)).toEqual(["14", "21", "28"]);
    expect(await listedOf(month)).toHaveLength(3);
    expect(await captionsOf(two)).toEqual(["March 2026", "April 2026"]);
    expect(await listedOf(french)).toHaveLength(2);
    expect(await page.evaluate(reported)).toEqual([]);
    expect(problems).toEqual([]);
  }, 60_000);

  it("marks each day of an event over two days, and lists it as a range", async () => {
    const [, two] = await framesNow();
    expect(await markedOf(two)).toEqual(["14", "21", "28", "29", "11", "25"]);
    expect((await listedOf(two))[2]).toMatch(/^28\s*–\s*29 March/);
  }, 60_000);

  it("writes its names in the document's language, its weeks from the day the language starts them", async () => {
    const [month, , french] = await framesNow();
    expect(await captionsOf(french)).toEqual(["avril 2026"]);
    expect(await french.locator(".compmd-calendar th").first().getAttribute("abbr")).toBe("lundi");
    expect(await month.locator(".compmd-calendar th").first().getAttribute("abbr")).toBe("Sunday");
  }, 60_000);

  it("takes its look from the host's theme tokens: an event day in the accent, the spec's default where none is set", async () => {
    const [month] = await framesNow();
    const day = month.locator(".compmd-calendar td.compmd-event span").first();
    expect(await day.evaluate((span) => getComputedStyle(span).color)).toBe("rgb(9, 105, 218)");
    await month.evaluate(() => {
      document.documentElement.style.setProperty("--compmd-accent", "rgb(200, 40, 40)");
    });
    expect(await day.evaluate((span) => getComputedStyle(span).color)).toBe("rgb(200, 40, 40)");
  }, 60_000);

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
    await hostStyle.selectOption("sketch");
    await expect.poll(mark, { timeout: 20_000 }).toEqual({ pill: false, loop: true });
    await hostStyle.selectOption("reference");
    await expect.poll(mark, { timeout: 20_000 }).toEqual({ pill: true, loop: false });
  }, 60_000);

  it("prints its months whole", async () => {
    await page.emulateMedia({ media: "print" });
    try {
      const [, two] = await framesNow();
      const breakInside = () => two.locator(".compmd-calendar table").first().evaluate((table) => getComputedStyle(table).breakInside);
      // A frame takes the print media a moment after its page: WebKit restyles it on its next frame.
      await expect.poll(breakInside, { timeout: 10_000 }).toBe("avoid");
    } finally {
      await page.emulateMedia({ media: "screen" });
    }
  }, 60_000);
});
