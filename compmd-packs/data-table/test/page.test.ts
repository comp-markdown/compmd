// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, each table in a strict
// frame of its own with the pack's built module loaded by URL, its rows from the demo's data file, in Chrome and
// WebKit. Every example draws its rows; a header's click sorts them, the search keeps those that match, the page
// numbers turn the pages; numbers are in the document's language; the table fits its box, with rules between its
// columns; the search and the pages are left off paper, which prints every row; and the browser says nothing went
// wrong, the strict policy refusing nothing.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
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

/** The frames that draw a table, in the demo's order, once all five have. */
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
    .toBe(5);
  return found;
}

/** The table's width and its box's, and how far its content scrolls: wider than the box, it hides columns. */
const widthsOf = (frame: Frame) =>
  frame.evaluate(() => {
    const wrapper = document.querySelector(".compmd-data-table .gridjs-wrapper") as HTMLElement;
    const table = document.querySelector(".compmd-data-table table") as HTMLElement;
    return { table: table.getBoundingClientRect().width, box: wrapper.clientWidth, content: wrapper.scrollWidth };
  });

const headOf = (frame: Frame) => frame.locator(".compmd-data-table th").allInnerTexts();
const columnOf = (frame: Frame, n: number) => frame.locator(`.compmd-data-table tbody tr td:nth-child(${String(n)})`).allInnerTexts();

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let found: Frame[] | undefined;
  /** The five tables' frames, looked for once, in a test: `expect.poll` runs only there. */
  const framesNow = async () => (found ??= await tables(page)) as [Frame, Frame, Frame, Frame, Frame];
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

  it("draws every example's rows and columns, with nothing refused or reported", async () => {
    const [all, some, , german, picked] = await framesNow();
    expect((await headOf(all)).map((text) => text.trim())).toEqual(["title", "author", "year", "pages"]);
    expect(await all.locator(".compmd-data-table tbody tr").count()).toBe(6);
    expect((await headOf(some)).map((text) => text.trim())).toEqual(["year", "title"]);
    expect(await some.locator(".compmd-data-table input").count()).toBe(0);
    expect(await german.locator(".compmd-data-table input").count()).toBe(1);
    expect((await headOf(picked)).map((text) => text.trim())).toEqual(["place", "magnitude", "depth (km)", "type"]);
    expect(await columnOf(picked, 4)).toEqual(["earthquake", "earthquake", "earthquake", "earthquake", "quarry blast"]);
    expect(await page.evaluate(reported)).toEqual([]);
    expect(problems).toEqual([]);
  }, 60_000);

  it("is as wide as its content, with rules between its columns and none around them", async () => {
    const [, some] = await framesNow();
    const { table, box } = await widthsOf(some);
    expect(table).toBeLessThan(box / 2);
    const rule = (selector: string) => some.locator(selector).first().evaluate((cell) => getComputedStyle(cell).borderInlineStartWidth);
    expect(await rule(".compmd-data-table tbody td:nth-child(2)")).toBe("1px");
    expect(await rule(".compmd-data-table th:nth-child(2)")).toBe("1px");
    expect(await rule(".compmd-data-table tbody td:first-child")).toBe("0px");
  }, 60_000);

  it("fits a narrow box, every column in sight, its text wrapping", async () => {
    const size = page.viewportSize();
    await page.setViewportSize({ width: 600, height: 900 });
    try {
      const [all, , , , picked] = await framesNow();
      // The frames follow the window's width after a layout or two.
      for (const frame of [all, picked]) {
        await expect
          .poll(async () => {
            const { table, box, content } = await widthsOf(frame);
            return { fits: content <= box && table <= box + 0.5, box: box < 600 };
          })
          .toEqual({ fits: true, box: true });
      }
      expect(await picked.locator(".compmd-data-table th").last().isVisible()).toBe(true);
    } finally {
      if (size !== null) await page.setViewportSize(size);
    }
  }, 60_000);

  it("shows a page of rows at a time, turned by the page numbers under the table", async () => {
    const [, , paged] = await framesNow();
    const shownRows = () => paged.locator(".compmd-data-table-paged tbody tr").count();
    expect(await shownRows()).toBe(4);
    expect(await paged.locator(".compmd-data-table-paper").isVisible()).toBe(false);
    await paged.locator(".gridjs-pages button", { hasText: "2" }).click();
    await expect.poll(shownRows).toBe(2);
    await paged.locator(".gridjs-pages button", { hasText: "‹" }).click();
    await expect.poll(shownRows).toBe(4);
  }, 60_000);

  it("lets the reader choose how many rows a page shows, every row the last choice", async () => {
    const [, , paged] = await framesNow();
    const menu = paged.getByRole("combobox", { name: "Rows a page" });
    expect(await menu.locator("option").allTextContents()).toEqual(["4", "6"]);
    await menu.selectOption("6");
    await expect.poll(() => paged.locator(".compmd-data-table:first-child tbody tr").count()).toBe(6);
    expect(await paged.locator(".gridjs-pages").count()).toBe(0);
    await menu.selectOption("4");
    await expect.poll(() => paged.locator(".compmd-data-table-paged tbody tr").count()).toBe(4);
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
    const [, , , german] = await framesNow();
    expect(await columnOf(german, 2)).toContain("1333");
    expect(await german.evaluate(() => new Intl.NumberFormat(document.documentElement.lang, { useGrouping: "min2" }).format(12500.5))).toBe("12.500,5");
  }, 60_000);

  it("prints the table without its search", async () => {
    await page.emulateMedia({ media: "print" });
    try {
      const [, , paged, german] = await framesNow();
      await expect.poll(() => german.locator(".compmd-data-table input").isVisible()).toBe(false);
      expect(await german.locator(".compmd-data-table table").first().isVisible()).toBe(true);
      // A paged table prints every row, without its page numbers.
      await expect.poll(() => paged.locator(".compmd-data-table-paged").isVisible()).toBe(false);
      expect(await paged.locator(".compmd-data-table-paper tbody tr").count()).toBe(6);
      expect(await paged.locator(".compmd-data-table-paper table").isVisible()).toBe(true);
    } finally {
      await page.emulateMedia({ media: "screen" });
    }
  }, 60_000);
});
