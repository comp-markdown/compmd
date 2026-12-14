// The test page `compmd-pack preview` serves (`demo.comp.md`), in Chrome and WebKit. A note is tilted, with a shadow; the
// pinned one sits over its box's end on a wide screen and in the flow on a phone, inside the page's width either way;
// and it prints as it shows.
import { join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { previewPack, readPack } from "@compmd/pack";
import { reported } from "@compmd/pack/test-page";
import { chromium, webkit, type Browser, type BrowserType, type LaunchOptions, type Locator, type Page } from "playwright";
import type { PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PORT = 4224;

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

const PINNED = "Bring the tide table";

let server: PreviewServer;

beforeAll(async () => {
  server = await previewPack(await readPack(ROOT), { port: PORT });
}, 120_000);

afterAll(async () => {
  await server.close();
});

/** The rendered note whose text starts with `text`, in the examples' output (not their source). */
const note = (page: Page, text: string): Locator => page.locator("div.compmd-box", { hasText: text }).filter({ hasNot: page.locator("div.compmd-box", { hasText: text }) }).last();

/** Where the pinned note is against its box and the paragraph before it. */
async function placeOf(page: Page) {
  const pinned = note(page, PINNED);
  const box = await pinned.locator("xpath=..").boundingBox();
  const own = await pinned.boundingBox();
  const text = await page.locator("p", { hasText: "Back along the old wall" }).last().boundingBox();
  return { box, own, text, position: await pinned.evaluate((element) => getComputedStyle(element).position) };
}

describe.each(BROWSERS)("the test page in %s", (_name, type, options) => {
  let browser: Browser;
  let page: Page;
  const problems: string[] = [];

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
    page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
    page.on("pageerror", (error) => problems.push(error.message));
    await page.goto(`http://localhost:${String(PORT)}/`);
    await note(page, PINNED).waitFor({ timeout: 8_000 });
    await note(page, "Bring the tide table: the quay floods").waitFor({ timeout: 8_000 });
  });

  afterAll(async () => {
    await browser.close();
  });

  it("tilts each note and gives it a shadow, with nothing reported", async () => {
    const style = await note(page, "Closed on Mondays").evaluate((element) => ({ rotate: getComputedStyle(element).rotate, shadow: getComputedStyle(element).boxShadow }));
    expect(style.rotate).toBe("3deg");
    expect(style.shadow).not.toBe("none");
    expect(await page.evaluate(reported)).toEqual([]);
    expect(problems).toEqual([]);
  });

  it("draws the note yellow, its bottom end corner left out and turned up, with its pin at the top", async () => {
    const pinned = note(page, PINNED);
    const drawn = await pinned.evaluate((element) => {
      const [pin, corner] = [...element.children].filter((child) => child.classList.contains("compmd-box"));
      const own = element.getBoundingClientRect();
      const place = (part: Element | undefined) => part && { box: part.getBoundingClientRect(), style: getComputedStyle(part) };
      const [top, end] = [place(pin), place(corner)];
      return {
        background: getComputedStyle(element).backgroundImage,
        pin: top && { position: top.style.position, round: top.style.borderRadius, nearTop: top.box.top - own.top < 24 },
        corner: end && { position: end.style.position, nearEnd: own.right - end.box.right < 12 && own.bottom - end.box.bottom < 12, flap: end.style.backgroundImage },
      };
    });
    expect(drawn.background).toBe("linear-gradient(315deg, rgba(0, 0, 0, 0) 22.4px, rgb(255, 241, 118) 22.4px)");
    expect(drawn.pin).toEqual({ position: "absolute", round: "9999px", nearTop: true });
    expect(drawn.corner?.position).toBe("absolute");
    expect(drawn.corner?.nearEnd).toBe(true);
    expect(drawn.corner?.flap).toBe("linear-gradient(315deg, rgba(0, 0, 0, 0) 50%, rgb(224, 201, 60) 50%)");
  });

  it("pins the note over its box's end on a wide screen", async () => {
    const { box, own, position } = await placeOf(page);
    expect(position).toBe("absolute");
    expect(box && own && own.x + own.width <= box.x + box.width + 8 && own.x > box.x + box.width / 2).toBe(true);
  });

  it("keeps the note in the flow on a phone, after the text and inside the page", async () => {
    const position = async () => (await placeOf(page)).position;
    try {
      await page.setViewportSize({ width: 375, height: 800 });
      await expect.poll(position).toBe("relative");
      const { box, own, text } = await placeOf(page);
      expect(own && text && own.y >= text.y + text.height - 8).toBe(true);
      expect(own && box && own.x >= box.x && own.x + own.width <= box.x + box.width + 8).toBe(true);
      expect(box && box.x >= 0 && box.x + box.width <= 375).toBe(true);
    } finally {
      await page.setViewportSize({ width: 1100, height: 900 });
      await expect.poll(position).toBe("absolute");
    }
  });

  it("prints the notes as they show, tilted, with a shadow", async () => {
    const printing = () => page.evaluate(() => matchMedia("print").matches);
    try {
      await page.emulateMedia({ media: "print" });
      await expect.poll(printing).toBe(true);
      const style = await note(page, "Closed on Mondays").evaluate((element) => ({ rotate: getComputedStyle(element).rotate, shadow: getComputedStyle(element).boxShadow }));
      expect(style.rotate).toBe("3deg");
      expect(style.shadow).not.toBe("none");
    } finally {
      await page.emulateMedia({ media: "screen" });
      await expect.poll(printing).toBe(false);
    }
  });
});
