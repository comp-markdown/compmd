// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, each diagram in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit, in light and dark. Every diagram of the demo's examples draws, the one Mermaid
// can't read shows its code and is reported as W118 with what Mermaid found, the frame takes the page's colour scheme,
// and the strict policy refuses nothing Mermaid does.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type ElementHandle, type Frame, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4221;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

const LABELS = [
  "Draft, then review, then published",
  "The reader asks the host for a page, and the host answers",
  "The steps: draft, review, published",
  "A request goes through the cache, then the server",
  "Idea, then plan",
  "A newsletter's long road, from an idea to the archive, in eleven steps",
];

let server: ViteDevServer;

beforeAll(async () => {
  server = await servePack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/**
 * The frame whose content matches `selector`, once there is one. On a timeout the error names `selector`, the page's
 * frames and `log`, what the page said meanwhile, since a frame that never draws says nothing else.
 */
async function frameWith(page: Page, selector: string, log: readonly string[] = []): Promise<Frame> {
  let found: Frame | undefined;
  try {
    await expect
      .poll(
        async () => {
          // The frames alone: the page shows each example's source, which has the diagrams' code too.
          for (const frame of page.frames().filter((frame) => frame !== page.mainFrame())) if ((await frame.locator(selector).count().catch(() => 0)) > 0) found = frame;
          return found !== undefined;
        },
        { timeout: 30_000 },
      )
      .toBe(true);
  } catch (error) {
    const frames = page.frames().map((frame) => frame.url());
    // A frame the host's page stopped says so only in the page's Console.
    const diagnostics = await page.evaluate(reported).catch(() => []);
    throw new Error(
      `No frame has ${selector} after 30 s. The page's ${String(frames.length)} frames: ${frames.join(", ")}. Its diagnostics: ${diagnostics.length > 0 ? diagnostics.join(" | ") : "none"}. What it logged: ${log.length > 0 ? log.join(" | ") : "nothing"}`,
      { cause: error },
    );
  }
  return found as Frame;
}

/** The drawing labelled `label`. */
const drawing = (label: string) => `[role="img"][aria-label="${label}"] svg`;

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  // The page in light, opened by the first test that needs it and kept: no test changes it, and opening it waits for
  // Mermaid to draw every diagram. Inside a test, since waiting for the diagrams polls.
  let lightOnce: Promise<{ page: Page; problems: string[] }> | undefined;
  const lightPage = () => (lightOnce ??= open("light"));

  beforeAll(async () => {
    browser = await type.launch({ headless: true, ...options });
  });

  afterAll(async () => {
    await browser.close();
  });

  /** The page in `scheme` once every diagram is drawn, with what the browser says went wrong in it. */
  async function open(scheme: "light" | "dark"): Promise<{ page: Page; problems: string[] }> {
    const page = await browser.newPage({ colorScheme: scheme });
    const problems = problemsOn(page);
    // Everything the page says, for a diagram that never draws (`frameWith`).
    const log: string[] = [];
    page.on("pageerror", (error) => log.push(`pageerror: ${error.message}`));
    page.on("console", (message) => log.push(`${message.type()}: ${message.text()} (${message.location().url})`));
    await page.goto(`http://localhost:${String(PORT)}/`);
    for (const label of LABELS) await frameWith(page, drawing(label), log);
    return { page, problems };
  }

  it("draws every diagram, as a block and as a leaf, with nothing refused", async () => {
    const { page, problems } = await lightPage();
    const svgOf = async (label: string) => (await frameWith(page, drawing(label))).locator(drawing(label)).innerHTML();
    expect(await svgOf(LABELS[1] ?? "")).toContain("Open the page");
    expect(await svgOf(LABELS[2] ?? "")).toContain("Published");
    expect(problems).toEqual([]);
  }, 60_000);

  it("keeps a diagram wider than its column at its natural size, and scrolls it", async () => {
    const { page } = await lightPage();
    const label = LABELS[5] ?? "";
    const frame = await frameWith(page, drawing(label));
    const sizes = await frame.locator(drawing(label)).evaluate((svg) => ({ svg: svg.getBoundingClientRect().width, natural: Number.parseFloat(svg.style.maxWidth) }));
    expect(Math.abs(sizes.svg - sizes.natural)).toBeLessThanOrEqual(1);
    // A rendered block has controls (spec §7.7): the frame takes the diagram's natural width, and the box's view, in
    // the page, scrolls it.
    const frameElement: ElementHandle<HTMLIFrameElement> = (await frame.frameElement()) as ElementHandle<HTMLIFrameElement>;
    const view = await frameElement.evaluate((element) => {
      const scroller = element.closest(".compmd-view") as HTMLElement;
      return { box: scroller.clientWidth, scrolls: scroller.scrollWidth > scroller.clientWidth };
    });
    expect(sizes.natural).toBeGreaterThan(view.box);
    expect(view.scrolls).toBe(true);
    // A diagram that fits is placed as before: no wider than its box.
    const small = await frame.locator(drawing(LABELS[0] ?? "")).count();
    if (small > 0) expect(await frame.locator(drawing(LABELS[0] ?? "")).evaluate((svg) => svg.getBoundingClientRect().width <= (svg.parentElement as HTMLElement).clientWidth)).toBe(true);
  }, 60_000);

  it("fits a diagram in a box the author sized, smaller than the diagram: no natural size kept, nothing to scroll", async () => {
    const { page } = await lightPage();
    const label = "Draft, then review, then published, in a short box";
    const frame = await frameWith(page, drawing(label));
    const rem = await frame.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).fontSize));
    const sizes = await frame.locator(drawing(label)).evaluate((svg) => {
      const scroller = svg.parentElement as HTMLElement;
      const drawn = (svg.querySelector("g") as SVGGElement).getBoundingClientRect();
      return { minWidth: (svg as SVGSVGElement).style.minWidth, drawnHeight: drawn.height, boxHeight: scroller.clientHeight, scrolls: scroller.scrollWidth > scroller.clientWidth };
    });
    expect(sizes.minWidth).toBe("");
    expect(Math.abs(sizes.boxHeight - 3 * rem)).toBeLessThanOrEqual(1);
    expect(sizes.drawnHeight).toBeLessThanOrEqual(sizes.boxHeight + 1);
    expect(sizes.scrolls).toBe(false);
  }, 60_000);

  // That each frame is its content's height is `@compmd/sandbox`'s test, and create-pack's for the test page.
  it("shows the code of a diagram Mermaid can't read, and reports what Mermaid found as W118", async () => {
    const { page } = await lightPage();
    const frame = await frameWith(page, "pre >> text=A -->");
    expect(await frame.locator("pre", { hasText: "A -->" }).count()).toBe(1);
    await expect.poll(() => page.evaluate(reported), { timeout: 30_000 }).toEqual([expect.stringMatching(/^W118 mermaid shows its fallback in frame \d+: Mermaid couldn't read this diagram: /)]);
  }, 60_000);

  it("draws with Mermaid's dark theme, in a frame that takes the page's dark scheme, and back when switched", async () => {
    const fill = async (page: Page) => (await frameWith(page, drawing(LABELS[0] ?? ""))).locator(".node rect, .node path").first().evaluate((step) => getComputedStyle(step).fill);
    const light = await lightPage();
    const dark = await open("dark");
    const darkFill = await fill(dark.page);
    expect(darkFill).not.toBe(await fill(light.page));
    const frame = await frameWith(dark.page, drawing(LABELS[0] ?? ""));
    expect(await frame.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("dark");
    // The page's own switch: the frame and its diagrams follow it, with no render.
    await dark.page.getByLabel("Colour scheme").selectOption("light");
    await expect.poll(() => fill(dark.page), { timeout: 30_000 }).toBe(await fill(light.page));
    // The diagram Mermaid can't read fails again at each scheme: it is reported once.
    await dark.page.getByLabel("Colour scheme").selectOption("dark");
    await expect.poll(() => fill(dark.page), { timeout: 30_000 }).toBe(darkFill);
    expect(await dark.page.evaluate(reported)).toEqual([expect.stringMatching(/^W118 mermaid shows its fallback /)]);
    await dark.page.close();
  }, 60_000);
});
