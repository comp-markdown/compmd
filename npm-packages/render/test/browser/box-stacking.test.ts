// A drawing whose own layers stack high, as an editor's canvas does (docs/box-controls.md): the toolbar and the hand
// tool's layer stay above it, so a click on them lands, whatever `z-index` the drawing uses.
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import type { Mount } from "../../src/contract.ts";
import { controlsPage, diagram, DRAWING, mermaid, shownWidth } from "./controls-page.ts";

/** The drawing, with a layer over all of the box that stacks above anything at a small `z-index`, and takes clicks. */
const stacked: Mount = (target, context) => {
  mermaid(target, context);
  const layer = target.appendChild(document.createElement("canvas"));
  layer.className = "high-layer";
  layer.style.cssText = "position: fixed; inset: 0; z-index: 10; width: 100vw; height: 100vh";
};

let opened: ReturnType<typeof controlsPage> | undefined;
afterEach(() => {
  opened?.destroy();
  opened = undefined;
});

/** What a click at the middle of `element` lands on. */
function hit(element: HTMLElement): Element | null {
  const { left, top, width, height } = element.getBoundingClientRect();
  return document.elementFromPoint(left + width / 2, top + height / 2);
}

describe("a drawing whose layers stack high", () => {
  it("leaves the toolbar above it: a click on a button lands on the button", async () => {
    opened = controlsPage([diagram()], document.body, stacked);
    const { button, view } = opened;
    await expect.poll(() => view.scrollWidth).toBe(DRAWING.width);
    for (const name of ["Zoom in", "Zoom out", "Fit", "Pan", "Expand"]) expect(button(name).contains(hit(button(name)))).toBe(true);
  });

  it("zooms by the toolbar's Zoom in and expands by its Expand, clicked as a reader does", async () => {
    opened = controlsPage([diagram()], document.body, stacked);
    const { box, button, view } = opened;
    await expect.poll(() => view.scrollWidth).toBe(DRAWING.width);
    const before = shownWidth(box);
    await userEvent.click(button("Zoom in"));
    await expect.poll(() => shownWidth(box)).toBeGreaterThan(before);
    await userEvent.click(button("Expand"));
    expect(box.matches(":popover-open")).toBe(true);
  });

  it("leaves the hand tool's layer above it while the hand is on", async () => {
    opened = controlsPage([diagram()], document.body, stacked);
    const { button, hand, view } = opened;
    await expect.poll(() => view.scrollWidth).toBe(DRAWING.width);
    await userEvent.click(button("Pan"));
    expect(hit(view)).toBe(hand);
  });
});
