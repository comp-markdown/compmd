// The pack on a page (`page.comp.md`), served as `compmd-pack preview` serves the demo and rendered as a host renders it: in host mode,
// each diagram in a strict frame of its own with the pack's built module loaded by URL, in Chrome and WebKit, in light and dark.
// Every diagram draws, the one Mermaid can't read shows its code and is reported as W118 with what Mermaid found, the
// frame takes the page's colour scheme, and the strict policy refuses nothing Mermaid does. The page has only the
// diagrams these tests read, since each frame loads all of Mermaid (CMD-814); `demo.test.ts` draws the whole demo. One
// page per browser, loaded once: a test that changes it (zoom, print, scheme) puts it back.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { problemsOn, reported, settled } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type ElementHandle, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { drawing, frameWith, pageReport } from "./drawn-page.ts";
import { LoadSteps } from "./load-steps.ts";
import { wheelReport } from "./wheel-report.ts";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4221;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

/** The diagram computed from the document's data, a leaf, no wider than its column. */
const STEPS = "The steps: draft, review, published";
/** The diagram wider than its column, laid out with ELK, which the box's controls zoom. */
const WIDE = "A newsletter's long road, from an idea to the archive, in eleven steps";
/** The diagram in a box smaller than it. */
const SHORT = "Draft, then review, then published, in a short box";
const LABELS = [STEPS, WIDE, SHORT];

let server: PreviewServer;

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT, document: "test/page.comp.md" });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/**
 * How long `beforeAll` has to load the page and see every diagram drawn: under vitest's 10 s for a hook, so a step that
 * takes too long ends in its report (`LoadSteps`), not in a bare timeout.
 */
const LOAD_BUDGET = 9_000;

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let problems: string[];
  /** How many diagrams the page showed as soon as `settled` said it had settled. */
  let drawnAtSettling: number;

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  // Everything the page says, for a diagram that never draws (`frameWith`).
  const log: string[] = [];

  // The page in light, loaded once and every diagram drawn, with what the browser says went wrong in it. Each step is
  // timed, all within LOAD_BUDGET: one still running then is reported, with the time each step before it took (CMD-814).
  beforeAll(async () => {
    let opened: Page | undefined;
    const steps = new LoadSteps(LOAD_BUDGET, async () => (opened === undefined ? "" : pageReport(opened, log)));
    await steps.run("launch", async () => {
      browser = guardOutside(await type.launch({ headless: true, ...options }));
    });
    page = opened = await steps.run("open a page", () => browser.newPage({ colorScheme: "light" }));
    problems = problemsOn(page);
    page.on("pageerror", (error) => log.push(`pageerror: ${error.message}`));
    page.on("console", (message) => log.push(`${message.type()}: ${message.text()} (${message.location().url})`));
    await steps.run("load", () => page.goto(`http://localhost:${String(PORT)}/`));
    await steps.run("settle", () => settled(page));
    drawnAtSettling = await steps.run("count the drawings", async () => (await Promise.all(page.frames().map((frame) => frame.locator('[role="img"] svg').count()))).reduce((sum, count) => sum + count, 0));
    for (const label of LABELS) await steps.run(`draw "${label}"`, () => frameWith(page, drawing(label), log, steps.deadline));
  });

  // WebKit can take more than vitest's 10 s to close with the drawn page still open, on a busy runner.
  afterAll(async () => {
    await browser.close();
  }, 30_000);

  /** The wide diagram's frame, its box and the box's controls. */
  async function wide() {
    const frame = await frameWith(page, drawing(WIDE));
    const frameElement = (await frame.frameElement()) as ElementHandle<HTMLIFrameElement>;
    const box = page.locator(".compmd-has-controls").filter({ has: page.getByRole("button", { name: `Zoom in on ${WIDE}`, exact: true }) });
    const button = (name: string) => box.getByRole("button", { name, exact: true });
    const shownWidth = () => frameElement.evaluate((element) => element.getBoundingClientRect().width);
    return { frame, frameElement, box, button, shownWidth };
  }

  /**
   * The wide diagram's box back as the page starts it, whatever a test left: on screen, not expanded, the hand tool off,
   * fitted to the box and scrolled to its start. It waits until the box says so, so the next test starts from there.
   */
  async function resetWide() {
    const { box, button, shownWidth } = await wide();
    const view = box.locator(".compmd-view");
    const expanded = () => box.evaluate((element) => element.matches(":popover-open"));
    await page.emulateMedia({ media: "screen" });
    if (await expanded()) {
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await expect.poll(expanded).toBe(false);
    }
    await box.hover();
    const pan = button(`Pan ${WIDE} by dragging`);
    if ((await pan.getAttribute("aria-pressed")) === "true") await pan.click();
    await expect.poll(() => pan.getAttribute("aria-pressed")).toBe("false");
    await button(`Fit ${WIDE} to the box`).click();
    await view.evaluate((element) => (element.scrollLeft = 0));
    await expect.poll(async () => (await shownWidth()) <= (await view.evaluate((element) => element.clientWidth)) + 0.5).toBe(true);
  }

  // `settled`'s own test: Mermaid is the slowest pack to draw, so a page that settles while still empty shows here.
  it("has drawn every diagram once it has settled", () => {
    expect(drawnAtSettling).toBe(LABELS.length);
  });

  it("draws every diagram, as a block and as a leaf, with nothing refused", async () => {
    const svgOf = async (label: string) => (await frameWith(page, drawing(label))).locator(drawing(label)).innerHTML();
    expect(await svgOf(WIDE)).toContain("Fact check");
    expect(await svgOf(STEPS)).toContain("Published");
    expect(problems).toEqual([]);
  });

  it("draws a diagram wider than its column at its natural size, and starts it fitted to its box", async () => {
    const { frame, frameElement } = await wide();
    const sizes = await frame.locator(drawing(WIDE)).evaluate((svg) => ({ svg: svg.getBoundingClientRect().width, natural: Number.parseFloat(svg.style.maxWidth) }));
    expect(Math.abs(sizes.svg - sizes.natural)).toBeLessThanOrEqual(1);
    // A rendered block has controls (spec §7.7): the frame takes the diagram's natural width, and the box's view, in
    // the page, starts it fitted (`zoom`'s default, §9.2), scaled down to the box with nothing to scroll.
    const view = () =>
      frameElement.evaluate((element) => {
        const scroller = element.closest(".compmd-view") as HTMLElement;
        return { box: scroller.clientWidth, shown: Math.round(element.getBoundingClientRect().width), scrolls: scroller.scrollWidth > scroller.clientWidth };
      });
    await expect.poll(async () => (await view()).shown).toBeLessThanOrEqual((await view()).box);
    expect(sizes.natural).toBeGreaterThan((await view()).box);
    expect((await view()).scrolls).toBe(false);
    // A diagram that fits is placed as before: no wider than its box.
    const small = await frameWith(page, drawing(STEPS));
    expect(await small.locator(drawing(STEPS)).evaluate((svg) => svg.getBoundingClientRect().width <= (svg.parentElement as HTMLElement).clientWidth)).toBe(true);
  });

  // The box's controls on a framed diagram (docs/box-controls.md, decisions 4 and 5): the frame is scaled from outside,
  // its document told nothing, scrolling over it pans the box's view, the hand tool's layer lies over it, and expanding
  // the box doesn't load it again.
  it("zooms a diagram wider than its column, pans it by scrolling and by the hand tool, and expands it, its frame told nothing", async () => {
    const { frame, frameElement, box, button, shownWidth } = await wide();
    const view = box.locator(".compmd-view");
    const scrollLeft = () => view.evaluate((element) => element.scrollLeft);
    // What the frame's window is, the changes to it a zoom would make (its width or its pixel ratio; its height follows
    // its own drawing), and a mark on its document, which a document loaded again wouldn't have. A ratio counts past
    // float rounding only: while the box's view scrolls smoothly over the scaled frame, Chrome may set its ratio to
    // 0.9999996 and back within a frame (measured, CMD-679), and WebKit's may be 0.99999994 after a zoom (CMD-849).
    // A zoom told to the frame would change it by far more.
    const ratioRounding = 1e-6;
    await frame.evaluate((rounding) => {
      const marked = globalThis as unknown as { told: number; marked: boolean };
      marked.told = 0;
      marked.marked = true;
      let last = { width: innerWidth, ratio: devicePixelRatio };
      addEventListener("resize", () => {
        if (innerWidth !== last.width || Math.abs(devicePixelRatio - last.ratio) > rounding) marked.told += 1;
        last = { width: innerWidth, ratio: devicePixelRatio };
      });
    }, ratioRounding);
    const frameWindow = () =>
      frame.evaluate(() => {
        const { told, marked } = globalThis as unknown as { told: number; marked: boolean };
        return { width: innerWidth, ratio: devicePixelRatio, told, marked };
      });
    const before = await frameWindow();
    const expectFrameToldNothing = async () => {
      const now = await frameWindow();
      expect(now).toEqual({ ...before, ratio: now.ratio });
      expect(Math.abs(now.ratio - before.ratio)).toBeLessThanOrEqual(ratioRounding);
    };
    const natural = await shownWidth();

    try {
      await box.hover();
      await button(`Zoom in on ${WIDE}`).click();
      await expect.poll(shownWidth).toBeCloseTo(natural * 1.25, 0);
      await expectFrameToldNothing();

      // A wheel over the frame scrolls the box's view, which the frame's document chains to.
      await view.evaluate((element) => (element.scrollLeft = 0));
      const at = (await frameElement.boundingBox()) as { x: number; y: number; height: number };
      const middle = { x: at.x + 100, y: at.y + at.height / 2 };
      const whereItWent = await wheelReport({ page, frame, frameElement, view });
      await page.mouse.move(middle.x, middle.y);
      await page.mouse.wheel(200, 0);
      try {
        await expect.poll(scrollLeft).toBeGreaterThan(0);
      } catch (error) {
        throw new Error(`The wheel didn't scroll the box's view. ${await whereItWent(middle)}`, { cause: error });
      }
      // A wheel scrolls smoothly in WebKit on Linux: the view is read once it has come to rest.
      await expect
        .poll(async () => {
          const first = await scrollLeft();
          await page.waitForTimeout(100);
          return (await scrollLeft()) === first;
        })
        .toBe(true);

      // The hand tool's layer is over the frame, and dragging it pans the view. Zoomed once from fit, the view scrolls
      // a quarter of its width: the drag starts at its left edge.
      await button(`Pan ${WIDE} by dragging`).click();
      await view.evaluate((element) => (element.scrollLeft = 0));
      const left = await scrollLeft();
      const shown = (await view.boundingBox()) as { x: number; y: number; width: number; height: number };
      const start = { x: shown.x + shown.width / 2, y: shown.y + shown.height / 2 };
      // The page may be in a shadow root, which a point in the document finds only the host of.
      expect(await view.evaluate((element, { x, y }) => (element.getRootNode() as Document | ShadowRoot).elementFromPoint(x, y)?.className, start)).toBe("compmd-hand");
      await page.mouse.move(start.x + 150, start.y);
      await page.mouse.down();
      await page.mouse.move(start.x, start.y, { steps: 5 });
      await page.mouse.up();
      await expect.poll(scrollLeft).toBeCloseTo(left + 150, 0);

      // Expanded over the window, the diagram fits it, in the same document.
      await button(`Expand ${WIDE}`).click();
      await expect.poll(() => box.evaluate((element) => element.matches(":popover-open"))).toBe(true);
      await expect.poll(shownWidth).toBeLessThanOrEqual(await view.evaluate((element) => element.clientWidth));
      // Escape turns the hand tool off, then closes the box. The pointer leaves the toolbar first: a tooltip it shows
      // would take the first Escape.
      const expanded = (await view.boundingBox()) as { x: number; y: number; width: number; height: number };
      await page.mouse.move(expanded.x + expanded.width / 2, expanded.y + expanded.height / 2);
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await expect.poll(() => box.evaluate((element) => element.matches(":popover-open"))).toBe(false);
      await expectFrameToldNothing();
    } finally {
      await resetWide();
    }
  });

  // On paper (docs/box-controls.md, decision 9) a drawing prints whole, fitted to the column, however it was zoomed:
  // the frame keeps the diagram's natural width, scaled from outside, as zooming is.
  it.each([false, true])("prints a diagram wider than its column whole, fitted to the column, zoomed in first: %s", async (zoomed) => {
    const { frame, frameElement, box, button, shownWidth } = await wide();
    const natural = await shownWidth();
    try {
      if (zoomed) {
        await box.hover();
        await button(`Zoom in on ${WIDE}`).click();
        await expect.poll(shownWidth).toBeCloseTo(natural * 1.25, 0);
      }
      const screen = await shownWidth();

      // On paper the toolbar is gone, so the box is found from the frame.
      await page.emulateMedia({ media: "print" });
      const shown = () =>
        frameElement.evaluate((element) => {
          const view = element.closest(".compmd-view") as HTMLElement;
          return { frame: element.getBoundingClientRect(), column: view.clientWidth, box: view.getBoundingClientRect().height };
        });
      await expect.poll(async () => (await shown()).frame.width).toBeLessThanOrEqual((await shown()).column + 0.5);
      const printed = await shown();
      expect(printed.frame.width).toBeCloseTo(printed.column, 0);
      // The frame's document is as wide as the diagram: nothing of it is cut off.
      expect(await frame.evaluate(() => innerWidth)).toBeGreaterThanOrEqual(Math.floor(natural));
      // The box is as tall as the diagram it shows, scaled.
      expect(printed.box).toBeCloseTo(printed.frame.height, 0);

      await page.emulateMedia({ media: "screen" });
      await expect.poll(shownWidth).toBeCloseTo(screen, 0);
    } finally {
      await resetWide();
    }
  });

  it("fits a diagram in a box the author sized, smaller than the diagram: no natural size kept, nothing to scroll", async () => {
    const frame = await frameWith(page, drawing(SHORT));
    const rem = await frame.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).fontSize));
    const sizes = await frame.locator(drawing(SHORT)).evaluate((svg) => {
      const scroller = svg.parentElement as HTMLElement;
      const drawn = (svg.querySelector("g") as SVGGElement).getBoundingClientRect();
      return { minWidth: (svg as SVGSVGElement).style.minWidth, drawnHeight: drawn.height, boxHeight: scroller.clientHeight, scrolls: scroller.scrollWidth > scroller.clientWidth };
    });
    expect(sizes.minWidth).toBe("");
    expect(Math.abs(sizes.boxHeight - 3 * rem)).toBeLessThanOrEqual(1);
    expect(sizes.drawnHeight).toBeLessThanOrEqual(sizes.boxHeight + 1);
    expect(sizes.scrolls).toBe(false);
  });

  // That each frame is its content's height is `@compmd/sandbox`'s test, and create-pack's for the test page.
  it("shows the code of a diagram Mermaid can't read, and reports what Mermaid found as W118", async () => {
    const frame = await frameWith(page, "pre >> text=A -->");
    expect(await frame.locator("pre", { hasText: "A -->" }).count()).toBe(1);
    await expect.poll(() => page.evaluate(reported), { timeout: 4_000 }).toEqual([expect.stringMatching(/^W118 mermaid shows its fallback in frame \d+: Mermaid couldn't read this diagram: /)]);
  });

  it("draws with Mermaid's dark theme, in a frame that takes the page's dark scheme, and back when switched", async () => {
    const fill = async () => (await frameWith(page, drawing(STEPS))).locator(".node rect, .node path").first().evaluate((step) => getComputedStyle(step).fill);
    const lightFill = await fill();
    // The page's own switch: the frame and its diagrams follow it, with no render. The switch takes the settled mark
    // off at once, and the page settles again once every frame has drawn in the new scheme (`scheme` is a change each
    // frame answers), however long the diagrams take to draw again. Put back to light, and waited for, even when the
    // test fails.
    const switchTo = async (scheme: "light" | "dark") => {
      await page.getByLabel("Colour scheme").selectOption(scheme);
      await page.locator("[data-compmd-settled]").first().waitFor({ state: "attached" });
    };
    try {
      await switchTo("dark");
      expect(await fill()).not.toBe(lightFill);
      const frame = await frameWith(page, drawing(STEPS));
      expect(await frame.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("dark");
    } finally {
      await switchTo("light");
      expect(await fill()).toBe(lightFill);
    }
    // The diagram Mermaid can't read fails again at each scheme: it is reported once.
    expect(await page.evaluate(reported)).toEqual([expect.stringMatching(/^W118 mermaid shows its fallback /)]);
  });
});
