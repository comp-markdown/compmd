// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, each table in a strict
// frame of its own with the pack's built module loaded by URL, its rows from the demo's data file, in Chrome and
// WebKit. Every example draws its rows; a header's click sorts them, the search keeps those that match; a long table
// shows its first rows and a button under it for the rest; numbers are in the document's language; the table fits its
// box, with rules between its columns; the search and the button are left off paper, which prints every row; and the browser says nothing went wrong, the strict policy
// refusing nothing.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { clickIn, problemsOn, reported, settled } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4238;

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

type Tables = [Frame, Frame, Frame, Frame, Frame, Frame];

/**
 * The frames that draw a table, in the demo's order, once all six have. A plain loop rather than `expect.poll`, which
 * runs only in a test: `beforeAll` waits with it.
 */
async function tables(page: Page): Promise<Tables> {
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    const found: Frame[] = [];
    for (const frame of page.frames()) if ((await frame.locator(".compmd-data-table tbody tr").count().catch(() => 0)) > 0) found.push(frame);
    if (found.length === 6) return found as Tables;
    await page.waitForTimeout(50);
  }
  throw new Error("The six tables aren't drawn after 8 s");
}

/** The table's width and its box's, and how far its content scrolls: wider than the box, it hides columns. */
const widthsOf = (frame: Frame) =>
  frame.evaluate(() => {
    const wrapper = document.querySelector(".compmd-data-table .gridjs-wrapper") as HTMLElement;
    const table = document.querySelector(".compmd-data-table table") as HTMLElement;
    return { table: table.getBoundingClientRect().width, box: wrapper.clientWidth, content: wrapper.scrollWidth };
  });

/** How many of the table's rows the reader sees. */
const shownRows = (frame: Frame) => frame.locator(".compmd-data-table tbody tr:visible").count();

/** Waits until the host has sized `frame` to its content again: until then its button may be under its bottom edge. */
const frameFitted = async (frame: Frame) => {
  await expect
    .poll(async () => {
      const outer = await (await frame.frameElement()).boundingBox();
      const content = await frame.evaluate(() => document.documentElement.scrollHeight);
      return Math.abs((outer?.height ?? 0) - content) <= 1;
    })
    .toBe(true);
};

const headOf = (frame: Frame) => frame.locator(".compmd-data-table th").allInnerTexts();
const columnOf = (frame: Frame, n: number) => frame.locator(`.compmd-data-table tbody tr td:nth-child(${String(n)})`).allInnerTexts();

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let found: Tables;
  const framesNow = () => Promise.resolve(found);
  let problems: string[];

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  // One page, loaded once and the six tables drawn. The tests run in order: the folded table's rows unfold as they
  // click; a test that changes anything else (the window's width, a search, print) puts it back, and waits until it
  // is, even when it fails.
  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
    page = await browser.newPage();
    problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    await settled(page);
    found = await tables(page);
  });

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
  });

  it("is as wide as its content, with rules between its columns and none around them", async () => {
    const [, some] = await framesNow();
    const { table, box } = await widthsOf(some);
    expect(table).toBeLessThan(box / 2);
    const rule = (selector: string) => some.locator(selector).first().evaluate((cell) => getComputedStyle(cell).borderInlineStartWidth);
    expect(await rule(".compmd-data-table tbody td:nth-child(2)")).toBe("1px");
    expect(await rule(".compmd-data-table th:nth-child(2)")).toBe("1px");
    expect(await rule(".compmd-data-table tbody td:first-child")).toBe("0px");
  });

  it("fits a narrow box, every column in sight, its text wrapping", async () => {
    const size = page.viewportSize();
    const [all, , , , picked] = await framesNow();
    const boxWidth = async () => (await widthsOf(picked)).box;
    const wide = await boxWidth();
    try {
      await page.setViewportSize({ width: 600, height: 900 });
      // The frames follow the window's width after a layout or two.
      for (const frame of [all, picked]) {
        await expect
          .poll(async () => {
            const { table, box, content } = await widthsOf(frame);
            return { fits: content <= box && table <= box + 0.5, box: box < 600 };
          }, { timeout: 4_000 })
          .toEqual({ fits: true, box: true });
      }
      expect(await picked.locator(".compmd-data-table th").last().isVisible()).toBe(true);
    } finally {
      if (size !== null) await page.setViewportSize(size);
      await expect.poll(boxWidth, { timeout: 4_000 }).toBe(wide);
    }
  });

  it("shows the first ten of 325 rows, and ten more at each click of the button under the table", async () => {
    const [, , folded] = await framesNow();
    const button = folded.locator(".compmd-data-table-more");
    expect(await shownRows(folded)).toBe(10);
    expect(await button.innerText()).toBe("Show 10 more rows (total 325)");
    // Its border whole, inside the frame, not cut off by the frame's bottom edge, at first and after a click.
    const buttonInside = () => button.evaluate((element) => ({ bottom: element.getBoundingClientRect().bottom, frame: window.innerHeight }));
    await frameFitted(folded);
    expect(await buttonInside()).toSatisfy(({ bottom, frame }: { bottom: number; frame: number }) => bottom <= frame);
    await clickIn(button);
    await expect.poll(() => shownRows(folded)).toBe(20);
    await frameFitted(folded);
    expect(await buttonInside()).toSatisfy(({ bottom, frame }: { bottom: number; frame: number }) => bottom <= frame);
    await frameFitted(folded);
    await clickIn(button);
    await expect.poll(() => shownRows(folded)).toBe(30);
  });

  it("searches and sorts every row, the button counting the rows the search keeps", async () => {
    const [, , folded] = await framesNow();
    const button = folded.locator(".compmd-data-table-more");
    const search = folded.locator(".compmd-data-table input");
    try {
      await search.fill("Alaska");
      await expect.poll(() => button.innerText()).toBe("Show 10 more rows (total 58)");
      await search.fill("explosion");
      await expect.poll(() => shownRows(folded)).toBe(1);
      expect(await button.isVisible()).toBe(false);
    } finally {
      await search.fill("");
      await expect.poll(() => button.isVisible()).toBe(true);
    }
    await frameFitted(folded);
    // Sorted strongest first, the first rows are the strongest of all 325, not of those shown.
    const magnitude = folded.locator(".compmd-data-table th").nth(1);
    await clickIn(magnitude);
    await expect.poll(async () => (await columnOf(folded, 2))[0]).toBe("-0.9");
    await frameFitted(folded);
    await clickIn(magnitude);
    await expect.poll(async () => (await columnOf(folded, 2)).slice(0, 3)).toEqual(["6.5", "5.1", "4.9"]);
  });

  it("sorts by a column when its header is clicked, numbers as numbers", async () => {
    const [, some, folded] = await framesNow();
    await frameFitted(folded);
    await clickIn(some.locator(".compmd-data-table th").first());
    await expect.poll(() => columnOf(some, 1)).toEqual(["1969", "1989", "2014", "2016", "2020", "2021"]);
  });

  it("keeps the rows that have what is searched", async () => {
    const [all] = await framesNow();
    const search = all.locator(".compmd-data-table input");
    try {
      await search.fill("Ishiguro");
      await expect.poll(() => columnOf(all, 1)).toEqual(["Klara and the Sun", "The Remains of the Day"]);
    } finally {
      await search.fill("");
      await expect.poll(async () => (await columnOf(all, 1)).length).toBe(6);
    }
  });

  it("draws a cell's Markdown links as links, searched and sorted by their labels", async () => {
    const [, , , , , linked] = await framesNow();
    const links = await linked.locator(".compmd-data-table tbody a").evaluateAll((anchors) => anchors.map((a) => [a.textContent, a.getAttribute("href")]));
    expect(links).toEqual([
      ["Moorings", "lisbon/moorings.comp.md"],
      ["Fuel", "lisbon/fuel.comp.md"],
      ["Moorings", "porto/moorings.comp.md"],
      ["Tides", "https://example.com/vigo/tides"],
      ["Customs", "vigo/customs.comp.md"],
    ]);
    expect(await columnOf(linked, 2)).toEqual(["Moorings, Fuel", "Moorings", "Tides, Customs", "no guide yet"]);
    const search = linked.locator(".compmd-data-table input");
    try {
      // A destination isn't searched: "example.com" is only in one.
      await search.fill("example.com");
      await expect.poll(() => linked.locator(".compmd-data-table .gridjs-message").count()).toBe(1);
      await search.fill("customs");
      await expect.poll(() => columnOf(linked, 1)).toEqual(["Vigo"]);
    } finally {
      await search.fill("");
      await expect.poll(async () => (await columnOf(linked, 1)).length).toBe(4);
    }
    await clickIn(linked.locator(".compmd-data-table th").nth(1));
    await expect.poll(() => columnOf(linked, 2)).toEqual(["Moorings", "Moorings, Fuel", "Tides, Customs", "no guide yet"]);
  });

  it("writes numbers in the document's language, grouped from five digits", async () => {
    const [, , , german] = await framesNow();
    expect(await columnOf(german, 2)).toContain("1333");
    expect(await german.evaluate(() => new Intl.NumberFormat(document.documentElement.lang, { useGrouping: "min2" }).format(12500.5))).toBe("12.500,5");
  });

  it("prints the table without its search", async () => {
    const [, , folded, german] = await framesNow();
    const searchShown = () => german.locator(".compmd-data-table input").isVisible();
    try {
      await page.emulateMedia({ media: "print" });
      await expect.poll(searchShown).toBe(false);
      expect(await german.locator(".compmd-data-table table").isVisible()).toBe(true);
      // A folded table prints every row, without its button.
      await expect.poll(() => shownRows(folded)).toBe(325);
      expect(await folded.locator(".compmd-data-table-more").isVisible()).toBe(false);
    } finally {
      await page.emulateMedia({ media: "screen" });
      await expect.poll(searchShown).toBe(true);
    }
  });
});
