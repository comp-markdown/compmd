// The site's search key, `/`, in the playground, in the installed Chrome, built as the site is (`playground.build.ts`)
// and served: it opens search from the page, and is a character in the editor, which is in the Developer Tools' shadow
// root, where a key reaches the page's listener as the shadow root's host.
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { chromium, type Browser } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { playgroundConfig } from "./site-config.ts";

const PORT = 4246;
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

describe("the search key, `/`", () => {
  it("is a character in the editor, and opens search from the rest of the page", async () => {
    const page = await browser.newPage();
    await page.goto(`${PLAYGROUND}?doc=kyoto`);
    const editor = page.locator(".text-area textarea");
    await expect.poll(() => editor.inputValue(), { timeout: 4_000 }).toContain("# {{md.doc.title}}");
    const search = page.locator("dialog.search");
    await editor.click();
    await editor.evaluate((area) => {
      const end = (area as HTMLTextAreaElement).value.length;
      (area as HTMLTextAreaElement).setSelectionRange(end, end);
    });
    await page.keyboard.type("\nA path: a/b");
    await expect.poll(() => editor.inputValue()).toContain("A path: a/b");
    expect(await search.count()).toBe(0);
    await page.locator("body").click({ position: { x: 2, y: 2 } });
    await page.keyboard.press("/");
    await expect.poll(() => search.evaluate((dialog) => (dialog as HTMLDialogElement).open)).toBe(true);
    await page.close();
  });
});
