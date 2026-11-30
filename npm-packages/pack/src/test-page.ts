// What a pack's browser tests read of its test page (`compmd-pack dev`), so they don't depend on how the Developer
// Tools lay it out: upgrading `@compmd/pack` updates this with the page.

/**
 * What the test page's Console says went wrong, each once, as it says it: the document's diagnostics now (its code,
 * its place, its message), and each component's failure (its code, the component, why) and the tools' problems since
 * it opened. Runs in the page: pass it to the browser's `evaluate`.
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
  const failures = lines.filter((line) => ["problem", "fallback", "refused", "stopped"].some((kind) => line.classList.contains(kind))).map((line) => textOf(line.querySelector(":scope > span")));
  return [...new Set([...now, ...failures])];
}
