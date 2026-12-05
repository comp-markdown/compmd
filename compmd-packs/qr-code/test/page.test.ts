// The test page `compmd-pack dev` serves (`demo.comp.md`), as a host renders it: in host mode, each code in a strict
// frame of its own with the pack's built module loaded by URL, in Chrome and WebKit. Every code of the demo draws, dark
// on light also on a dark page, at its box's size; the one too long for a code shows its fallback and is reported as
// W118; and on paper each prints as itself.
import { join } from "node:path";
import { readPack, servePack } from "@compmd/pack";
import { problemsOn, reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type Frame, type LaunchOptions, type Page } from "playwright";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4249;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

const LABELS = [
  "compmd.dev",
  "The harbour festival's programme",
  "The club's contact card",
  "Wi-Fi: Harbour Guests, password tides2026",
  "The regatta, 14 June 2027, 10:00 at the north quay",
];

let server: ViteDevServer;

beforeAll(async () => {
  server = await servePack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The frame whose content matches `selector`, once there is one. */
async function frameWith(page: Page, selector: string): Promise<Frame> {
  let found: Frame | undefined;
  await expect
    .poll(
      async () => {
        for (const frame of page.frames().filter((frame) => frame !== page.mainFrame())) if ((await frame.locator(selector).count().catch(() => 0)) > 0) found = frame;
        return found !== undefined;
      },
      { timeout: 30_000 },
    )
    .toBe(true);
  return found as Frame;
}

/** The code labelled `label`. */
const code = (label: string) => `[role="img"][aria-label="${label}"] svg`;

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await type.launch({ headless: true, ...options });
  });

  afterAll(async () => {
    await browser.close();
  });

  /** The page in `scheme` once every code is drawn, with what the browser says went wrong in it. */
  async function open(scheme: "light" | "dark"): Promise<{ page: Page; problems: string[] }> {
    const page = await browser.newPage({ colorScheme: scheme });
    const problems = problemsOn(page);
    await page.goto(`http://localhost:${String(PORT)}/`);
    for (const label of LABELS) await frameWith(page, code(label));
    return { page, problems };
  }

  /** The width and height the code labelled `label` shows at. */
  const sizeOf = async (page: Page, label: string) =>
    (await frameWith(page, code(label))).locator(code(label)).evaluate((svg) => {
      const { width, height } = svg.getBoundingClientRect();
      return [Math.round(width), Math.round(height)];
    });

  it("draws every code, square, at its box's size, with nothing refused, and reports the one too long", async () => {
    const { page, problems } = await open("light");
    const rem = await page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).fontSize));
    const [width = 0, height = 0] = await sizeOf(page, LABELS[0] ?? "");
    expect(Math.abs(width - 12 * rem)).toBeLessThanOrEqual(1);
    expect(height).toBe(width);
    const [small = 0] = await sizeOf(page, LABELS[1] ?? "");
    expect(Math.abs(small - 7 * rem)).toBeLessThanOrEqual(1);
    await expect.poll(() => page.evaluate(reported), { timeout: 30_000 }).toEqual([expect.stringMatching(/^W118 qr-code shows its fallback in frame \d+: .*too big/)]);
    expect(problems).toEqual([]);
    await page.close();
  }, 60_000);

  it("prints the fine print under a code, which keeps its size", async () => {
    const { page } = await open("light");
    const rem = await page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).fontSize));
    const poster = await frameWith(page, code(LABELS[1] ?? ""));
    expect(await poster.locator(".qr-code-caption").textContent()).toBe("example.com/festival");
    const [width = 0, height = 0] = await sizeOf(page, LABELS[1] ?? "");
    expect(Math.abs(width - 7 * rem)).toBeLessThanOrEqual(1);
    expect(height).toBe(width);
    const below = await poster.locator(".qr-code-caption").evaluate((caption) => caption.getBoundingClientRect().top);
    const bottom = await poster.locator(code(LABELS[1] ?? "")).evaluate((svg) => svg.getBoundingClientRect().bottom);
    expect(below).toBeGreaterThanOrEqual(bottom - 1);
    const wifi = await frameWith(page, code(LABELS[3] ?? ""));
    expect(await wifi.locator(".qr-code-caption").textContent()).toBe("Network: Harbour Guests · Password: tides2026");
    await page.close();
  }, 60_000);

  it("draws dark on light on a dark page too", async () => {
    const { page } = await open("dark");
    const background = (await frameWith(page, code(LABELS[0] ?? ""))).locator(`${code(LABELS[0] ?? "")} path`).first();
    expect(await background.getAttribute("fill")).toBe("#ffffff");
    await page.close();
  }, 60_000);

  it("prints each code as itself, not its fallback", async () => {
    const { page } = await open("light");
    await page.emulateMedia({ media: "print" });
    const frame = await frameWith(page, code(LABELS[0] ?? ""));
    expect(await frame.locator(code(LABELS[0] ?? "")).isVisible()).toBe(true);
    await page.close();
  }, 60_000);
});
