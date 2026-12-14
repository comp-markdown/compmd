// The playground's address, in the installed Chrome, built as the site is (`playground.build.ts`) and served: the
// document chosen in the menu is the address's `?doc=`, so the address bar holds a link to it, and back and forward open
// the documents again.
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { chromium, type Browser, type Page } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { playgroundConfig } from "./site-config.ts";

const PORT = 4244;
const PLAYGROUND = `http://localhost:${String(PORT)}/`;

let playground: PreviewServer;
let browser: Browser;

beforeAll(async () => {
  playground = await preview(playgroundConfig("playground", PORT));
  browser = guardOutside(await chromium.launch({ channel: "chrome", headless: true }));
});

afterEach(() => {
  expect(outsideOf(browser)).toEqual([]);
});

afterAll(async () => {
  await browser.close();
  await playground.close();
});

/** The menu of documents, in the label that says "Document". */
const menu = (page: Page) => page.locator("label").filter({ has: page.getByText("Document", { exact: true }) }).locator("select");

/** The first line of the document the editor shows. */
const heading = async (page: Page) => (await page.locator(".text-area textarea").inputValue()).split("\n").find((line) => line.startsWith("# "));

describe("the playground's address", () => {
  it("names the document chosen in the menu, and back opens the one before", async () => {
    const page = await browser.newPage();
    await page.goto(`${PLAYGROUND}?doc=kyoto`);
    await expect.poll(() => heading(page), { timeout: 4_000 }).toBe("# {{md.doc.title}}");
    await menu(page).selectOption({ label: "Packs: diagrams from a built module" });
    expect(new URL(page.url()).search).toBe("?doc=diagrams");
    await expect.poll(() => heading(page)).toBe("# Diagrams from a pack");
    // The link opens the document it names.
    const link = page.url();
    const shared = await browser.newPage();
    await shared.goto(link);
    await expect.poll(() => heading(shared), { timeout: 4_000 }).toBe("# Diagrams from a pack");
    await shared.close();
    await page.goBack();
    expect(new URL(page.url()).search).toBe("?doc=kyoto");
    await expect.poll(() => heading(page)).toBe("# {{md.doc.title}}");
    await expect.poll(() => menu(page).inputValue()).toBe("6");
    await page.close();
  });
});
