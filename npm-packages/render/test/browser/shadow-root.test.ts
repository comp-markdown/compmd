// A page rendered in a shadow root, as the README advises a host to (*The host's own styles*): the document's sheets
// don't reach it and a click's target, seen from the document, is the root's host. Its block rules apply there, a
// code frame's buttons work, an input keeps what the reader types, and code is highlighted, as in the document.
import { afterEach, describe, expect, it } from "vitest";
import { createPage, type Page } from "../../src/page.ts";
import type { ExpandedNode, ExpandedRoot } from "../../src/tree.ts";

let host: HTMLElement;
afterEach(() => {
  host.remove();
});

const param = (key: string, value: unknown, more: object = {}) => ({ key, breakpoint: null, value, ...more });
const text = (value: string): ExpandedNode => ({ type: "text", value });

/** A page in a fresh shadow root, and the root. */
function inShadow(options: Parameters<typeof createPage>[1] = {}): { page: Page; shadow: ShadowRoot; root: HTMLElement } {
  host = document.body.appendChild(document.createElement("div"));
  const shadow = host.attachShadow({ mode: "open" });
  const root = shadow.appendChild(document.createElement("main"));
  root.style.cssText = "width: 480px; font: 16px/1.5 sans-serif";
  return { page: createPage(root, options), shadow, root };
}

describe("a page in a shadow root", () => {
  it("has its rules in the root, not the document: a box's width, and the code frame's words", () => {
    const { page, shadow, root } = inShadow();
    const before = document.adoptedStyleSheets.length;
    page.render({ type: "root", children: [{ type: "componentContainer", name: "box", params: [param("width", "50%")], children: [{ type: "paragraph", children: [text("Half")] }] }, { type: "code", lang: "js", meta: null, value: "let a;" }] });
    expect(shadow.adoptedStyleSheets.length).toBeGreaterThan(0);
    expect(document.adoptedStyleSheets).toHaveLength(before);
    expect(Math.round((root.querySelector(".compmd-box") as HTMLElement).getBoundingClientRect().width)).toBe(240);
    expect(getComputedStyle(root.querySelector(".compmd-code-copy") as Element, "::before").content).toBe('"Copy"');
  });

  it("shows a both block's code when the reader clicks Show code, and hides it again", () => {
    const { page, root } = inShadow({ components: { mermaid: (target) => void (target.textContent = "drawn") } });
    page.render({ type: "root", children: [{ type: "code", lang: "mermaid", meta: null, value: "A --> B", render: "both", alt: "A, then B", component: { name: "mermaid", params: [param("code", "A --> B")] } }] });
    const pre = root.querySelector("pre") as HTMLElement;
    const toggle = root.querySelector<HTMLButtonElement>(".compmd-code-toggle") as HTMLButtonElement;
    expect(getComputedStyle(pre).display).toBe("none");
    toggle.click();
    expect(getComputedStyle(pre).display).toBe("block");
    expect(getComputedStyle(toggle, "::before").content).toBe('"Hide code"');
    toggle.click();
    expect(getComputedStyle(pre).display).toBe("none");
  });

  it("keeps what the reader types in a focused input while the page renders again", () => {
    const sets: unknown[] = [];
    const { page, root } = inShadow({ onSet: (_input, value) => sets.push(value) });
    const at = (value: string): ExpandedRoot => ({ type: "root", inputs: { region: { type: "string", value } }, children: [{ type: "componentLeaf", name: "text-input", params: [param("bind", "region", { input: "region" })], fallback: [text("Region")] }] });
    page.render(at("north"));
    const field = root.querySelector("input") as HTMLInputElement;
    field.focus();
    field.value = "sou";
    field.dispatchEvent(new Event("input"));
    // The page renders again with the value set a keystroke ago.
    page.render(at("so"));
    expect(field.value).toBe("sou");
    expect(sets).toEqual(["sou"]);
    field.blur();
    page.render(at("south"));
    expect(field.value).toBe("south");
  });

  it("highlights a code block", async () => {
    const { page, root } = inShadow({ highlight: (code) => [[{ text: code.slice(0, 3), color: { light: "#ff0000", dark: "#ff0000" } }, { text: code.slice(3) }]] });
    page.render({ type: "root", children: [{ type: "code", lang: "js", meta: null, value: "let a;" }] });
    await page.drawn();
    const token = root.querySelector(".compmd-line > span") as HTMLElement;
    expect(token.textContent).toBe("let");
    expect(getComputedStyle(token).color).toBe("rgb(255, 0, 0)");
  });
});
