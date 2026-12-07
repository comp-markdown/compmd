// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, each tune in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. Every tune draws; pressing play
// starts Web Audio from the click in the frame (`sandbox="allow-scripts"`, no `allow="autoplay"`) and plays from the
// piano the pack ships, fetching nothing; the block with no tune shows its ABC and is reported as W118; the notes take
// the page's colour scheme; and paper prints the score without its button.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4255;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

const LABELS = ["Üsküdar'a Gider İken, a Turkish folk song from Istanbul, in E minor, with its chords", "The opening of Mozart's Rondo alla Turca, in A minor", "A G major scale, up one octave and down"];

/** `inkOf` in `src/music-abc.ts`: the notes' colour in each scheme. */
const INK = { light: "#1f2328", dark: "#e6edf3" };

let server: ViteDevServer;

beforeAll(async () => {
  server = await servePack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The score labelled `label`. */
const score = (label: string) => `[role="img"][aria-label="${label}"] svg`;

/**
 * The frame whose content matches `selector`, once there is one. On a timeout the error names `selector`, the page's
 * diagnostics and `log`, what the page said meanwhile, since a frame that never draws says nothing else.
 */
async function frameWith(page: Page, selector: string, log: readonly string[] = []): Promise<Frame> {
  let found: Frame | undefined;
  try {
    await expect
      .poll(
        async () => {
          // The frames alone: the page shows each example's source, which has the tunes' ABC too.
          for (const frame of page.frames().filter((frame) => frame !== page.mainFrame())) if ((await frame.locator(selector).count().catch(() => 0)) > 0) found = frame;
          return found !== undefined;
        },
        { timeout: 30_000 },
      )
      .toBe(true);
  } catch (error) {
    const diagnostics = await page.evaluate(reported).catch(() => []);
    throw new Error(`No frame has ${selector} after 30 s. Its diagnostics: ${diagnostics.length > 0 ? diagnostics.join(" | ") : "none"}. What it logged: ${log.length > 0 ? log.join(" | ") : "nothing"}`, { cause: error });
  }
  return found as Frame;
}

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  // The page in light, opened by the first test that needs it and kept.
  let lightOnce: Promise<{ page: Page; problems: string[] }> | undefined;
  const lightPage = () => (lightOnce ??= open("light"));

  beforeAll(async () => {
    browser = await type.launch({ headless: true, ...options });
  });

  afterAll(async () => {
    await browser.close();
  });

  /** The page in `scheme` once every tune is drawn, with what the browser says went wrong in it. */
  async function open(scheme: "light" | "dark"): Promise<{ page: Page; problems: string[] }> {
    const page = await browser.newPage({ colorScheme: scheme });
    const problems = problemsOn(page);
    const log: string[] = [];
    page.on("pageerror", (error) => log.push(`pageerror: ${error.message}`));
    page.on("console", (message) => log.push(`${message.type()}: ${message.text()} (${message.location().url})`));
    await page.goto(`http://localhost:${String(PORT)}/`);
    for (const label of LABELS) await frameWith(page, score(label), log);
    return { page, problems };
  }

  /** The colour abcjs filled the first tune's staff lines with. */
  const staffInk = async (page: Page) => (await frameWith(page, score(LABELS[0] ?? ""))).locator(`${score(LABELS[0] ?? "")} .abcjs-staff path`).first().getAttribute("fill");

  it("draws every tune, as a block and as a leaf, with nothing refused", async () => {
    const { page, problems } = await lightPage();
    const textOf = async (label: string) => (await frameWith(page, score(label))).locator(score(label)).textContent();
    expect(await textOf(LABELS[0] ?? "")).toContain("Üsküdar'a Gider İken");
    expect(await textOf(LABELS[1] ?? "")).toContain("Rondo alla Turca");
    expect(await textOf(LABELS[2] ?? "")).toContain("G major, up and down");
    expect(problems).toEqual([]);
  }, 60_000);

  it("plays a tune from its button, offline, and stops it", async () => {
    const { page, problems } = await lightPage();
    const frame = await frameWith(page, score(LABELS[1] ?? ""));
    const button = frame.getByRole("button", { name: "Play" });
    await button.click();
    const stop = frame.getByRole("button", { name: "Stop" });
    await expect.poll(() => stop.count(), { timeout: 30_000 }).toBe(1);
    expect(await stop.getAttribute("aria-pressed")).toBe("true");
    await stop.click();
    await expect.poll(() => frame.getByRole("button", { name: "Play" }).count(), { timeout: 10_000 }).toBe(1);
    expect(problems).toEqual([]);
  }, 60_000);

  it("shows the ABC of a block with no tune, and reports what abcjs found as W118", async () => {
    const { page } = await lightPage();
    const frame = await frameWith(page, "pre >> text=This is a note about a tune");
    expect(await frame.locator("pre", { hasText: "This is a note about a tune" }).count()).toBe(1);
    await expect.poll(() => page.evaluate(reported), { timeout: 30_000 }).toEqual([expect.stringMatching(/^W118 music-abc shows its fallback in frame \d+: abcjs couldn't read this tune: /)]);
  }, 60_000);

  it("prints the score without its button", async () => {
    const { page } = await lightPage();
    const frame = await frameWith(page, score(LABELS[0] ?? ""));
    const button = frame.locator(".music-abc-play").first();
    expect(await button.isVisible()).toBe(true);
    await page.emulateMedia({ media: "print" });
    await expect.poll(() => button.isVisible(), { timeout: 10_000 }).toBe(false);
    expect(await frame.locator(score(LABELS[0] ?? "")).isVisible()).toBe(true);
    await page.emulateMedia({ media: "screen" });
  }, 60_000);

  it("draws in the page's colour, in dark on a dark page and back when switched", async () => {
    expect(await staffInk((await lightPage()).page)).toBe(INK.light);
    const dark = await open("dark");
    expect(await staffInk(dark.page)).toBe(INK.dark);
    await dark.page.getByLabel("Colour scheme").selectOption("light");
    await expect.poll(() => staffInk(dark.page), { timeout: 30_000 }).toBe(INK.light);
    await dark.page.close();
  }, 60_000);
});
