// The pack's demo (`demo.comp.md`), as `compmd-pack preview` serves it: every diagram of its examples draws. In Chrome
// only: its nine frames each load all of Mermaid, one after another on WebKit's one thread, which a busy CI runner takes
// longer over than a hook may (CMD-814). `page.test.ts` checks the pack in both browsers, on a page of fewer diagrams.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
import { chromium, type Browser, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { drawing, frameWith } from "./drawn-page.ts";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4229;

const LABELS = [
  "Draft, then review, then published",
  "The reader asks the host for a page, and the host answers",
  "The steps: draft, review, published",
  "A request goes through the cache, then the server",
  "Idea, then plan",
  "Draft, then review, then published, in a short box",
  "Idea, then plan, at the start of its box",
  "A newsletter's long road, from an idea to the archive, in eleven steps",
];

let server: PreviewServer;
let browser: Browser;
let page: Page;
let problems: string[];

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT });
  browser = guardOutside(await chromium.launch({ headless: true, channel: "chrome" }));
  page = await browser.newPage({ colorScheme: "light" });
  problems = problemsOn(page);
  await page.goto(`http://localhost:${String(PORT)}/`);
  for (const label of LABELS) await frameWith(page, drawing(label), problems);
}, 120_000);

afterAll(async () => {
  await browser.close();
  await server.close();
});

afterEach(() => {
  expect(outsideOf(browser)).toEqual([]);
});

describe("the demo", () => {
  it("draws every diagram, with nothing refused", async () => {
    const sequence = drawing("The reader asks the host for a page, and the host answers");
    expect(await (await frameWith(page, sequence)).locator(sequence).innerHTML()).toContain("Open the page");
    expect(problems).toEqual([]);
  });

  it("reports only the diagram Mermaid can't read", async () => {
    await expect.poll(() => page.evaluate(reported), { timeout: 4_000 }).toEqual([expect.stringMatching(/^W118 mermaid shows its fallback in frame \d+: /)]);
  });
});
