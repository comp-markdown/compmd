// The playground's host stylesheets, in the installed Chrome, built as the site is (`playground.build.ts`) and served:
// the Developer Tools' host styles, from one menu, the site's (the tools' editor has none of its own), which the page's
// frame follows, and which is remembered between visits.
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { chromium, type Browser, type Page } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { playgroundConfig } from "./site-config.ts";

const PORT = 4245;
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

/** The menus that choose a host's stylesheet, in the page and in the tools' shadow root, which locators pierce. */
const hostStyleMenus = (page: Page) => page.getByRole("combobox", { name: /Host (style|stylesheet)/ });

/** How the page's first heading is ruled off, in the page's frame. */
const headingRule = (page: Page) =>
  page
    .locator("iframe")
    .first()
    .contentFrame()
    .locator("h1")
    .first()
    .evaluate((heading) => getComputedStyle(heading).borderBottomStyle);

describe("the playground's host stylesheets", () => {
  it("are chosen from one menu, which the page follows, and remembered", async () => {
    const page = await browser.newPage();
    await page.goto(`${PLAYGROUND}?doc=kyoto`);
    await expect.poll(() => headingRule(page), { timeout: 4_000 }).toBe("none");
    await expect.poll(() => hostStyleMenus(page).count()).toBe(1);
    expect(await hostStyleMenus(page).inputValue()).toBe("reference");
    // Magazine's headline is ruled off with a double line.
    await hostStyleMenus(page).selectOption("magazine");
    await expect.poll(() => headingRule(page), { timeout: 4_000 }).toBe("double");
    await page.reload();
    await expect.poll(() => headingRule(page), { timeout: 4_000 }).toBe("double");
    expect(await hostStyleMenus(page).count()).toBe(1);
    expect(await hostStyleMenus(page).inputValue()).toBe("magazine");
    await page.close();
  });
});
