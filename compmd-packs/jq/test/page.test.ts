// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, each query in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. Every query runs over the
// document's data (its frontmatter, a data file, a computed leaf) and shows what jq outputs; the one jq can't run shows
// its query and is reported with jq's message.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4253;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

/** What the demo's queries output, in its order. */
const OUTPUTS = [
  "Mara Quill\nTomas Reyes\nInes Okafor",
  '[\n  {\n    "number": 41,\n    "title": "Spring tides"\n  },\n  {\n    "number": 42,\n    "title": "The harbour wall"\n  }\n]',
  "ANA\nBO\nCHIDI",
  '[\n  {\n    "harbour": "North Pier",\n    "sailings": 2\n  },\n  {\n    "harbour": "Quay",\n    "sailings": 3\n  }\n]',
  "205",
];

let server: PreviewServer;

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The text of every output on `page`, from all its frames. */
async function outputsOn(page: Page): Promise<string[]> {
  const texts = await Promise.all(page.frames().map((frame) => frame.locator("pre.jq-output").allTextContents().catch(() => [])));
  return texts.flat();
}

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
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

  it("shows what each query outputs over the document's data, and reports the one jq can't run with jq's message", async () => {
    const page = await browser.newPage();
    const problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    await expect.poll(async () => (await outputsOn(page)).sort(), { timeout: 4_000 }).toEqual([...OUTPUTS].sort());
    await expect.poll(() => page.evaluate(reported), { timeout: 4_000 }).toEqual([expect.stringMatching(/^W118 jq shows its fallback in frame \d+: jq: error \(at \/dev\/stdin:0\): Cannot index number with string \("harbour"\)/)]);
    expect(problems).toEqual([]);
    await page.close();
  });
});
