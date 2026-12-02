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
