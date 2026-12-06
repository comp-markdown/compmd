// The tooltips of a box's toolbar (docs/box-controls.md, decision 6): a short name of what each button does, shown while
// the pointer is over it or it has keyboard focus, beside the toolbar inside the box, in the controls' look, never on
// paper.
import { afterEach, describe, expect, it } from "vitest";
import { commands, userEvent } from "vitest/browser";
import type { ExpandedCode } from "../../src/tree.ts";
import { controlsPage, diagram } from "./controls-page.ts";

let opened: ReturnType<typeof controlsPage> | undefined;
afterEach(async () => {
  opened?.destroy();
  opened = undefined;
  await commands.emulateMedia("screen");
});

/** The diagram in a box 3rem tall, the shortest a demo has. */
function open() {
  const node = diagram() as ExpandedCode;
  const component = node.component!;
  opened = controlsPage([{ ...node, component: { ...component, params: [...component.params, { key: "height", breakpoint: null, value: "3rem" }] } }]);
  return opened;
}

/** `button`'s tooltip. */
const tooltipOf = (button: HTMLButtonElement) => button.querySelector(".compmd-tooltip") as HTMLElement;

/** Whether `element` shows. */
const shows = (element: HTMLElement) => element.checkVisibility();

/** Whether `inner` is inside `outer`, within half a pixel each side: rectangles are fractional. */
function within(inner: DOMRect, outer: DOMRect): boolean {
  return inner.left >= outer.left - 0.5 && inner.right <= outer.right + 0.5 && inner.top >= outer.top - 0.5 && inner.bottom <= outer.bottom + 0.5;
}

const overlaps = (one: DOMRect, other: DOMRect) => one.left < other.right && other.left < one.right && one.top < other.bottom && other.top < one.bottom;

describe("a toolbar button's tooltip", () => {
  it("shows a short name of what the button does while the pointer is over it, inside the box and beside the toolbar", async () => {
    const { box, button, toolbar } = open();
    const fit = button("Fit");
    expect(shows(tooltipOf(fit))).toBe(false);
    await userEvent.hover(fit);
    await expect.poll(() => shows(tooltipOf(fit))).toBe(true);
    expect(tooltipOf(fit).textContent).toBe("Fit to the box");
    expect(fit.getAttribute("aria-label")).toBe("Fit A, then B to the box");
    const shown = tooltipOf(fit).getBoundingClientRect();
    expect(within(shown, box.getBoundingClientRect())).toBe(true);
    expect(overlaps(shown, toolbar.getBoundingClientRect())).toBe(false);
    for (const other of ["Zoom in", "Zoom out", "Pan", "Expand"]) expect(shows(tooltipOf(button(other)))).toBe(false);
    await userEvent.unhover(fit);
    await expect.poll(() => shows(tooltipOf(fit))).toBe(false);
  });

  it("shows while its button has keyboard focus, and moves with focus along the toolbar", async () => {
    const { before, button } = open();
    before.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(button("Zoom in"));
    await expect.poll(() => shows(tooltipOf(button("Zoom in")))).toBe(true);
    expect(tooltipOf(button("Zoom in")).textContent).toBe("Zoom in");
    await userEvent.keyboard("{End}");
    await expect.poll(() => shows(tooltipOf(button("Expand")))).toBe(true);
    expect(tooltipOf(button("Expand")).textContent).toBe("Expand");
    expect(shows(tooltipOf(button("Zoom in")))).toBe(false);
  });

  it("takes the controls' look from the host's custom properties", async () => {
    const { root, button } = open();
    root.style.setProperty("--compmd-control-background", "rgb(1, 2, 3)");
    root.style.setProperty("--compmd-control-color", "rgb(250, 251, 252)");
    await userEvent.hover(button("Zoom out"));
    const style = getComputedStyle(tooltipOf(button("Zoom out")));
    expect([style.backgroundColor, style.color]).toEqual(["rgb(1, 2, 3)", "rgb(250, 251, 252)"]);
  });

  it("never prints", async () => {
    const { button } = open();
    await userEvent.hover(button("Zoom in"));
    await commands.emulateMedia("print");
    expect(getComputedStyle(tooltipOf(button("Zoom in"))).display).toBe("none");
  });
});
