// The playground's host stylesheets, in the installed Chrome, built and served as the site is: the Developer Tools'
// host styles, from one menu, the site's (the tools' editor has none of its own), which the page's frame follows, and
// which is remembered between visits.
import { hostStyles } from "@compmd/devtools/vite";
import { compmd } from "@compmd/vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { readFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright-core";
import { build, preview, type InlineConfig, type PreviewServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const EDITOR = join(import.meta.dirname, "..");
const OUT = join(import.meta.dirname, ".out", "host-styles");
const PORT = 4245;

let playground: PreviewServer;
let browser: Browser;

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
    // The host styles beside the playground, as the site serves them.
    plugins: [svelte(), compmd({ config }), hostStyles("/host-styles/")],
    worker: { format: "es" },
    build: { target: "es2024", outDir: join(OUT, "site"), emptyOutDir: true },
    preview: { port: PORT, strictPort: true, cors: { origin: "*" } },
  };
  await build(site);
  playground = await preview(site);
  browser = await chromium.launch({ channel: "chrome", headless: true });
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
    await page.goto(`http://localhost:${String(PORT)}/?doc=kyoto`);
    await expect.poll(() => headingRule(page), { timeout: 20_000 }).toBe("none");
    await expect.poll(() => hostStyleMenus(page).count()).toBe(1);
    expect(await hostStyleMenus(page).inputValue()).toBe("reference");
    // Magazine's headline is ruled off with a double line.
    await hostStyleMenus(page).selectOption("magazine");
    await expect.poll(() => headingRule(page), { timeout: 20_000 }).toBe("double");
    await page.reload();
    await expect.poll(() => headingRule(page), { timeout: 20_000 }).toBe("double");
    expect(await hostStyleMenus(page).count()).toBe(1);
    expect(await hostStyleMenus(page).inputValue()).toBe("magazine");
    await page.close();
  });
});
