// The site's search key, `/`, in the playground, in the installed Chrome, built and served as the site is: it opens
// search from the page, and is a character in the editor, which is in the Developer Tools' shadow root, where a key
// reaches the page's listener as the shadow root's host.
import { hostStyles } from "@compmd/devtools/vite";
import { compmd } from "@compmd/vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { readFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Browser } from "playwright-core";
import { build, preview, type InlineConfig, type PreviewServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const EDITOR = join(import.meta.dirname, "..");
const OUT = join(import.meta.dirname, ".out", "search-key");
const PORT = 4246;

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

describe("the search key, `/`", () => {
  it("is a character in the editor, and opens search from the rest of the page", async () => {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${String(PORT)}/?doc=kyoto`);
    const editor = page.locator(".text-area textarea");
    await expect.poll(() => editor.inputValue(), { timeout: 20_000 }).toContain("# {{md.doc.title}}");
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
