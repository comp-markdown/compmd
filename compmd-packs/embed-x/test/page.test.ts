// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, the pack permissive with
// X's embeds' origin (`compmd.config.json`), in Chrome and WebKit. Every request to X is recorded and none goes out:
// the host's page opens each post, a page this test stands in for, as the page draws, with no browser feature. On paper
// each use prints its fallback, the link.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { PLAYER_PAGES, problemsOn, providerFrame, providerFrameCount } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4270;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

/** The demo's posts' labels, in order. */
const LABELS = ["just setting up my twttr", "The same post, in a shorter box"];

/** Any address of X's. */
const X = /^https:\/\/([^/]+\.)?(x|twitter|twimg)\.com\//;

const POST = "https://platform.twitter.com/embed/Tweet.html?id=20&dnt=true";

let server: PreviewServer;

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let problems: string[];
  /** Every request to X the page made, the posts' frames' included. */
  const requests: string[] = [];

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
    const context = await browser.newContext({ colorScheme: "light" });
    await context.route(X, (route) => {
      requests.push(route.request().url());
      return route.request().url() === POST ? route.fulfill({ contentType: "text/html", body: '<!doctype html><title>Post</title><p id="post">The post</p>' }) : route.abort();
    });
    page = await context.newPage();
    problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
  });

  afterAll(async () => {
    await browser.close();
  });

  /** Where the provider's pages are, which the host's page frames through its player page. */
  const PROVIDER = "https://platform.twitter.com/";

  it("opens each post as the page draws, asked not to track the reader, with no reader's click and no browser feature", async () => {
    await expect.poll(() => providerFrameCount(page, PROVIDER)).toBe(LABELS.length);
    const post = providerFrame(page, 0, PROVIDER);
    expect(await post.getAttribute("src")).toBe(POST);
    expect(await post.getAttribute("allow")).toBe("");
    await expect.poll(() => requests).toEqual([POST, POST]);
    expect(await post.contentFrame().locator("#post").textContent()).toBe("The post");
    expect(problems).toEqual([]);
  });

  it("shows a post 600 pixels high, and a use's height in place of it", async () => {
    const height = async (n: number) => Math.round((await providerFrame(page, n, PROVIDER).boundingBox())?.height ?? 0);
    await expect.poll(() => height(0)).toBe(600);
    await expect.poll(() => height(1)).toBe(256);
  });

  it("prints each use's fallback, the link, never the facade or the post", async () => {
    const printing = () => page.evaluate(() => matchMedia("print").matches);
    try {
      await page.emulateMedia({ media: "print" });
      await expect.poll(printing).toBe(true);
      for (const label of LABELS) await expect.poll(() => page.getByRole("link", { name: label }).isVisible()).toBe(true);
      expect(await page.locator(PLAYER_PAGES).first().isVisible()).toBe(false);
    } finally {
      await page.emulateMedia({ media: "screen" });
      await expect.poll(printing).toBe(false);
    }
  });
});
