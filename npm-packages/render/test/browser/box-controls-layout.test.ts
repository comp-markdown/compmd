// A box with controls at its starting zoom (docs/box-controls.md, decisions 4 and 9): the mermaid pack's demo, three
// framed drawings one after the other, a box 3rem tall the drawing is fitted in, one whose drawing is at the start of
// its box, and a drawing wider than its column, which starts fitted to it, or keeps its natural size at zoom=natural,
// laid out as without controls.
import { afterEach, describe, expect, it } from "vitest";
import { createPage } from "../../src/page.ts";
import type { ExpandedNode } from "../../src/tree.ts";
import { FRAME, framedDrawing } from "./framed-drawing.ts";

const COLUMN = 600;
/** Each drawing's natural size; only the long road's is wider than the column. */
const DRAWINGS = { short: [360, 64], start: [200, 64], long: [1600, 64] } as const;

type Name = keyof typeof DRAWINGS;

/** Whether a block has a rendered block's controls, and with them where its view starts, when it says. */
type Controls = false | { zoom?: "natural" };

/** A ```mermaid block drawn by `name`, with the box params `params`, and `controls`. */
const block = (name: Name, params: Record<string, string>, controls: Controls): ExpandedNode => ({
  type: "code",
  lang: "mermaid",
  meta: null,
  value: "A --> B",
  alt: name,
  component: {
    name,
    params: [
      { key: "controls", breakpoint: null, value: controls ? ["zoom", "expand"] : false },
      ...Object.entries({ ...params, ...(controls ? controls : {}) }).map(([key, value]) => ({ key, breakpoint: null, value })),
      { key: "code", breakpoint: null, value: "A --> B" },
    ],
  },
});

const demo = (controls: Controls): ExpandedNode[] => [block("short", { height: "3rem" }, controls), block("start", { "object-position": "center start" }, controls), block("long", {}, controls)];

let root: HTMLElement | undefined;
afterEach(() => {
  root?.remove();
  root = undefined;
});

type Rect = [left: number, top: number, width: number, height: number];

/** The demo, with `controls` or none, in a column `COLUMN` pixels wide. */
function draw(controls: Controls): HTMLElement {
  root?.remove();
  root = document.body.appendChild(document.createElement("main"));
  root.style.cssText = `width: ${String(COLUMN)}px; font: 16px/1.5 sans-serif`;
  const components = Object.fromEntries(Object.entries(DRAWINGS).map(([name, [width, height]]) => [name, framedDrawing(width, height)]));
  createPage(root, { components }).render({ type: "root", children: demo(controls) });
  return root;
}

/** `element`'s rectangle from the column's top left corner, in whole CSS pixels. */
function rectOf(element: Element): Rect {
  const [outer, rect] = [root!.getBoundingClientRect(), element.getBoundingClientRect()];
  return [rect.left - outer.left, rect.top - outer.top, rect.width, rect.height].map(Math.round) as Rect;
}

/** Each box's rectangle, its frame's, and its drawing's width. */
function layoutOf(page: HTMLElement) {
  return [...page.querySelectorAll<HTMLElement>(".compmd-component")].map((box) => {
    const frame = box.querySelector(`.${FRAME}`) as HTMLElement;
    return { box: rectOf(box), frame: rectOf(frame), drawing: Math.round((frame.firstElementChild as Element).getBoundingClientRect().width) };
  });
}

describe("a box with controls, at its starting zoom", () => {
  it("lays out as without them at zoom=natural: the same boxes, the drawings fitted, placed and at their natural size", async () => {
    const without = layoutOf(draw(false));
    expect(without.map(({ box }) => box)).toEqual([
      [0, 0, COLUMN, 48],
      [0, 48, COLUMN, 64],
      [0, 112, COLUMN, 64],
    ]);
    const page = draw({ zoom: "natural" });
    await expect.poll(() => page.querySelectorAll(".compmd-has-controls").length).toBe(3);
    // The view measures the drawing at the next frame.
    await expect.poll(() => layoutOf(page).map(({ box }) => box)).toEqual(without.map(({ box }) => box));
    const controlled = layoutOf(page);
    // The fitted and the placed drawings' frames are their boxes, as without controls.
    expect(controlled.slice(0, 2)).toEqual(without.slice(0, 2));
    // The long road keeps its natural width: the view scrolls it, not its frame.
    expect(controlled[2]?.drawing).toBe(DRAWINGS.long[0]);
    expect(without[2]?.drawing).toBe(DRAWINGS.long[0]);
  });

  it("fits by default a drawing wider than its column, its box as tall as it shows, and leaves narrower ones as they are", async () => {
    const without = layoutOf(draw(false));
    const page = draw({});
    const fitted = Math.round((DRAWINGS.long[1] * COLUMN) / DRAWINGS.long[0]);
    await expect.poll(() => layoutOf(page)[2]?.frame).toEqual([0, 112, COLUMN, fitted]);
    expect(layoutOf(page)[2]?.box).toEqual([0, 112, COLUMN, fitted]);
    expect(layoutOf(page).slice(0, 2)).toEqual(without.slice(0, 2));
  });

  it("keeps each drawing in its box, above the next", async () => {
    const page = draw({ zoom: "natural" });
    // The view measures the drawing at the next frame, and makes the long road's inside its width.
    await expect.poll(() => layoutOf(page)[2]?.frame[2]).toBe(DRAWINGS.long[0]);
    const layout = layoutOf(page);
    for (const [at, { box, frame }] of layout.entries()) {
      const [, top, , height] = box;
      expect(frame[1]).toBeGreaterThanOrEqual(top);
      expect(frame[1] + frame[3]).toBeLessThanOrEqual(top + height);
      const next = layout[at + 1];
      if (next) expect(frame[1] + frame[3]).toBeLessThanOrEqual(next.box[1]);
    }
  });

  it("zooms a box 3rem tall from the drawing fitted in it, the view scrolling it, the box keeping its size", async () => {
    const page = draw({});
    const box = page.querySelector<HTMLElement>(".compmd-has-controls") as HTMLElement;
    await expect.poll(() => layoutOf(page)[0]?.frame).toEqual([0, 0, COLUMN, 48]);
    (box.querySelector(".compmd-toolbar button") as HTMLButtonElement).click();
    await expect.poll(() => layoutOf(page)[0]?.frame).toEqual([0, 0, COLUMN * 1.25, 48 * 1.25]);
    expect(layoutOf(page)[0]?.box).toEqual([0, 0, COLUMN, 48]);
    const view = box.querySelector(".compmd-view") as HTMLElement;
    expect(view.scrollHeight).toBe(60);
  });
});
