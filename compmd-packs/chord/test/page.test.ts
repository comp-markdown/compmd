// The test page `compmd-pack preview` serves (`demo.comp.md`), as a host renders it: in host mode, each diagram in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. Every diagram draws with nothing
// refused, named, transposed, on a ukulele and from a fingering; a name it can't read shows its fallback and is
// reported as W118; the diagrams take the page's colour scheme; and a chord strums on the synth in its frame, its
// strings lit as they sound, cleared at the end or on Stop, with no button on paper.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { clickIn, problemsOn, reported, settled } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4256;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

/** Each diagram's label, and the title it draws. */
const DIAGRAMS: [string, string][] = [
  ["E minor: 022000", "Em"],
  ["A minor seventh at the fifth fret", "Am7"],
  ["G, two semitones up: A", "A"],
  ["F on a ukulele: 2010", "F"],
  ["G with the third on top: 320033", "G"],
  ["A at the fifth fret: 577655", "A"],
  ["A minor, a whole note lit in red: x02210", "Am"],
  ["E7, without a play button: 020100", "E7"],
];

/** `inkOf` in `src/chord.ts`: the diagram's colour in each scheme. */
const INK = { light: "#1f2328", dark: "#e6edf3" };

let server: PreviewServer;

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The diagram labelled `label`. */
const diagram = (label: string) => `[role="img"][aria-label="${label}"] svg`;

/**
 * The frame whose content matches `selector`, once there is one; on a timeout, the page's diagnostics say why. A plain
 * loop rather than `expect.poll`, which runs only in a test: `beforeAll` waits with it for the page's diagrams.
 */
async function frameWith(page: Page, selector: string): Promise<Frame> {
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    for (const frame of page.frames().filter((frame) => frame !== page.mainFrame())) if ((await frame.locator(selector).count().catch(() => 0)) > 0) return frame;
    await page.waitForTimeout(50);
  }
  const diagnostics = await page.evaluate(reported).catch(() => []);
  throw new Error(`No frame has ${selector} after 8 s. Its diagnostics: ${diagnostics.length > 0 ? diagnostics.join(" | ") : "none"}`);
}

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  let problems: string[];

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  // One page, in light, loaded once and every diagram drawn, with what the browser says went wrong in it: a test that
  // changes it (scheme) puts it back, and waits until it is, even when it fails.
  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
    page = await browser.newPage({ colorScheme: "light" });
    problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    await settled(page);
    for (const [label] of DIAGRAMS) await frameWith(page, diagram(label));
  });

  afterAll(async () => {
    await browser.close();
  });

  /** The colour of the first diagram's title. */
  const titleInk = async () => {
    const label = DIAGRAMS[0]?.[0] ?? "";
    return (await frameWith(page, diagram(label))).locator(`${diagram(label)} text`).first().getAttribute("fill");
  };

  it("draws every diagram, titled, with nothing refused", async () => {
    for (const [label, title] of DIAGRAMS) expect(await (await frameWith(page, diagram(label))).locator(diagram(label)).textContent()).toContain(title);
    expect(problems).toEqual([]);
  });

  it("draws diagrams side by side with their frets level, one with open strings and one up the neck without", async () => {
    const bottoms = [];
    for (const label of ["G with the third on top: 320033", "A at the fifth fret: 577655"]) {
      const box = await (await frameWith(page, diagram(label))).locator(diagram(label)).boundingBox();
      bottoms.push((box?.y ?? 0) + (box?.height ?? 0));
    }
    // Only the nut, drawn at the first fret alone, is between them.
    expect(Math.abs((bottoms[0] ?? 0) - (bottoms[1] ?? 0))).toBeLessThan(3);
  });

  it("shows the fallback of a name it can't read, and reports it as W118", async () => {
    await frameWith(page, "text=The harbour chord, which isn't one");
    await expect.poll(() => page.evaluate(reported), { timeout: 4_000 }).toEqual([expect.stringMatching(/^W118 chord shows its fallback in frame \d+: "Harbour" isn't a chord name/)]);
  });

  it("draws in the page's colour, in dark on a dark page and back when switched", async () => {
    expect(await titleInk()).toBe(INK.light);
    try {
      // The page's own switch, which its frames follow.
      await page.getByLabel("Colour scheme").selectOption("dark");
      await expect.poll(titleInk, { timeout: 4_000 }).toBe(INK.dark);
    } finally {
      await page.getByLabel("Colour scheme").selectOption("light");
      await expect.poll(titleInk, { timeout: 4_000 }).toBe(INK.light);
    }
  });

  /** The frame drawing the diagram labelled `label`, its play button and its lit marks. */
  const player = async (label: string) => {
    const frame = await frameWith(page, diagram(label));
    return { button: frame.locator(".chord-play"), lit: frame.locator(".chord-sounding") };
  };

  it("strums the chord on the synth in the frame, lighting its strings as they sound, and clears at its end", async () => {
    const { button, lit } = await player("E minor: 022000");
    await clickIn(button);
    await expect.poll(() => button.getAttribute("aria-pressed")).toBe("true");
    // Em sounds all six strings: two dots and four open strings.
    await expect.poll(() => lit.count(), { timeout: 4_000 }).toBe(6);
    expect(await lit.first().evaluate((element) => getComputedStyle(element).stroke)).toBe("rgb(9, 105, 218)");
    // A quarter note at 80 beats a minute: 0.75 s.
    await expect.poll(() => button.getAttribute("aria-pressed"), { timeout: 3_000 }).toBe("false");
    expect(await lit.count()).toBe(0);
    expect(problems).toEqual([]);
  });

  it("stops a whole note on Stop, its strings cleared, lit in the colour the use gives", async () => {
    const { button, lit } = await player("A minor, a whole note lit in red: x02210");
    await clickIn(button);
    await expect.poll(() => lit.count(), { timeout: 4_000 }).toBeGreaterThan(0);
    expect(await lit.first().evaluate((element) => getComputedStyle(element).stroke)).toBe("rgb(209, 36, 47)");
    await clickIn(button);
    await expect.poll(() => button.getAttribute("aria-pressed")).toBe("false");
    expect(await lit.count()).toBe(0);
  });

  it("draws a diagram with play=false without a play button", async () => {
    const { button } = await player("E7, without a play button: 020100");
    expect(await button.count()).toBe(0);
  });

  it("prints the diagram without its button", async () => {
    const { button } = await player("E minor: 022000");
    try {
      await page.emulateMedia({ media: "print" });
      expect(await button.isVisible()).toBe(false);
    } finally {
      await page.emulateMedia({ media: "screen" });
    }
  });
});
