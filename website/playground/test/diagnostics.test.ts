// The playground's diagnostics, in the installed Chrome, built as the site is (`playground.build.ts`) and served:
// several at once are one list, which scrolls as one if it must, and no line of it scrolls on its own, in the list under
// the text and in the Console.
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { chromium, type Browser, type Locator, type Page } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { playgroundConfig } from "./site-config.ts";

const PORT = 4243;
const PLAYGROUND = `http://localhost:${String(PORT)}/`;

/** A document with a diagnostic on each of its lines but the first. */
const DOCUMENT = ["# Several diagnostics", "", ":: nowhere[One]", "", ":: nothing[Two]", "", ":: nobody[Three] {and a long message to make it wrap=1}", ""].join("\n");

let playground: PreviewServer;
let browser: Browser;

beforeAll(async () => {
  playground = await preview(playgroundConfig("playground", PORT));
  browser = guardOutside(await chromium.launch({ channel: "chrome", headless: true }));
});

afterEach(() => {
  expect(outsideOf(browser)).toEqual([]);
});

afterAll(async () => {
  await browser.close();
  await playground.close();
});

/** Each of `lines` that scrolls on its own: its content taller or wider than its box. */
async function scrolling(lines: Locator): Promise<string[]> {
  return lines.evaluateAll((elements) =>
    elements.filter((element) => element.scrollHeight > element.clientHeight || element.scrollWidth > element.clientWidth).map((element) => element.textContent),
  );
}

/** The playground at `width`, with the document typed in, once its three diagnostics show. */
async function opened(width: number, scheme: "light" | "dark"): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 800 }, colorScheme: scheme });
  await page.goto(PLAYGROUND);
  await page.locator(".text-area textarea").fill(DOCUMENT);
  await expect.poll(() => page.locator(".diagnostics li").count(), { timeout: 4_000 }).toBe(3);
  return page;
}

/** A badge whose code takes a prop its signature fence doesn't declare. */
const BADGE = [
  "```jsx component=badge runtime=react@19",
  "export default function Badge({ label, emphasis }) {",
  "  return <b>{label}</b>;",
  "}",
  "```",
  "",
  "```compmd component=badge signature",
  "params:",
  "  label: string",
  "```",
  "",
  ':: badge[New] {label="New"}',
  "",
].join("\n");

describe("a component and its signature fence", () => {
  it("disagreeing is W104 in the list, from the component reader the worker loads", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(PLAYGROUND);
    await page.locator(".text-area textarea").fill(BADGE);
    const diagnostics = page.locator(".diagnostics li");
    await expect.poll(() => diagnostics.allTextContents(), { timeout: 4_000 }).toEqual([expect.stringContaining("W104")]);
    expect(await diagnostics.textContent()).toContain("has the prop `emphasis`, which the signature doesn't declare");
    await page.close();
  });
});

describe.each([
  [1280, "light"],
  [1280, "dark"],
  [600, "light"],
] as const)("several diagnostics at %dpx, %s", (width, scheme) => {
  it("are one list under the text, with no line scrolling on its own", async () => {
    const page = await opened(width, scheme);
    expect(await scrolling(page.locator(".diagnostics li"))).toEqual([]);
    // The list itself scrolls, when it is longer than its room.
    expect(await page.locator(".text > .diagnostics").evaluate((list) => getComputedStyle(list).overflowY)).toBe("auto");
    await page.close();
  });

  it("are one entry in the Console, with no line scrolling on its own", async () => {
    const page = await opened(width, scheme);
    await page.getByRole("tab", { name: "CompMD Inspector" }).click();
    const console = page.locator(".console");
    await expect.poll(() => console.locator("ul li").count(), { timeout: 4_000 }).toBeGreaterThanOrEqual(3);
    expect(await scrolling(console.locator("li"))).toEqual([]);
    await page.close();
  });
});
