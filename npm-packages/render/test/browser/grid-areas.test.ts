// A grid's named areas (spec §9.2): each block goes in the area its `grid-area` names, at each width, rather than all
// in one cell over each other.
import { afterEach, describe, expect, it } from "vitest";
import { createPage } from "../../src/page.ts";
import type { ExpandedNode } from "../../src/tree.ts";

let root: HTMLElement;
afterEach(() => {
  root.remove();
});

const param = (key: string, value: unknown, breakpoint: string | null = null) => ({ key, breakpoint, value });

/** A box in the area `area`, holding its name. */
const placed = (area: string): ExpandedNode => ({
  type: "componentContainer",
  name: "box",
  params: [param("grid-area", area)],
  children: [{ type: "paragraph", children: [{ type: "text", value: area }] }],
});

/** Where the map, the plots and the notes of the Author's Guide's newsletter are, on a page `width` pixels wide. */
function boxes(width: number): { map: DOMRect; plots: DOMRect; notes: DOMRect } {
  root = document.body.appendChild(document.createElement("main"));
  root.style.cssText = `width: ${String(width)}px; font: 16px/1.5 sans-serif`;
  const grid: ExpandedNode = {
    type: "componentContainer",
    name: "box",
    params: [
      param("display", "grid"),
      param("grid-template-areas", "'map' 'plots' 'notes'"),
      param("grid-template-columns", "2fr 1fr", "md"),
      param("grid-template-areas", "'map notes' 'plots notes'", "md"),
    ],
    children: [placed("map"), placed("plots"), placed("notes")],
  };
  createPage(root, {}).render({ type: "root", children: [grid] });
  const rect = (area: string) => [...root.querySelectorAll("p")].find((p) => p.textContent === area)?.getBoundingClientRect() ?? new DOMRect();
  return { map: rect("map"), plots: rect("plots"), notes: rect("notes") };
}

describe("grid-template-areas", () => {
  it("puts the blocks one under another in a narrow page", () => {
    const { map, plots, notes } = boxes(480);
    expect(plots.top).toBeGreaterThanOrEqual(map.bottom);
    expect(notes.top).toBeGreaterThanOrEqual(plots.bottom);
    expect(new Set([map.left, plots.left, notes.left]).size).toBe(1);
  });

  it("puts the notes beside the map and the plots from md up", () => {
    const { map, plots, notes } = boxes(900);
    expect(plots.top).toBeGreaterThanOrEqual(map.bottom);
    expect(plots.left).toBe(map.left);
    expect(notes.left).toBeGreaterThanOrEqual(map.right);
    expect(notes.top).toBe(map.top);
  });
});
