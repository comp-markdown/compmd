// A post open in Chrome and WebKit while `cblo dev` runs: saved, the page follows, with no reload by hand.

import type { Server } from "node:http";
import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { chromium, webkit, type Browser, type BrowserType, type LaunchOptions } from "playwright";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { RELOAD_PATH } from "../src/reload-events.ts";
import { serve } from "../src/serve.ts";
import { post, writeBlog } from "../src/test-blog.ts";

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

let dir: string;
let server: Server;
let origin: string;

beforeAll(async () => {
  dir = await writeBlog();
  server = await serve(dir, 0, { drafts: true });
  const address = server.address();
  origin = `http://localhost:${String(typeof address === "object" && address ? address.port : 0)}`;
});

afterAll(async () => {
  server.close();
  await rm(dir, { recursive: true, force: true });
});

describe.each(BROWSERS)("a post open in %s", (name, type, options) => {
  let browser: Browser;

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
  });

  afterAll(async () => {
    await browser.close();
  });

  it("follows a save of the post", async () => {
    // A text of this save's own, so the test holds when it runs again on the same blog.
    const saved = `Saved in ${name} at ${String(Date.now())}.`;
    const page = await browser.newPage();
    // The page's stream opens once its script runs; a save before it would go untold. Its response comes once the
    // server counts it among the pages it tells.
    const streaming = page.waitForResponse((response) => response.url().endsWith(RELOAD_PATH), { timeout: 4_000 });
    await page.goto(`${origin}/blog/first/`);
    expect(await page.locator(".post-body").innerText()).not.toContain(saved);
    await streaming;
    await writeFile(join(dir, "posts/first.comp.md"), post({ title: "First", date: "2026-11-01", summary: "The first post." }, `${saved}\n`));
    await expect.poll(() => page.locator(".post-body").innerText(), { timeout: 4_000 }).toContain(saved);
    await page.close();
  });
});
