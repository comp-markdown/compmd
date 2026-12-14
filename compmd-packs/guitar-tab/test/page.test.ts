// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, each use in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. The alphaTex block, the Guitar Pro
// file and the MusicXML file each draw, the files given by the host's page, with nothing refused (no worker, the font
// from a `blob:` URL); the block with a mistake shows its alphaTex and is reported as W118; the notes take the page's
// colour scheme; the Guitar Pro file plays on alphaTab's player in the frame, its cursor following, which catches an
// alphaTab that no longer takes the pack's synth; and paper shows no button or cursor.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { clickIn, problemsOn, reported, settled } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4258;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

const LABELS = {
  warmUp: "An open E minor chord, then the six open strings, low E to high E",
  greensleeves: "Greensleeves, the first phrase, in A minor",
  pentatonic: "The A minor pentatonic scale, up one octave and back",
  arpeggio: "An A minor arpeggio, up and down, on the piano",
};

/** `inkOf` in `src/guitar-tab.ts`: the notes' colour in each scheme. */
const INK = { light: "#1f2328", dark: "#e6edf3" };

let server: PreviewServer;

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The score labelled `label`, once alphaTab has drawn into it. */
const score = (label: string) => `[role="img"][aria-label="${label}"] svg`;

/**
 * The frame whose content matches `selector`, once there is one. A plain loop rather than `expect.poll`, which runs
 * only in a test: `beforeAll` waits with it for the page's scores. On a timeout the error names `selector`, the page's
 * diagnostics and `log`, what the page said meanwhile, since a frame that never draws says nothing else.
 */
async function frameWith(page: Page, selector: string, log: readonly string[] = []): Promise<Frame> {
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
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

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  // One page, in light, loaded once and every score drawn, with what the browser says went wrong in it: a test that
  // changes it (scheme) puts it back, and waits until it is, even when it fails.
  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
    page = await browser.newPage({ colorScheme: "light" });
    problems = problemsOn(page);
    const log: string[] = [];
    page.on("pageerror", (error) => log.push(`pageerror: ${error.message}`));
    page.on("console", (message) => log.push(`${message.type()}: ${message.text()} (${message.location().url})`));
    await page.goto(`http://localhost:${String(PORT)}/`);
    await settled(page);
    for (const label of Object.values(LABELS)) await frameWith(page, score(label), log);
  });

  afterAll(async () => {
    await browser.close();
  });

  /** The text alphaTab drew in the score labelled `label`, its spaces (non-breaking ones among them) plain. */
  const textOf = async (label: string) => ((await (await frameWith(page, score(label))).locator(score(label)).first().textContent()) ?? "").replace(/\s+/g, " ");

  it("draws the alphaTex block, the Guitar Pro file and the MusicXML file, with nothing refused", async () => {
    expect(await textOf(LABELS.warmUp)).toContain("Warm-up");
    expect(await textOf(LABELS.greensleeves)).toContain("Greensleeves");
    expect(await textOf(LABELS.pentatonic)).toContain("A minor pentatonic");
    expect(problems).toEqual([]);
  });

  it("draws a score with play=false without a play button, and the others with one", async () => {
    const button = async (label: string) => (await frameWith(page, score(label))).locator(".guitar-tab-play").count();
    expect(await button(LABELS.pentatonic)).toBe(0);
    expect(await button(LABELS.greensleeves)).toBe(1);
  });

  it("takes a block's `cursor` and `highlight` through `alphatex`", async () => {
    const drawing = (await frameWith(page, score(LABELS.arpeggio))).locator(".guitar-tab");
    const colours = await drawing.evaluate((element) => [element.style.getPropertyValue("--guitar-tab-cursor"), element.style.getPropertyValue("--guitar-tab-highlight")]);
    expect(colours).toEqual(["#d1242f", "#d1242f"]);
  });

  it("shows the text alternative of a block with a mistake, and reports what alphaTab found as W118", async () => {
    const frame = await frameWith(page, "text=A tab with a mistake");
    expect(await frame.locator("svg").count()).toBe(0);
    await expect.poll(() => page.evaluate(reported), { timeout: 4_000 }).toEqual([expect.stringMatching(/^W118 guitar-tab shows its fallback in frame \d+: alphaTab couldn't draw this: /)]);
  });

  it("draws in the page's colour, in dark on a dark page", async () => {
    const fills = async () => (await frameWith(page, score(LABELS.warmUp))).locator(`${score(LABELS.warmUp)} [fill]`).evaluateAll((elements) => elements.map((element) => element.getAttribute("fill")?.toLowerCase()));
    expect(await fills()).toContain(INK.light);
    try {
      // The page's own switch, which its frames follow.
      await page.getByLabel("Colour scheme").selectOption("dark");
      await expect.poll(fills, { timeout: 4_000 }).toContain(INK.dark);
    } finally {
      await page.getByLabel("Colour scheme").selectOption("light");
      await expect.poll(fills, { timeout: 4_000 }).toContain(INK.light);
    }
  });

  /** The frame drawing the score labelled `label`, and its play button. */
  const player = async (label: string) => {
    const frame = await frameWith(page, score(label));
    return { frame, button: frame.locator(".guitar-tab-play") };
  };

  it("plays the Guitar Pro file on alphaTab's player in the frame, its cursor moving and its notes marked, until Stop clears them", async () => {
    const { frame, button } = await player(LABELS.greensleeves);
    await expect.poll(() => button.isEnabled(), { timeout: 8_000 }).toBe(true);
    expect(await button.textContent()).toBe("▶ Play");
    const beat = frame.locator(".at-cursor-beat");
    const cursors = frame.locator(".at-cursors");
    const marked = frame.locator(".at-highlight");
    expect(await cursors.evaluate((element) => getComputedStyle(element).visibility)).toBe("hidden");
    await clickIn(button);
    try {
      await expect.poll(() => button.getAttribute("aria-pressed")).toBe("true");
      expect(await button.textContent()).toBe("■ Stop");
      await expect.poll(() => marked.count(), { timeout: 4_000 }).toBeGreaterThan(0);
      expect(await cursors.evaluate((element) => getComputedStyle(element).visibility)).toBe("visible");
      const at = await beat.evaluate((element) => element.getBoundingClientRect().left);
      await expect.poll(() => beat.evaluate((element) => element.getBoundingClientRect().left), { timeout: 4_000 }).toBeGreaterThan(at);
      expect(await marked.first().evaluate((element) => getComputedStyle(element).fill)).toBe("rgb(9, 105, 218)");
    } finally {
      await clickIn(button);
    }
    await expect.poll(() => button.getAttribute("aria-pressed")).toBe("false");
    expect(await button.textContent()).toBe("▶ Play");
    const fills = await marked.evaluateAll((elements) => elements.map((element) => getComputedStyle(element).fill));
    expect(fills).not.toContain("rgb(9, 105, 218)");
    expect(await cursors.evaluate((element) => getComputedStyle(element).visibility)).toBe("hidden");
    expect(problems).toEqual([]);
  });

  it("prints the score without its button or cursor, and shows no moving line to a reader who prefers less motion", async () => {
    const { frame, button } = await player(LABELS.greensleeves);
    try {
      await page.emulateMedia({ media: "print" });
      expect(await button.isVisible()).toBe(false);
      expect(await frame.locator(".at-cursors").evaluate((element) => getComputedStyle(element).display)).toBe("none");
      await page.emulateMedia({ media: "screen", reducedMotion: "reduce" });
      expect(await button.isVisible()).toBe(true);
      expect(await frame.locator(".at-cursor-beat").evaluate((element) => getComputedStyle(element).display)).toBe("none");
    } finally {
      await page.emulateMedia({ media: "screen", reducedMotion: "no-preference" });
    }
  });
});
