// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, each graph in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit, in light and dark. Graphviz is
// WebAssembly, so this is the check that the strict frames compile it (`'wasm-unsafe-eval'`) and refuse nothing it
// does. Every graph of the demo draws, the one Graphviz can't read shows its code and is reported as W118, and the
// lines take the page's colour scheme.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4248;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

const LABELS = [
  "Draft, then review, then published",
  "The harbour, the market and the ferry, each linked to the others",
  "The steps: draft, review, published",
  "Idea, then plan, in colour",
];

/** `inkOf` in `src/graphviz.ts`: the lines' colour in each scheme. */
const INK = { light: "#1f2328", dark: "#e6edf3" };

let server: ViteDevServer;

beforeAll(async () => {
  server = await servePack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/**
 * The frame whose content matches `selector`, once there is one. On a timeout the error names `selector`, the page's
 * frames, its diagnostics and `log`, what the page said meanwhile, since a frame that never draws says nothing else.
 */
async function frameWith(page: Page, selector: string, log: readonly string[] = []): Promise<Frame> {
  let found: Frame | undefined;
  try {
    await expect
      .poll(
        async () => {
          // The frames alone: the page shows each example's source, which has the graphs' code too.
          for (const frame of page.frames().filter((frame) => frame !== page.mainFrame())) if ((await frame.locator(selector).count().catch(() => 0)) > 0) found = frame;
          return found !== undefined;
        },
        { timeout: 30_000 },
      )
      .toBe(true);
  } catch (error) {
    const frames = page.frames().map((frame) => frame.url());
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
  // The page in light, opened by the first test that needs it and kept: no test changes it.
  let lightOnce: Promise<{ page: Page; problems: string[] }> | undefined;
  const lightPage = () => (lightOnce ??= open("light"));

  beforeAll(async () => {
    browser = await type.launch({ headless: true, ...options });
  });

  afterAll(async () => {
    await browser.close();
  });

  /** The page in `scheme` once every graph is drawn, with what the browser says went wrong in it. */
  async function open(scheme: "light" | "dark"): Promise<{ page: Page; problems: string[] }> {
    const page = await browser.newPage({ colorScheme: scheme });
    const problems = problemsOn(page);
    const log: string[] = [];
    page.on("pageerror", (error) => log.push(`pageerror: ${error.message}`));
    page.on("console", (message) => log.push(`${message.type()}: ${message.text()} (${message.location().url})`));
    await page.goto(`http://localhost:${String(PORT)}/`);
    for (const label of LABELS) await frameWith(page, drawing(label), log);
    return { page, problems };
  }

  /** The colour of the first edge's line in the graph labelled `label`. */
  const edgeStroke = async (page: Page, label: string) =>
    (await frameWith(page, drawing(label))).locator(`${drawing(label)} .edge path`).first().getAttribute("stroke");

  it("draws every graph, as a block and as a leaf, with nothing refused", async () => {
    const { page, problems } = await lightPage();
    const svgOf = async (label: string) => (await frameWith(page, drawing(label))).locator(drawing(label)).innerHTML();
    expect(await svgOf(LABELS[0] ?? "")).toContain("Published");
    expect(await svgOf(LABELS[1] ?? "")).toContain("Ferry");
    expect(await svgOf(LABELS[2] ?? "")).toContain("Review");
    expect(problems).toEqual([]);
  }, 60_000);

  it("shows the code of a graph Graphviz can't read, and reports what Graphviz found as W118", async () => {
    const { page } = await lightPage();
    const frame = await frameWith(page, "pre >> text=A ->");
    expect(await frame.locator("pre", { hasText: "A ->" }).count()).toBe(1);
    await expect.poll(() => page.evaluate(reported), { timeout: 30_000 }).toEqual([expect.stringMatching(/^W118 graphviz shows its fallback in frame \d+: Graphviz couldn't read this graph: /)]);
  }, 60_000);

  it("draws in the page's colour, and keeps a graph's own", async () => {
    const { page } = await lightPage();
    expect(await edgeStroke(page, LABELS[0] ?? "")).toBe(INK.light);
    const own = (await frameWith(page, drawing(LABELS[3] ?? ""))).locator(`${drawing(LABELS[3] ?? "")} .node ellipse`).first();
    expect(await own.getAttribute("fill")).toBe("#fde68a");
  }, 60_000);

  it("draws in dark on a dark page, and back when switched", async () => {
    const dark = await open("dark");
    expect(await edgeStroke(dark.page, LABELS[0] ?? "")).toBe(INK.dark);
    await dark.page.getByLabel("Colour scheme").selectOption("light");
    await expect.poll(() => edgeStroke(dark.page, LABELS[0] ?? ""), { timeout: 30_000 }).toBe(INK.light);
    await dark.page.close();
  }, 60_000);
});
