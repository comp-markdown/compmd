// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, each use in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. The alphaTex block, the Guitar Pro
// file and the MusicXML file each draw, the files given by the host's page, with nothing refused (no worker, the font
// from a `blob:` URL); the block with a mistake shows its alphaTex and is reported as W118; and the notes take the
// page's colour scheme.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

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
};

/** `inkOf` in `src/guitar-tab.ts`: the notes' colour in each scheme. */
const INK = { light: "#1f2328", dark: "#e6edf3" };

let server: ViteDevServer;

beforeAll(async () => {
  server = await servePack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The score labelled `label`, once alphaTab has drawn into it. */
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
  let lightOnce: Promise<{ page: Page; problems: string[] }> | undefined;
  const lightPage = () => (lightOnce ??= open("light"));

  beforeAll(async () => {
    browser = await type.launch({ headless: true, ...options });
  });

  afterAll(async () => {
    await browser.close();
  });

  /** The page in `scheme` once every score is drawn, with what the browser says went wrong in it. */
  async function open(scheme: "light" | "dark"): Promise<{ page: Page; problems: string[] }> {
    const page = await browser.newPage({ colorScheme: scheme });
    const problems = problemsOn(page);
    const log: string[] = [];
    page.on("pageerror", (error) => log.push(`pageerror: ${error.message}`));
    page.on("console", (message) => log.push(`${message.type()}: ${message.text()} (${message.location().url})`));
    await page.goto(`http://localhost:${String(PORT)}/`);
    for (const label of Object.values(LABELS)) await frameWith(page, score(label), log);
    return { page, problems };
  }

  /** The text alphaTab drew in the score labelled `label`, its spaces (non-breaking ones among them) plain. */
  const textOf = async (page: Page, label: string) => ((await (await frameWith(page, score(label))).locator(score(label)).first().textContent()) ?? "").replace(/\s+/g, " ");

  it("draws the alphaTex block, the Guitar Pro file and the MusicXML file, with nothing refused", async () => {
    const { page, problems } = await lightPage();
    expect(await textOf(page, LABELS.warmUp)).toContain("Warm-up");
    expect(await textOf(page, LABELS.greensleeves)).toContain("Greensleeves");
    expect(await textOf(page, LABELS.pentatonic)).toContain("A minor pentatonic");
    expect(problems).toEqual([]);
  }, 90_000);

  it("shows the text alternative of a block with a mistake, and reports what alphaTab found as W118", async () => {
    const { page } = await lightPage();
    const frame = await frameWith(page, "text=A tab with a mistake");
    expect(await frame.locator("svg").count()).toBe(0);
    await expect.poll(() => page.evaluate(reported), { timeout: 30_000 }).toEqual([expect.stringMatching(/^W118 guitar-tab shows its fallback in frame \d+: alphaTab couldn't draw this: /)]);
  }, 60_000);

  it("draws in the page's colour, in dark on a dark page", async () => {
    const fills = async (page: Page) => (await frameWith(page, score(LABELS.warmUp))).locator(`${score(LABELS.warmUp)} [fill]`).evaluateAll((elements) => elements.map((element) => element.getAttribute("fill")?.toLowerCase()));
    expect(await fills((await lightPage()).page)).toContain(INK.light);
    const dark = await open("dark");
    expect(await fills(dark.page)).toContain(INK.dark);
    await dark.page.close();
  }, 90_000);
});
