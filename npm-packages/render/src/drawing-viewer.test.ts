import { afterEach, describe, expect, it } from "vitest";
import type { ControlParams } from "./control-params.ts";
import { HAND, HAS_CONTROLS, INSIDE, STATUS, TOOLBAR, VIEW } from "./control-rules.ts";
import { DrawingViewer } from "./drawing-viewer.ts";

const BOTH: ControlParams = { zoom: true, expand: true, start: "natural" };

let viewers: DrawingViewer[] = [];
afterEach(() => {
  for (const viewer of viewers) viewer.destroy();
  viewers = [];
  document.body.replaceChildren();
});

function setup(controls: ControlParams = BOTH, label = "Draft, then review") {
  const box = document.body.appendChild(document.createElement("div"));
  const viewer = new DrawingViewer(box, controls, label, "extra");
  viewers.push(viewer);
  const button = (name: string) => box.querySelector<HTMLButtonElement>(`button[aria-label^="${name}"]`);
  return { box, viewer, button };
}

describe("DrawingViewer", () => {
  it("builds the toolbar, the view holding the inside, the hand tool's layer and the live region in the box", () => {
    const { box, viewer } = setup();
    expect(box.classList.contains(HAS_CONTROLS)).toBe(true);
    expect([...box.children].map((child) => child.className)).toEqual([TOOLBAR, VIEW, HAND, STATUS]);
    expect(viewer.inside.parentElement?.className).toBe(VIEW);
    expect([...viewer.inside.classList]).toEqual([INSIDE, "extra"]);
    expect(viewer.inside.textContent).toBe("");
  });

  it("names the buttons for the drawing, or the drawing when it has no text alternative", () => {
    expect(setup().button("Zoom in")?.getAttribute("aria-label")).toBe("Zoom in on Draft, then review");
    expect(setup(BOTH, "  ").button("Zoom in")?.getAttribute("aria-label")).toBe("Zoom in on the drawing");
  });

  it("says the scale after each zoom, and Fit turns the hand tool off", () => {
    const { box, button } = setup();
    button("Zoom in")?.click();
    expect(box.querySelector(`.${STATUS}`)?.textContent).toBe("125%");
    button("Pan")?.click();
    expect(button("Pan")?.getAttribute("aria-pressed")).toBe("true");
    expect(box.querySelector<HTMLElement>(`.${HAND}`)?.hidden).toBe(false);
    button("Fit")?.click();
    expect(box.querySelector(`.${STATUS}`)?.textContent).toBe("100%");
    expect(button("Pan")?.getAttribute("aria-pressed")).toBe("false");
  });

  it("starts the view where zoom says, and again only when that changes", () => {
    const { viewer, button } = setup({ ...BOTH, start: "fit" });
    button("Zoom in")?.click();
    viewer.update({ ...BOTH, start: "fit" }, "Draft, then review");
    expect(viewer.inside.style.zoom).toBe("1.25");
    viewer.update(BOTH, "Draft, then review");
    expect(viewer.inside.style.zoom).toBe("");
  });

  it("takes the toolbar away, and the hand tool off, when an update has none", () => {
    const { box, viewer, button } = setup();
    button("Pan")?.click();
    viewer.update(undefined, "Draft, then review");
    expect(box.querySelector<HTMLElement>(`.${TOOLBAR}`)?.hidden).toBe(true);
    expect(box.querySelector<HTMLElement>(`.${HAND}`)?.hidden).toBe(true);
  });

  it("expands over the window and closes again, the button saying which", () => {
    const { box, viewer, button } = setup({ zoom: false, expand: true, start: "natural" });
    box.showPopover = () => undefined;
    box.hidePopover = () => undefined;
    button("Expand")?.click();
    expect(box.getAttribute("popover")).toBe("manual");
    expect(button("Close")).not.toBeNull();
    button("Close")?.click();
    expect(box.hasAttribute("popover")).toBe(false);
    expect(document.activeElement).toBe(button("Expand"));
    button("Expand")?.click();
    viewer.update({ zoom: true, expand: false, start: "natural" }, "Draft, then review");
    expect(box.hasAttribute("popover")).toBe(false);
  });
});
