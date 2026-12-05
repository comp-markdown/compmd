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
  "A newsletter's pipeline: a draft is stored, reviewed, sent back with changes or published to the site and the mailing list",
  "A post's states: draft, in review, scheduled and published; changes send it back to draft",
  "A post and its author: the post's author field points to the author's id",
  "The ferry routes between the harbour, the island and the two villages, with how long each takes",
  "The steps: draft, review, published",
  "Idea, then plan, in colour",
];

/** The graph in colour, whose own attributes win. */
const OWN_COLOURS = LABELS[5] ?? "";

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
    expect(await svgOf(LABELS[0] ?? "")).toContain("Mailing list");
    expect(await svgOf(LABELS[1] ?? "")).toContain("Scheduled");
    expect(await svgOf(LABELS[2] ?? "")).toContain("email");
    expect(await svgOf(LABELS[3] ?? "")).toContain("South village");
    expect(await svgOf(LABELS[4] ?? "")).toContain("Review");
    expect(problems).toEqual([]);
  }, 60_000);

  it("shows the code of a graph Graphviz can't read, and reports what Graphviz found as W118", async () => {
    const { page } = await lightPage();
    const frame = await frameWith(page, "pre >> text=A ->");
    expect(await frame.locator("pre", { hasText: "A ->" }).count()).toBe(1);
    await expect.poll(() => page.evaluate(reported), { timeout: 30_000 }).toEqual([expect.stringMatching(/^W118 graphviz shows its fallback in frame \d+: Graphviz couldn't read this graph: /)]);
  }, 60_000);

  it("draws each graph no wider than Graphviz laid it out, the small ones not blown up to the page's width", async () => {
    const { page } = await lightPage();
    const widthOf = async (label: string) => (await frameWith(page, drawing(label))).locator(drawing(label)).evaluate((svg) => svg.getBoundingClientRect().width);
    const column = await page.locator(".page-frame").evaluate((frame) => frame.getBoundingClientRect().width);
    expect(await widthOf(OWN_COLOURS)).toBeLessThan(column / 2);
    expect(await widthOf(OWN_COLOURS)).toBeLessThan(await widthOf(LABELS[0] ?? ""));
  }, 60_000);

  it("draws in the page's colour, and keeps a graph's own", async () => {
    const { page } = await lightPage();
    expect(await edgeStroke(page, LABELS[0] ?? "")).toBe(INK.light);
    const own = (await frameWith(page, drawing(OWN_COLOURS))).locator(`${drawing(OWN_COLOURS)} .node ellipse`).first();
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
