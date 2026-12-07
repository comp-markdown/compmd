// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, each diagram in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. Every diagram draws with nothing
// refused, named, transposed, on a ukulele and from a fingering; a name it can't read shows its fallback and is
// reported as W118; and the diagrams take the page's colour scheme.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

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
  ["A at the fifth fret: 577655", "A"],
];

/** `inkOf` in `src/chord.ts`: the diagram's colour in each scheme. */
const INK = { light: "#1f2328", dark: "#e6edf3" };

let server: ViteDevServer;

beforeAll(async () => {
  server = await servePack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The diagram labelled `label`. */
const diagram = (label: string) => `[role="img"][aria-label="${label}"] svg`;

/** The frame whose content matches `selector`, once there is one; on a timeout, the page's diagnostics say why. */
async function frameWith(page: Page, selector: string): Promise<Frame> {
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
    throw new Error(`No frame has ${selector} after 30 s. Its diagnostics: ${diagnostics.length > 0 ? diagnostics.join(" | ") : "none"}`, { cause: error });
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

  /** The page in `scheme` once every diagram is drawn, with what the browser says went wrong in it. */
  async function open(scheme: "light" | "dark"): Promise<{ page: Page; problems: string[] }> {
    const page = await browser.newPage({ colorScheme: scheme });
    const problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    for (const [label] of DIAGRAMS) await frameWith(page, diagram(label));
    return { page, problems };
  }

  /** The colour of the first diagram's title. */
  const titleInk = async (page: Page) => {
    const label = DIAGRAMS[0]?.[0] ?? "";
    return (await frameWith(page, diagram(label))).locator(`${diagram(label)} text`).first().getAttribute("fill");
  };

  it("draws every diagram, titled, with nothing refused", async () => {
    const { page, problems } = await lightPage();
    for (const [label, title] of DIAGRAMS) expect(await (await frameWith(page, diagram(label))).locator(diagram(label)).textContent()).toContain(title);
    expect(problems).toEqual([]);
  }, 60_000);

  it("shows the fallback of a name it can't read, and reports it as W118", async () => {
    const { page } = await lightPage();
    await frameWith(page, "text=The harbour chord, which isn't one");
    await expect.poll(() => page.evaluate(reported), { timeout: 30_000 }).toEqual([expect.stringMatching(/^W118 chord shows its fallback in frame \d+: "Harbour" isn't a chord name/)]);
  }, 60_000);

  it("draws in the page's colour, in dark on a dark page and back when switched", async () => {
    expect(await titleInk((await lightPage()).page)).toBe(INK.light);
    const dark = await open("dark");
    expect(await titleInk(dark.page)).toBe(INK.dark);
    await dark.page.getByLabel("Colour scheme").selectOption("light");
    await expect.poll(() => titleInk(dark.page), { timeout: 30_000 }).toBe(INK.light);
    await dark.page.close();
  }, 60_000);
});
