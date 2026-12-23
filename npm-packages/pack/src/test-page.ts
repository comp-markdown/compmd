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
 * Resolves once the test page's document has rendered and its view has settled (`data-compmd-settled`, as
 * `@compmd/sandbox`'s `view.settled()` says): its uses drawn, and their frames in their boxes with their last sizes. A
 * test clicks in a component's frame only then: before, the frame may still be where its use's fallback was, and the
 * click lands elsewhere. The document has something to show: a page of an empty one never resolves.
 *
 * @example
 * await page.goto(url);
 * await settled(page);
 * await clickIn(frame.getByRole("button", { name: "Play" }));
 */
export async function settled(page: PageElements): Promise<void> {
  // The view settles a first time while it is empty, before its document has come. A render takes the mark off before it
  // draws, so a view with content and the mark has settled since.
  await page.locator("[data-compmd-settled]:not(:empty)").waitFor({ state: "attached" });
}

/** An element a test clicks: a Playwright `Locator` is one. */
export interface ClickTarget {
  hover(): Promise<unknown>;
  evaluate(read: (element: Element) => boolean): Promise<boolean>;
  click(): Promise<unknown>;
}

/** How long `clickIn` moves the pointer before it gives up, in milliseconds. */
const POINTER_TIMEOUT = 5_000;

/**
 * Clicks `target`, an element in a component's frame, once its frame sees the pointer over it. Chrome runs a frame in
 * a process of its own and routes a click into it by where it last presented the frame: just after the frame moved (a
 * scroll, which a click itself may cause) or got its place (the page settling), a click goes to the page under it
 * instead, and the frame hears nothing or half of it. So the pointer is moved over `target` until `target` itself is
 * hovered, which only its own frame can say; a click there then goes where the pointer did. A test clicks in a frame
 * with this, never with the element's own `click()`.
 *
 * @throws Error when `target`'s frame hasn't seen the pointer over it after 5 s: something covers it.
 *
 * @example
 * await settled(page);
 * await clickIn(frame.getByRole("button", { name: "Play" }));
 */
export async function clickIn(target: ClickTarget): Promise<void> {
  const deadline = Date.now() + POINTER_TIMEOUT;
  for (;;) {
    await target.hover();
    if (await target.evaluate((element) => element.matches(":hover"))) break;
    if (Date.now() >= deadline) throw new Error("clickIn: the element's frame never saw the pointer over it, so a click wouldn't reach it. Is something over it?");
  }
  await target.click();
}

/**
 * The selector of the player pages' frames a host's page holds, one for each provider's page a use opens
 * (`@compmd/sandbox`'s `player.html`): a test that checks the box the reader sees (printed, hidden) reads that frame.
 *
 * @example
 * expect(await page.locator(PLAYER_PAGES).first().isVisible()).toBe(false);
 */
export const PLAYER_PAGES = 'iframe[src$="/player.html"]';

/** A frame's elements, by selector: a Playwright `Locator`'s `contentFrame()` is one. */
export interface FrameElements<L> {
  locator(selector: string): L;
}

/** A browser page's frames, by selector and position: a Playwright `Page` has them. */
export interface PlayerPages<L> {
  locator(selector: string): { count(): Promise<number>; nth(index: number): { contentFrame(): FrameElements<L> } };
}

/**
 * The frame of the `index`th provider's page on the test page whose address starts with `prefix`, counted in the
 * page's order. A host's page frames a provider's page through a player page of the frames' origin, so that frame is
 * one down, in the `index`th player page: read it here, so a test doesn't depend on how the host's page frames it.
 *
 * @example
 * const player = providerFrame(page, 0, "https://www.youtube-nocookie.com/");
 * expect(await player.getAttribute("src")).toBe(EMBED);
 * expect(await player.contentFrame().locator("#player").textContent()).toBe("The player");
 */
export function providerFrame<L>(page: PlayerPages<L>, index: number, prefix: string): L {
  return page.locator(PLAYER_PAGES).nth(index).contentFrame().locator(`iframe[src^="${prefix}"]`);
}

/**
 * How many provider's pages whose address starts with `prefix` the test page shows now, each in its player page: poll
 * it until it is the number of uses that open one.
 *
 * @example
 * await expect.poll(() => providerFrameCount(page, "https://www.youtube-nocookie.com/")).toBe(2);
 */
export async function providerFrameCount<L extends { count(): Promise<number> }>(page: PlayerPages<L>, prefix: string): Promise<number> {
  const players = await page.locator(PLAYER_PAGES).count();
  const counts = await Promise.all(Array.from({ length: players }, (_, index) => providerFrame(page, index, prefix).count()));
  return counts.reduce((sum, count) => sum + count, 0);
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

/**
 * The state files the test page's uses saved (docs/component-state.md), by their destination as the document writes
 * it, each as text: the page keeps them in its memory, never in the pack's folder. Runs in the page: pass it to the
 * browser's `evaluate`.
 *
 * @example
 * await expect.poll(() => page.evaluate(savedFiles)).toHaveProperty(["./files/plan.excalidraw"]);
 */
export function savedFiles(): Record<string, string> {
  // `SAVED_FILES` in `dev.ts`: a function the browser runs can't import it.
  const saved = (globalThis as { compmdPackSavedFiles?: Map<string, string> }).compmdPackSavedFiles;
  return Object.fromEntries(saved ?? []);
}
