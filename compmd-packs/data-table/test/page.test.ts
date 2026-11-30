// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, each table in a strict
// frame of its own with the pack's built module loaded by URL, its rows from the demo's data file, in Chrome and
// WebKit. Every example draws its rows; a header's click sorts them, the search keeps those that match; numbers are in
// the document's language; the search is left off paper; and the strict policy refuses nothing.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4238;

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

/** The frames that draw a table, in the demo's order, once all three have. */
async function tables(page: Page): Promise<Frame[]> {
  let found: Frame[] = [];
  await expect
    .poll(
      async () => {
        found = [];
        for (const frame of page.frames()) if ((await frame.locator(".compmd-data-table tbody tr").count().catch(() => 0)) > 0) found.push(frame);
        return found.length;
      },
      { timeout: 30_000 },
    )
    .toBe(3);
  return found;
}

const headOf = (frame: Frame) => frame.locator(".compmd-data-table th").allInnerTexts();
const columnOf = (frame: Frame, n: number) => frame.locator(`.compmd-data-table tbody tr td:nth-child(${String(n)})`).allInnerTexts();

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let found: Frame[] | undefined;
  /** The three tables' frames, looked for once, in a test: `expect.poll` runs only there. */
  const framesNow = async () => (found ??= await tables(page)) as [Frame, Frame, Frame];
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

  it("draws every example's rows and columns, with nothing refused or reported", async () => {
    const [all, some, german] = await framesNow();
    expect((await headOf(all)).map((text) => text.trim())).toEqual(["title", "author", "year", "pages"]);
    expect(await all.locator(".compmd-data-table tbody tr").count()).toBe(6);
    expect((await headOf(some)).map((text) => text.trim())).toEqual(["year", "title"]);
    expect(await some.locator(".compmd-data-table input").count()).toBe(0);
    expect(await german.locator(".compmd-data-table input").count()).toBe(1);
    expect(await page.evaluate(reported)).toEqual([]);
    expect(problems).toEqual([]);
  }, 60_000);

  it("sorts by a column when its header is clicked, numbers as numbers", async () => {
    const [, some] = await framesNow();
    await some.locator(".compmd-data-table th").first().click();
    await expect.poll(() => columnOf(some, 1)).toEqual(["1969", "1989", "2014", "2016", "2020", "2021"]);
  }, 60_000);

  it("keeps the rows that have what is searched", async () => {
    const [all] = await framesNow();
    await all.locator(".compmd-data-table input").fill("Ishiguro");
    await expect.poll(() => columnOf(all, 1)).toEqual(["Klara and the Sun", "The Remains of the Day"]);
  }, 60_000);

  it("writes numbers in the document's language, grouped from five digits", async () => {
    const [, , german] = await framesNow();
    expect(await columnOf(german, 2)).toContain("1333");
    expect(await german.evaluate(() => new Intl.NumberFormat(document.documentElement.lang, { useGrouping: "min2" }).format(12500.5))).toBe("12.500,5");
  }, 60_000);

  it("prints the table without its search", async () => {
    await page.emulateMedia({ media: "print" });
    try {
      const [, , german] = await framesNow();
      await expect.poll(() => german.locator(".compmd-data-table input").isVisible()).toBe(false);
      expect(await german.locator(".compmd-data-table table").isVisible()).toBe(true);
    } finally {
      await page.emulateMedia({ media: "screen" });
    }
  }, 60_000);
});
