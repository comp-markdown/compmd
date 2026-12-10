// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, each song in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. Every song draws, its chords over
// their words; the transposed one in D minor's flats; the menu plays a song with the easy capo; a strumming pattern
// draws as arrows; the song with a mistake shows its ChordPro and is reported as W118; the play button plays a song's
// chords on the synth in its frame, its line and chord marked as they play, cleared at the end or on Stop; and paper
// prints the sheet as it shows, without the menu or the button.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4257;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

/** Each song's label, and a chord its sheet shows. */
const SONGS = [
  ["Amazing Grace, its first verse in G, with its chords", "G7"],
  ["Oh! Susanna, a verse and its chorus in C, with its chords", "F"],
  ["Scarborough Fair, its first verse, two semitones down in D minor, with its chords", "Bb"],
  ["Silent Night, its first verse in B flat, with its chords", "F7"],
  ["Row, Row, Row Your Boat, in D, with its chords", "A"],
  ["Twinkle, Twinkle, Little Star, its first lines in C, played on the guitar", "F"],
  ["Down in the Valley, in A with a capo on fret 2, played on the guitar", "D7"],
] as const;

let server: ViteDevServer;

beforeAll(async () => {
  server = await servePack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The sheet labelled `label`. */
const sheet = (label: string) => `.chord-sheet[aria-label="${label}"]`;

/**
 * The frame whose content matches `selector`, once there is one; on a timeout the error names the page's diagnostics.
 * A plain loop rather than `expect.poll`, which runs only in a test: `beforeAll` waits with it for the page's songs.
 */
async function frameWith(page: Page, selector: string): Promise<Frame> {
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    // The frames alone: the page shows each example's source too.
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

  // One page, loaded once and every song drawn: a test that changes it (the capo, print) puts it back, and waits until
  // it is, even when it fails.
  beforeAll(async () => {
    browser = await type.launch({ headless: true, ...options });
    page = await browser.newPage();
    problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    for (const [label] of SONGS) await frameWith(page, sheet(label));
  });

  afterAll(async () => {
    await browser.close();
  });

  it("draws every song, as a block and as a leaf, each chord over its words, with nothing refused", async () => {
    for (const [label, chord] of SONGS) {
      const frame = await frameWith(page, sheet(label));
      const chords = await frame.locator(`${sheet(label)} .chord-sheet-chord`).allTextContents();
      expect(chords).toContain(chord);
      // A chord stands over its words: its box's bottom is their box's top.
      const run = frame.locator(`${sheet(label)} .chord-sheet-run`).nth(1);
      const [above, below] = await Promise.all([run.locator(".chord-sheet-chord").boundingBox(), run.locator(".chord-sheet-lyric").boundingBox()]);
      expect(Math.round((above?.y ?? 0) + (above?.height ?? 0))).toBeLessThanOrEqual(Math.round(below?.y ?? 0) + 1);
    }
    expect(problems).toEqual([]);
  });

  it("transposes Scarborough Fair to D minor, its chords in flats", async () => {
    const [label] = SONGS[2];
    const frame = await frameWith(page, sheet(label));
    const chords = await frame.locator(`${sheet(label)} .chord-sheet-chord`).allTextContents();
    expect(chords.filter((chord) => chord.trim() !== "")).toEqual(["Dm", "C", "Dm", "Bb", "Dm", "G", "Dm", "Dm", "F", "C", "Dm", "C", "Dm"]);
    expect(await frame.locator(`${sheet(label)} .chord-sheet-facts`).textContent()).toBe("Key: Dm · Capo: 2");
    // Its play=false: the menu, without a play button.
    expect(await frame.locator(`${sheet(label)} .chord-sheet-menu`).count()).toBe(1);
    expect(await frame.locator(`${sheet(label)} .chord-sheet-play`).count()).toBe(0);
  });

  it("plays Silent Night with the easy capo when the reader chooses it, and back as written", async () => {
    const [label] = SONGS[3];
    const frame = await frameWith(page, sheet(label));
    const chords = async () => (await frame.locator(`${sheet(label)} .chord-sheet-chord`).allTextContents()).filter((chord) => chord.trim() !== "");
    const menu = frame.getByRole("combobox", { name: "Chords", exact: true });
    try {
      await menu.selectOption({ label: "Easy (capo 1)" });
      await expect.poll(async () => new Set(await chords())).toEqual(new Set(["A", "E7", "D"]));
      expect(await frame.locator(`${sheet(label)} .chord-sheet-facts`).textContent()).toBe("Key: A · Capo: 1");
    } finally {
      await menu.selectOption({ label: "Original" });
      await expect.poll(async () => new Set(await chords())).toEqual(new Set(["Bb", "F7", "Eb"]));
    }
  });

  it("draws Amazing Grace's strumming pattern, read out as words", async () => {
    const [label] = SONGS[0];
    const frame = await frameWith(page, sheet(label));
    const strum = frame.locator(`${sheet(label)} .chord-sheet-strum`);
    expect(await strum.locator(".chord-sheet-stroke").allTextContents()).toEqual(["↓", "·", "↓", "↑", "↓", "↑"]);
    expect(await strum.getAttribute("aria-label")).toBe("Strum: accented down, rest, down, up, down, up");
  });

  it("shows the ChordPro of a song with a mistake, and reports its line as W118", async () => {
    await frameWith(page, "pre >> text=[G Amazing grace");
    await expect.poll(() => page.evaluate(reported), { timeout: 4_000 }).toEqual([expect.stringMatching(/^W118 chord-sheet shows its fallback in frame \d+: line 2: a chord's \[ isn't closed by \]/)]);
  });

  /** The sheet labelled `label`'s play button, its line playing and its chord playing. */
  const player = async (label: string) => {
    const frame = await frameWith(page, sheet(label));
    return {
      button: frame.locator(`${sheet(label)} .chord-sheet-play`),
      line: frame.locator(`${sheet(label)} .chord-sheet-playing-line`),
      chord: frame.locator(`${sheet(label)} .chord-sheet-playing-chord`),
    };
  };

  it("plays Twinkle's chords as its bar lines say, its line and each chord marked in the colours it gives, cleared at its end", async () => {
    const { button, line, chord } = await player(SONGS[5][0]);
    // Each | a thin rule before its run: five on each line.
    expect(await (await frameWith(page, sheet(SONGS[5][0]))).locator(`${sheet(SONGS[5][0])} .chord-sheet-barred`).count()).toBe(10);
    await button.click();
    await expect.poll(() => button.getAttribute("aria-pressed")).toBe("true");
    await expect.poll(() => chord.count(), { timeout: 4_000 }).toBe(1);
    expect(await line.count()).toBe(1);
    expect(await chord.evaluate((element) => getComputedStyle(element).color)).toBe("rgb(209, 36, 47)");
    // C holds through "twinkle", then F on "little", C on "star", and on to the second line.
    await expect.poll(() => chord.textContent(), { timeout: 4_000 }).toContain("F");
    const wordsPlaying = () => chord.evaluate((element) => element.closest("[data-run]")?.textContent ?? "");
    await expect.poll(wordsPlaying, { timeout: 4_000 }).toContain("star");
    await expect.poll(wordsPlaying, { timeout: 4_000 }).toContain("How I");
    // Eight bars of 2/4 at 120 beats a minute: 8 s.
    await expect.poll(() => button.getAttribute("aria-pressed"), { timeout: 10_000 }).toBe("false");
    expect(await line.count()).toBe(0);
    expect(await chord.count()).toBe(0);
    expect(problems).toEqual([]);
    // The song itself lasts 8 s, more than a test's 5 s.
  }, 20_000);

  it("plays Down in the Valley, written for a capo, through its chords to its end", async () => {
    const { button, chord } = await player(SONGS[6][0]);
    await button.click();
    await expect.poll(() => chord.textContent(), { timeout: 4_000 }).toContain("G");
    await expect.poll(() => chord.textContent(), { timeout: 4_000 }).toContain("D7");
    // Three bars of 3/4 at 120 beats a minute: 4.5 s.
    await expect.poll(() => button.getAttribute("aria-pressed"), { timeout: 8_000 }).toBe("false");
    expect(problems).toEqual([]);
  }, 15_000);

  it("stops Amazing Grace on Stop, its marks cleared, marked in a blue without colours of its own", async () => {
    const { button, line, chord } = await player(SONGS[0][0]);
    await button.click();
    await expect.poll(() => chord.count(), { timeout: 4_000 }).toBe(1);
    expect(await chord.evaluate((element) => getComputedStyle(element).color)).toBe("rgb(9, 105, 218)");
    await button.click();
    await expect.poll(() => button.getAttribute("aria-pressed")).toBe("false");
    expect(await line.count()).toBe(0);
    expect(await chord.count()).toBe(0);
  });

  it("prints the sheet as it shows, without its menu or its button", async () => {
    const [label] = SONGS[0];
    const frame = await frameWith(page, sheet(label));
    const menuShown = () => frame.locator(`${sheet(label)} .chord-sheet-menu`).isVisible();
    try {
      await page.emulateMedia({ media: "print" });
      await expect.poll(menuShown).toBe(false);
      expect(await frame.locator(`${sheet(label)} .chord-sheet-play`).isVisible()).toBe(false);
      expect(await frame.locator(sheet(label)).isVisible()).toBe(true);
      expect(await frame.locator(`${sheet(label)} .chord-sheet-chord`, { hasText: "G7" }).first().isVisible()).toBe(true);
    } finally {
      await page.emulateMedia({ media: "screen" });
      await expect.poll(menuShown).toBe(true);
    }
  });
});
