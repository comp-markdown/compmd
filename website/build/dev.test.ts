// The dev server's spec, guide and blog pages, in Chrome and WebKit: each paints styled from its HTML alone, as the build's
// prerendered pages do, so following a link shows no unstyled page while its script loads; and the blog's open pages
// reload when a post is saved. And its PDFs, printed when asked for. The server is started beforehand, and the PDFs
// printed then (`dev-server.serve.ts`).
import { readFileSync } from "node:fs";
import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { chromium, webkit, type Browser, type BrowserType, type LaunchOptions } from "playwright-core";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { BLOG_FOLDER } from "./blog.ts";
import { ANSWERS, ORIGIN, PDFS, type PdfAnswer } from "./dev-server.ts";

const PAGES = ["spec/", "guides/", "guides/developers/", "guides/developers/quick-start/", "blog/", "blog/hello-world/"];
/** The site's desk colour in the light scheme, `--desk` in `src/base.css`. */
const DESK = "rgb(233, 237, 241)";

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

describe("the dev server's PDFs", () => {
  // Printed from the working tree when asked for, as the build prints them, not the HTML page a missing file would get.
  const answers = JSON.parse(readFileSync(ANSWERS, "utf8")) as Record<string, PdfAnswer>;

  it.each(PDFS)("serves /%s as a PDF", (path) => {
    const answer = answers[path];
    expect(answer?.status).toBe(200);
    expect(answer?.contentType).toBe("application/pdf");
    expect(readFileSync(answer?.file ?? "").subarray(0, 5).toString()).toBe("%PDF-");
  });
});

describe.each(BROWSERS)("the dev server's pages in %s", (name, type, launch) => {
  let browser: Browser;

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...launch }));
  });

  afterAll(async () => {
    await browser.close();
  });

  it.each(PAGES)("/%s is styled before any script runs", async (path) => {
    const page = await browser.newPage({ javaScriptEnabled: false, colorScheme: "light" });
    await page.goto(`${ORIGIN}/${path}`);
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(DESK);
    await page.close();
  });

  it("reloads an open page of the blog when a post is saved", async () => {
    const page = await browser.newPage();
    const saved = join(BLOG_FOLDER, "posts", `saved-in-${name.toLowerCase()}.comp.md`);
    try {
      // Saved once the page's Vite client listens for the change.
      const connected = page.waitForEvent("console", (message) => message.text().includes("[vite] connected"));
      await page.goto(`${ORIGIN}/blog/`);
      await connected;
      await writeFile(saved, `---\ntitle: Saved in ${name}\ndate: 2026-11-23\nsummary: A post saved while the list is open.\ndraft: true\n---\n\nText.\n`);
      await expect.poll(() => page.locator("main").innerText(), { timeout: 4_000 }).toContain(`Saved in ${name}`);
    } finally {
      await rm(saved, { force: true });
      await page.close();
    }
  });

  it("leaves the styles to the script once it runs, and stays styled", async () => {
    const page = await browser.newPage({ colorScheme: "light" });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${ORIGIN}/guides/developers/quick-start/`);
    await expect.poll(() => page.locator("link[data-dev]").count(), { timeout: 4_000 }).toBe(0);
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(DESK);
    expect(errors).toEqual([]);
    await page.close();
  });
});
