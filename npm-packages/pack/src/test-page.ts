// What a pack's browser tests read of its test page (`compmd-pack dev`), so they don't depend on how the Developer
// Tools lay it out: upgrading `@compmd/pack` updates this with the page.

/** A policy's refusal, which a browser may log as a warning. */
const REFUSED = /Content.Security.Policy|Refused to/i;

/** A browser page's events that say something went wrong: a Playwright `Page` has them. */
export interface PageEvents {
  on(event: "console", listener: (message: { type(): string; text(): string }) => void): unknown;
  on(event: "pageerror", listener: (error: Error) => void): unknown;
}

/**
 * What goes wrong on `page` from now on, as the browser says it: every error it logs, in the page and in its frames (a
 * script's, a policy's refusal, an SVG attribute it refuses, a file not found), and every error nothing caught. A
 * component's code is in a frame of its own, where the Developer Tools' Console doesn't see what the browser says:
 * a test that expects this to stay empty does.
 *
 * @example
 * const problems = problemsOn(page);
 * await page.goto(url);
 * expect(problems).toEqual([]);
 */
export function problemsOn(page: PageEvents): string[] {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || REFUSED.test(message.text())) problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  return problems;
}

/** A browser page's elements, by selector: a Playwright `Page` has them. */
export interface PageElements {
  locator(selector: string): { waitFor(options: { state: "attached" }): Promise<void> };
}

/**
 * Resolves once the test page's view has settled (`data-compmd-settled`, as `@compmd/sandbox`'s `view.settled()`
 * says): its uses drawn, and their frames in their boxes with their last sizes. A test clicks in a component's frame
 * only then: before, the frame may still be where its use's fallback was, and the click lands elsewhere.
 *
 * @example
 * await page.goto(url);
 * await settled(page);
 * await frame.getByRole("button", { name: "Expand" }).click();
 */
export async function settled(page: PageElements): Promise<void> {
  await page.locator("[data-compmd-settled]").waitFor({ state: "attached" });
}

/**
 * A window tall enough for a test page to show whole, without scrolling. A test that clicks in a component's frame
 * opens its page at this size: Chrome routes a click into a frame, which runs in a process of its own, by where it last
 * drew the frame, so a click made just after Playwright scrolled the frame into view may go to the page under it
 * instead. On a page that never scrolls, nothing moves before a click. `previewOverflow` checks the page fits.
 *
 * @example
 * const page = await browser.newPage({ viewport: TALL_VIEWPORT });
 */
export const TALL_VIEWPORT = { width: 1280, height: 4000 } as const;

/**
 * How much taller the test page's document is than its pane, in pixels: 0 when it shows whole, without scrolling (see
 * `TALL_VIEWPORT`). Runs in the page: pass it to the browser's `evaluate`, once its components have drawn.
 *
 * @throws Error when the page has no preview pane.
 *
 * @example
 * expect(await page.evaluate(previewOverflow), "the page scrolls: open it taller").toBe(0);
 */
export function previewOverflow(): number {
  const pane = document.getElementById("preview")?.shadowRoot?.querySelector(".preview-page");
  if (!pane) throw new Error("the test page has no preview pane");
  return pane.scrollHeight - pane.clientHeight;
}

/**
 * What the test page's Console says went wrong, each once, as it says it: the document's diagnostics now (its code,
 * its place, its message), and each component's failure (its code, the component, why), what a component threw after
 * it drew (W118), and the tools' problems since it opened. Runs in the page: pass it to the browser's `evaluate`.
 *
 * @example
 * expect(await page.evaluate(reported)).toEqual([]);
 * await expect.poll(() => page.evaluate(reported)).toEqual([expect.stringMatching(/^W118 chart /)]);
 */
export function reported(): string[] {
  const console = document.getElementById("preview")?.shadowRoot?.querySelector("ol.console");
  if (!console) return [];
  const textOf = (element: Element | null): string => (element?.textContent ?? "").replace(/\s+/g, " ").trim();
  const lines = Array.from(console.children);
  const diagnostics = lines.filter((line) => line.classList.contains("diagnostics")).at(-1);
  const now = diagnostics ? Array.from(diagnostics.querySelectorAll("li"), textOf) : [];
  const failures = lines.filter((line) => ["problem", "fallback", "threw", "refused", "stopped"].some((kind) => line.classList.contains(kind))).map((line) => textOf(line.querySelector(":scope > span")));
  return [...new Set([...now, ...failures])];
}
