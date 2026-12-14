// The conformance page, end to end: built as the site builds it, with its own configuration (`conformance.build.ts`),
// in the installed Chrome and in WebKit. It draws `conformance/traceability.comp.md` with the CSVs beside it, as
// `cargo make traceability` wrote them, and its links go where they work from the site. GitHub is the test's
// (`route`): a link the reader follows there opens a tab, which the test only reads the address of.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { clickIn, settled } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type Frame, type Page } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { conformanceConfig } from "./site-config.ts";

const CONFORMANCE = join(import.meta.dirname, "../../../conformance");
const PORT = 4248;
const ORIGIN = `http://localhost:${String(PORT)}`;
const PAGE = `${ORIGIN}/conformance/`;
const GITHUB = "https://github.com/";
const ICON = readFileSync(join(import.meta.dirname, "../../../branding/icon.svg"));

/**
 * `step`, with how long it took printed under `label`, so a run that times out shows which step it was in
 * (CMD-717: a test timed out on CI, and nothing said where).
 */
async function timed<T>(label: string, step: () => Promise<T>): Promise<T> {
  const start = performance.now();
  try {
    return await step();
  } finally {
    // On stderr itself: Vitest keeps a passing test's console to itself.
    process.stderr.write(`${label}: ${String(Math.round(performance.now() - start))} ms\n`);
  }
}

/** Where the clicks a test makes are seen, in the page and in a frame, kept in each for `clicksSeen`. */
interface ClickLog {
  clicksSeen?: string[];
}

/**
 * Keeps, in `page` and in `frame`, what a click does on its way to a tab: where it lands (the frame, or the page under
 * it, where Chrome can send a click just after the frame moved), and each `window.open` with whether the page still had
 * the reader's activation, without which Chrome opens nothing (CMD-724: on CI, a click opened no tab, and nothing said
 * why).
 */
async function watchClicks(page: Page, frame: Frame): Promise<void> {
  await page.evaluate(() => {
    const log: string[] = [];
    (globalThis as ClickLog).clicksSeen = log;
    document.addEventListener("click", (event) => log.push(`the page got a click on ${(event.target as Element).tagName}`), true);
    const open = window.open.bind(window);
    window.open = (...args) => {
      log.push(`the page opened ${String(args[0])}, its activation ${navigator.userActivation.isActive ? "active" : "gone"}`);
      return open(...args);
    };
  });
  await frame.evaluate(() => {
    const log: string[] = [];
    (globalThis as ClickLog).clicksSeen = log;
    document.addEventListener("click", (event) => log.push(`the frame got a${event.isTrusted ? "" : "n untrusted"} click on ${(event.target as Element).tagName}`), true);
  });
}

/** What `watchClicks` saw, the page's then the frame's. */
async function clicksSeen(page: Page, frame: Frame): Promise<string[]> {
  const read = () => (globalThis as ClickLog).clicksSeen ?? [];
  return [...(await page.evaluate(read)), ...(await frame.evaluate(read).catch(() => ["the frame was gone"]))];
}

/** The rows of a CSV of the conformance folder, its header left out. */
const rowsOf = (file: string): number => readFileSync(join(CONFORMANCE, file), "utf8").trimEnd().split("\n").length - 1;

let site: PreviewServer;

beforeAll(async () => {
  site = await preview(conformanceConfig(PORT));
});

afterAll(async () => {
  await site.close();
});

/** The frame whose content matches `selector`, once there is one. */
async function frameWith(page: Page, selector: string): Promise<Frame> {
  let found: Frame | undefined;
  await expect
    .poll(
      async () => {
        for (const frame of page.frames()) if ((await frame.locator(selector).count().catch(() => 0)) > 0) found = frame;
        return found !== undefined;
      },
      { timeout: 4_000 },
    )
    .toBe(true);
  return found as Frame;
}

const BROWSERS: [string, () => Promise<Browser>][] = [
  ["Chrome", async () => guardOutside(await chromium.launch({ channel: "chrome", headless: true }))],
  ["WebKit", async () => guardOutside(await webkit.launch({ headless: true }))],
];

describe.each(BROWSERS)("in %s", (name, launch) => {
  let browser: Browser;

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  beforeAll(async () => {
    browser = await launch();
  });

  afterAll(async () => {
    await browser.close();
  });

  /**
   * The page, with GitHub answered by the test; the console's errors, and the addresses the page failed to load, kept in
   * `errors`.
   */
  async function opened(errors: string[] = []): Promise<Page> {
    const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    // Every wait of Playwright's waits at most the guide's 4 s, so a step that hangs fails at its own wait, named.
    context.setDefaultTimeout(4_000);
    await context.route(`${GITHUB}**`, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>GitHub</title>" }));
    // The site's spec page, which this page's build doesn't hold.
    await context.route(`${ORIGIN}/spec/`, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Spec</title>" }));
    // The site's logo, which its build assembles beside the pages (`scripts/assemble.ts`) and this page's build doesn't.
    await context.route(`${ORIGIN}/logo/icon.svg`, (route) => route.fulfill({ status: 200, contentType: "image/svg+xml", body: ICON }));
    const page = await context.newPage();
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("response", (response) => {
      if (response.status() >= 400) errors.push(`${String(response.status())} ${response.url()}`);
    });
    await page.goto(PAGE);
    return page;
  }

  it("draws the traceability matrix from the conformance folder's files, with the site's header and no Inspector", async () => {
    const errors: string[] = [];
    const page = await opened(errors);
    await expect.poll(() => page.getByRole("heading", { name: "Conformance traceability", level: 1 }).count(), { timeout: 4_000 }).toBe(1);
    const counts = (subject: string) => page.locator(".traceability p", { hasText: `${subject}: ` }).textContent();
    await expect.poll(() => counts("Sections")).toContain(`Sections: ${String(rowsOf("traceability-sections.csv"))},`);
    expect(await counts("Diagnostic codes")).toContain(`Diagnostic codes: ${String(rowsOf("traceability-codes.csv"))},`);
    expect(await counts("Examples")).toContain(`Examples: ${String(rowsOf("traceability-examples.csv"))},`);
    expect(await page.locator("header.site a[aria-current=page]").textContent()).toBe("Spec");
    expect(await page.getByRole("tab").count()).toBe(0);
    await frameWith(page, "figure svg, svg");
    await frameWith(page, ".gridjs-table");
    expect(errors).toEqual([]);
    await page.context().close();
  });

  it("links the spec to the site's spec page, and the set's README to the repository, in the page's own tab", async () => {
    const page = await opened();
    const spec = page.getByRole("link", { name: "the spec", exact: true });
    await expect.poll(() => spec.count(), { timeout: 4_000 }).toBe(1);
    expect(await page.getByRole("link", { name: "conformance set", exact: true }).getAttribute("href")).toBe(`${GITHUB}comp-markdown/compmd/blob/main/conformance/README.md`);
    await Promise.all([page.waitForURL(`${ORIGIN}/spec/`, { waitUntil: "commit" }), spec.click()]);
    await page.context().close();
  });

  it("links a table's case to its folder in the repository, in a tab of its own", async () => {
    const step = (label: string) => `in ${name}, a table's case: ${label}`;
    const page = await timed(step("the page opened"), () => opened());
    const frame = await timed(step("a frame with a table's link"), () => frameWith(page, ".gridjs-table a"));
    const link = frame.locator(".gridjs-table a").first();
    const caseName = (await link.textContent()) ?? "";
    expect(caseName).toMatch(/^[a-z-]+\/[a-z0-9-]+/);
    // The page settled: its uses drawn and their frames in their boxes, so the frame doesn't move under the click.
    await timed(step("the page settled"), () => settled(page));
    // From the page: a browser doesn't paint a frame out of view, so nothing in it would settle to be clicked.
    await timed(step("the frame scrolled into view"), async () => (await frame.frameElement()).scrollIntoViewIfNeeded());
    await watchClicks(page, frame);
    const tab = await timed(step("the link clicked and its tab opened"), async () => {
      const opening = page.context().waitForEvent("page", { timeout: 4_000 }).catch(() => undefined);
      await clickIn(link);
      const opened = await opening;
      if (opened === undefined) throw new Error(`No tab opened after the click. Seen: ${(await clicksSeen(page, frame)).join("; ") || "nothing"}.`);
      return opened;
    });
    await timed(step("the tab at the case's folder"), () => tab.waitForURL(`${GITHUB}comp-markdown/compmd/blob/main/conformance/${caseName}`));
    await page.context().close();
  });
});
