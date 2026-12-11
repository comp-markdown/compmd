// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, each tune in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. Every tune draws; pressing play
// starts Web Audio from the click in the frame (`sandbox="allow-scripts"`, no `allow="autoplay"`) and plays from the
// piano the pack ships, fetching nothing; the block with no tune shows its ABC and is reported as W118; the notes take
// the page's colour scheme; and paper prints the score without its button.
import { join } from "node:path";
import { previewPack, readPack } from "@compmd/pack";
import { previewOverflow, problemsOn, reported, settled, TALL_VIEWPORT } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type ElementHandle, type Frame, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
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

/** `accentOf("light")` in `src/cursor.ts`, as the browser computes it: the playing notes' colour. */
const ACCENT_LIGHT = "rgb(9, 105, 218)";

/** The Rondo's `cursor` and `highlight` in `demo.comp.md`, `#d1242f`, as the browser computes it. */
const RED = "rgb(209, 36, 47)";

let server: PreviewServer;

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The score labelled `label`. */
const score = (label: string) => `[role="img"][aria-label="${label}"] svg`;

/**
 * The frame whose content matches `selector`, once there is one. A plain loop rather than `expect.poll`, which runs
 * only in a test: `beforeAll` waits with it for the page's tunes. On a timeout the error names `selector`, the page's
 * diagnostics and `log`, what the page said meanwhile, since a frame that never draws says nothing else.
 */
async function frameWith(page: Page, selector: string, log: readonly string[] = []): Promise<Frame> {
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    // The frames alone: the page shows each example's source, which has the tunes' ABC too.
    for (const frame of page.frames().filter((frame) => frame !== page.mainFrame())) if ((await frame.locator(selector).count().catch(() => 0)) > 0) return frame;
    await page.waitForTimeout(50);
  }
  const diagnostics = await page.evaluate(reported).catch(() => []);
  throw new Error(`No frame has ${selector} after 8 s. Its diagnostics: ${diagnostics.length > 0 ? diagnostics.join(" | ") : "none"}. What it logged: ${log.length > 0 ? log.join(" | ") : "nothing"}`);
}

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let problems: string[];

  // One page, in light, loaded once and every tune drawn, with what the browser says went wrong in it: a test that
  // changes it (playback, print, scheme) puts it back, and waits until it is, even when it fails. Tall enough to show
  // whole, so no click comes just after a scroll (`TALL_VIEWPORT`).
  beforeAll(async () => {
    browser = await type.launch({ headless: true, ...options });
    page = await browser.newPage({ colorScheme: "light", viewport: TALL_VIEWPORT });
    problems = problemsOn(page);
    const log: string[] = [];
    page.on("pageerror", (error) => log.push(`pageerror: ${error.message}`));
    page.on("console", (message) => log.push(`${message.type()}: ${message.text()} (${message.location().url})`));
    await page.goto(`http://localhost:${String(PORT)}/`);
    await settled(page);
    for (const label of LABELS) await frameWith(page, score(label), log);
    // Then settled: every frame sized, so nothing moves under a click. The render took the marker off before any tune
    // drew, so this is the settle after it.
    await page.locator("[data-compmd-settled]").first().waitFor({ state: "attached" });
    expect(await page.evaluate(previewOverflow), "the test page scrolls: TALL_VIEWPORT no longer shows it whole").toBe(0);
  });

  afterAll(async () => {
    await browser.close();
  });

  /** The colour abcjs filled the first tune's staff lines with. */
  const staffInk = async () => (await frameWith(page, score(LABELS[0] ?? ""))).locator(`${score(LABELS[0] ?? "")} .abcjs-staff path`).first().getAttribute("fill");

  it("draws every tune, as a block and as a leaf, with nothing refused", async () => {
    const textOf = async (label: string) => (await frameWith(page, score(label))).locator(score(label)).textContent();
    expect(await textOf(LABELS[0] ?? "")).toContain("Üsküdar'a Gider İken");
    expect(await textOf(LABELS[1] ?? "")).toContain("Rondo alla Turca");
    expect(await textOf(LABELS[2] ?? "")).toContain("G major, up and down");
    expect(problems).toEqual([]);
  });

  /**
   * Where the play button of `frame` is and what it shows, and what is under its middle, in the page and in its frame:
   * what a click on it hit, for a test that finds it didn't take.
   */
  async function buttonState(frame: Frame): Promise<string> {
    const element = (await frame.frameElement()) as ElementHandle<HTMLIFrameElement>;
    const iframe = await element.boundingBox();
    const inFrame = await frame
      .locator(".music-abc-play")
      .first()
      .evaluate((button) => {
        const box = button.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return { box: [box.x, box.y, box.width, box.height].map(Math.round), text: button.textContent, disabled: (button as HTMLButtonElement).disabled, hit: hit?.className ?? hit?.tagName ?? null, window: [innerWidth, innerHeight] };
      })
      .catch((error: unknown) => String(error));
    const settled = await page.locator("[data-compmd-settled]").count();
    const frames = page.frames().length - 1;
    return JSON.stringify({ iframe, inFrame, settled, frames, url: frame.url(), detached: frame.isDetached() });
  }

  // The scale, the shortest tune: Play decodes the piano, then renders the whole tune before it starts, on the thread
  // every frame shares, so the wait for Stop is mostly the piano's.
  it("plays a tune from its button, offline, and stops it", async () => {
    const frame = await frameWith(page, score(LABELS[2] ?? ""));
    const button = frame.locator(".music-abc-play").first();
    try {
      const before = await buttonState(frame);
      await button.click();
      // The click took: the button leaves Play at once, for Loading… while the piano loads.
      expect(await button.textContent(), `the click didn't reach the button. Before it: ${before}. After: ${await buttonState(frame)}`).not.toContain("Play");
      await expect
        .poll(() => button.getAttribute("aria-pressed"), { timeout: 4_000, message: `the button didn't play. Before the click: ${before}` })
        .toBe("true")
        .catch(async (error: unknown) => {
          throw new Error(`${String(error)}\nAfter: ${await buttonState(frame)}`, { cause: error });
        });
      // The cursor follows: a line in the score, and a note in the accent colour.
      await expect.poll(() => frame.locator(".music-abc-cursor").count(), { timeout: 4_000 }).toBe(1);
      expect(await frame.locator(".music-abc-cursor").isVisible()).toBe(true);
      await expect.poll(() => frame.locator(".music-abc-playing").count()).toBeGreaterThan(0);
      expect(await frame.locator(".music-abc-playing path").first().evaluate((path) => getComputedStyle(path).fill)).toBe(ACCENT_LIGHT);
      await button.click();
      await expect.poll(() => button.textContent()).toContain("Play");
      // Stopped, the cursor goes.
      expect(await frame.locator(".music-abc-cursor, .music-abc-playing").count()).toBe(0);
      expect(problems).toEqual([]);
    } finally {
      // Stopped, whatever the test saw: the button back to Play, as the page started.
      if ((await button.getAttribute("aria-pressed")) === "true") await button.click();
      await expect.poll(() => button.getAttribute("aria-pressed")).toBe("false");
    }
  });

  it("colours the line and the playing notes as the block's `cursor` and `highlight` say", async () => {
    const frame = await frameWith(page, score(LABELS[1] ?? ""));
    const button = frame.locator(".music-abc-play").first();
    try {
      await button.click();
      await expect.poll(() => frame.locator(".music-abc-playing").count(), { timeout: 4_000 }).toBeGreaterThan(0);
      expect(await frame.locator(".music-abc-playing path").first().evaluate((path) => getComputedStyle(path).fill)).toBe(RED);
      await expect.poll(() => frame.locator(".music-abc-cursor").count(), { timeout: 4_000 }).toBe(1);
      expect(await frame.locator(".music-abc-cursor").evaluate((line) => getComputedStyle(line).fill)).toBe(RED);
    } finally {
      if ((await button.getAttribute("aria-pressed")) === "true") await button.click();
      await expect.poll(() => button.getAttribute("aria-pressed")).toBe("false");
    }
  });

  it("marks the playing notes without a moving line for a reader who prefers reduced motion", async () => {
    const frame = await frameWith(page, score(LABELS[2] ?? ""));
    const button = frame.locator(".music-abc-play").first();
    try {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await button.click();
      await expect.poll(() => frame.locator(".music-abc-playing").count(), { timeout: 4_000 }).toBeGreaterThan(0);
      expect(await frame.locator(".music-abc-cursor").isVisible()).toBe(false);
    } finally {
      if ((await button.getAttribute("aria-pressed")) === "true") await button.click();
      await expect.poll(() => button.getAttribute("aria-pressed")).toBe("false");
      await page.emulateMedia({ reducedMotion: "no-preference" });
    }
  });

  it("draws a tune with play=false without a play button", async () => {
    const label = "A C major arpeggio, up and down, shown without a play button";
    const frame = await frameWith(page, score(label));
    expect(await frame.locator(score(label)).textContent()).toContain("C major arpeggio");
    expect(await frame.locator(".music-abc-play").count()).toBe(0);
  });

  it("shows the ABC of a block with no tune, and reports what abcjs found as W118", async () => {
    const frame = await frameWith(page, "pre >> text=This is a note about a tune");
    expect(await frame.locator("pre", { hasText: "This is a note about a tune" }).count()).toBe(1);
    await expect.poll(() => page.evaluate(reported), { timeout: 4_000 }).toEqual([expect.stringMatching(/^W118 music-abc shows its fallback in frame \d+: abcjs couldn't read this tune: /)]);
  });

  it("prints the score without its button", async () => {
    const frame = await frameWith(page, score(LABELS[0] ?? ""));
    const button = frame.locator(".music-abc-play").first();
    expect(await button.isVisible(), `the button isn't showing: ${await buttonState(frame)}`).toBe(true);
    try {
      await page.emulateMedia({ media: "print" });
      await expect.poll(() => button.isVisible()).toBe(false);
      expect(await frame.locator(score(LABELS[0] ?? "")).isVisible()).toBe(true);
    } finally {
      await page.emulateMedia({ media: "screen" });
      await expect.poll(() => button.isVisible()).toBe(true);
    }
  });

  it("draws in the page's colour, in dark on a dark page and back when switched", async () => {
    expect(await staffInk()).toBe(INK.light);
    try {
      // The page's own switch, which its frames follow.
      await page.getByLabel("Colour scheme").selectOption("dark");
      await expect.poll(staffInk, { timeout: 4_000 }).toBe(INK.dark);
    } finally {
      await page.getByLabel("Colour scheme").selectOption("light");
      await expect.poll(staffInk, { timeout: 4_000 }).toBe(INK.light);
    }
  });
});
