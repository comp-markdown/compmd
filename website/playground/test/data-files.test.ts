// The playground's data files, in Chrome and WebKit, built as the site is (`playground.build.ts`) and served: a
// document's own files are edited as its text is, the page follows each edit, and the edits stay while the reader
// switches between the files.
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { chromium, webkit, type Browser, type FrameLocator, type Page } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { playgroundConfig } from "./site-config.ts";

const PORT = 4248;
const PLAYGROUND = `http://localhost:${String(PORT)}/`;

let playground: PreviewServer;
const browsers: Browser[] = [];

beforeAll(async () => {
  playground = await preview(playgroundConfig("playground", PORT));
  browsers.push(guardOutside(await chromium.launch({ channel: "chrome", headless: true })), guardOutside(await webkit.launch({ headless: true })));
});

afterEach(() => {
  expect(browsers.flatMap(outsideOf)).toEqual([]);
});

afterAll(async () => {
  await Promise.all(browsers.map((browser) => browser.close()));
  await playground.close();
});

/** The tour's page, in its frame: the Preview's, not another frame the tools hold. */
const tourPage = (page: Page): FrameLocator => page.locator(".page-frame iframe").first().contentFrame();

/** The tour's sentence on the pages read so far. */
const readSoFar = (page: Page) => tourPage(page).getByText(/^Read so far:/).textContent();

describe.each([
  ["Chrome", 0],
  ["WebKit", 1],
])("the tour's books.csv, in %s", (_engine, index) => {
  it("is edited as the document is, the page follows, and the edit stays while switching files", async () => {
    const browser = browsers[index];
    if (!browser) throw new Error("no browser");
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(`${PLAYGROUND}?doc=tour`);
    await expect.poll(() => readSoFar(page), { timeout: 4_000 }).toContain("840 pages");

    await page.getByRole("tab", { name: "books.csv" }).click();
    const csv = page.getByRole("textbox", { name: "books.csv's text" });
    const text = await csv.inputValue();
    expect(text).toContain("Kindred,Octavia E. Butler,1979,264,true");
    // Kindred, 264 pages, no longer read.
    await csv.fill(text.replace("Kindred,Octavia E. Butler,1979,264,true", "Kindred,Octavia E. Butler,1979,264,false"));
    await expect.poll(() => readSoFar(page), { timeout: 4_000 }).toContain("576 pages");

    // Back to the document and to the file again: the edit is still there, and the page still shows it.
    await page.getByRole("tab", { name: "tour.comp.md" }).click();
    await expect.poll(() => page.getByRole("textbox", { name: "The document's text" }).isVisible()).toBe(true);
    await page.getByRole("tab", { name: "books.csv" }).click();
    expect(await page.getByRole("textbox", { name: "books.csv's text" }).inputValue()).toContain("1979,264,false");
    expect(await readSoFar(page)).toContain("576 pages");

    // A row that doesn't parse is a diagnostic for the file, as any broken data file's.
    await page.getByRole("textbox", { name: "books.csv's text" }).fill(`${text}"unclosed,quote\n`);
    await expect.poll(() => page.locator(".diagnostics li").allTextContents(), { timeout: 4_000 }).toEqual(expect.arrayContaining([expect.stringContaining("books.csv")]));
    await page.close();
  });
});
