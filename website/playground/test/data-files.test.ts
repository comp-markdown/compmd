// The playground's data files, in Chrome and WebKit, built and served as the site is: a document's own files are
// edited as its text is, the page follows each edit, and the edits stay while the reader switches between the files.
import { hostStyles } from "@compmd/devtools/vite";
import { compmd } from "@compmd/vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { readFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { chromium, webkit, type Browser, type FrameLocator, type Page } from "playwright-core";
import { build, preview, type InlineConfig, type PreviewServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const EDITOR = join(import.meta.dirname, "..");
const OUT = join(import.meta.dirname, ".out", "data-files");
const PORT = 4248;

let playground: PreviewServer;
const browsers: Browser[] = [];

beforeAll(async () => {
  await rm(OUT, { recursive: true, force: true });
  const config = JSON.parse(readFileSync(join(EDITOR, "compmd.config.json"), "utf8")) as Record<string, unknown>;
  const site: InlineConfig = {
    configFile: false,
    root: EDITOR,
    base: "./",
    // Its own cache, where the sandbox's frames are built: the other tests build the playground at the same time.
    cacheDir: join(OUT, ".vite"),
    logLevel: "warn",
    plugins: [svelte(), compmd({ config }), hostStyles("/host-styles/")],
    worker: { format: "es" },
    build: { target: "es2024", outDir: join(OUT, "site"), emptyOutDir: true },
    preview: { port: PORT, strictPort: true, cors: { origin: "*" } },
  };
  await build(site);
  playground = await preview(site);
  browsers.push(await chromium.launch({ channel: "chrome", headless: true }), await webkit.launch({ headless: true }));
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
    await page.goto(`http://localhost:${String(PORT)}/?doc=tour`);
    await expect.poll(() => readSoFar(page), { timeout: 30_000 }).toContain("840 pages");

    await page.getByRole("tab", { name: "books.csv" }).click();
    const csv = page.getByRole("textbox", { name: "books.csv's text" });
    const text = await csv.inputValue();
    expect(text).toContain("Kindred,Octavia E. Butler,1979,264,true");
    // Kindred, 264 pages, no longer read.
    await csv.fill(text.replace("Kindred,Octavia E. Butler,1979,264,true", "Kindred,Octavia E. Butler,1979,264,false"));
    await expect.poll(() => readSoFar(page), { timeout: 20_000 }).toContain("576 pages");

    // Back to the document and to the file again: the edit is still there, and the page still shows it.
    await page.getByRole("tab", { name: "tour.comp.md" }).click();
    await expect.poll(() => page.getByRole("textbox", { name: "The document's text" }).isVisible()).toBe(true);
    await page.getByRole("tab", { name: "books.csv" }).click();
    expect(await page.getByRole("textbox", { name: "books.csv's text" }).inputValue()).toContain("1979,264,false");
    expect(await readSoFar(page)).toContain("576 pages");

    // A row that doesn't parse is a diagnostic for the file, as any broken data file's.
    await page.getByRole("textbox", { name: "books.csv's text" }).fill(`${text}"unclosed,quote\n`);
    await expect.poll(() => page.locator(".diagnostics li").allTextContents(), { timeout: 20_000 }).toEqual(expect.arrayContaining([expect.stringContaining("books.csv")]));
    await page.close();
  });
});
