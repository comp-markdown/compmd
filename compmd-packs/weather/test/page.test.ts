// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, each forecast in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. The example from the demo's CSV
// file draws its days with their icons, labelled, and prints as drawn; and the strict policy refuses nothing. Those
// from a weather service wait for the reader to allow its origin, which a test doesn't: it needs no network.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4237;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

/** The example from the CSV file. */
const FROM_FILE = "Berlin this week: grey, rain, then snow and a clear, cold Saturday";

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

  it("draws the file's days, each with its icon loaded and its day named, with nothing refused or reported but the services' data", async () => {
    const frame = await frameWith(page, FROM_FILE);
    expect(await frame.locator(`${forecast(FROM_FILE)} li`).count()).toBe(5);
    const icons = frame.locator(`${forecast(FROM_FILE)} img`);
    await expect.poll(() => icons.evaluateAll((all) => all.every((icon) => (icon as HTMLImageElement).naturalWidth > 0)), { timeout: 10_000 }).toBe(true);
    expect(await frame.locator(`${forecast(FROM_FILE)} li time`).first().innerText()).toMatch(/^Tue/);
    // The services' examples: their origins not allowed (F028), so their forecasts fail (W118).
    expect((await page.evaluate(reported)).filter((line) => !/^(F028 |W118 weather )/.test(line))).toEqual([]);
    expect(problems).toEqual([]);
  }, 60_000);

  it("prints its forecast as drawn", async () => {
    await page.emulateMedia({ media: "print" });
    try {
      const frame = await frameWith(page, FROM_FILE);
      expect((await frame.locator(forecast(FROM_FILE)).boundingBox())?.width ?? 0).toBeGreaterThan(0);
    } finally {
      await page.emulateMedia({ media: "screen" });
    }
  }, 60_000);
});
