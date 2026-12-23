// A box's controls in the page (docs/box-controls.md, decisions 4, 6, 7 and 9): zoom and its keys, the hand tool, the
// toolbar's names and keyboard, the live region, and paper. Expand is in `box-expand.test.ts`.
import { afterEach, describe, expect, it } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { COLUMN, controlsPage, diagram, DRAWING, shownWidth } from "./controls-page.ts";

let opened: ReturnType<typeof controlsPage> | undefined;
afterEach(async () => {
  opened?.destroy();
  opened = undefined;
  await commands.emulateMedia("screen");
});

function open(...args: Parameters<typeof diagram>) {
  opened = controlsPage([diagram(...args)]);
  return opened;
}

/** The view's width inside the box's 1px border. */
const INNER = COLUMN - 2;
/** The scale that fits the drawing to the box. */
const FIT = INNER / DRAWING.width;

/** Widths compared within half a pixel: the drawing's scaled width is rounded to the device's pixels. */
const near = (value: number): unknown => expect.closeTo(value, 0);

describe("zoom", () => {
  it("starts at the natural size with zoom=natural, the view scrolling the drawing, and is focusable so", async () => {
    const { view, box } = open(["zoom", "expand"], "natural");
    await expect.poll(() => view.scrollWidth).toBe(DRAWING.width);
    expect(shownWidth(box)).toBe(DRAWING.width);
    expect(view.clientWidth).toBe(INNER);
    expect(view.tabIndex).toBe(0);
  });

  it("starts fitting the box's width by default", async () => {
    const { box, view } = open(["zoom", "expand"], null);
    await expect.poll(() => Math.round(shownWidth(box))).toBe(INNER);
    expect(view.scrollWidth).toBe(INNER);
    expect(view.hasAttribute("tabindex")).toBe(false);
  });

  it("fits, zooms in by 1.25 and out to the fit, saying the scale each time", async () => {
    const { box, button, status } = open();
    await expect.poll(() => box.querySelector(".compmd-view")?.scrollWidth).toBe(DRAWING.width);
    await userEvent.click(button("Fit"));
    expect(shownWidth(box)).toEqual(near(INNER));
    expect(status.textContent).toBe(`${String(Math.round(FIT * 100))}%`);
    await userEvent.click(button("Zoom in"));
    expect(shownWidth(box)).toEqual(near(DRAWING.width * FIT * 1.25));
    expect(status.textContent).toBe(`${String(Math.round(FIT * 125))}%`);
    await userEvent.click(button("Zoom out"));
    await userEvent.click(button("Zoom out"));
    expect(shownWidth(box)).toEqual(near(INNER));
  });

  it("zooms by + and - and fits by 0 while the view has focus, and scrolls it by the arrow keys", async () => {
    const { view, status, box } = open();
    await expect.poll(() => view.tabIndex).toBe(0);
    view.focus();
    await userEvent.keyboard("+");
    expect(status.textContent).toBe("125%");
    expect(shownWidth(box)).toEqual(near(1000));
    await userEvent.keyboard("=");
    expect(status.textContent).toBe("156%");
    await userEvent.keyboard("-");
    await userEvent.keyboard("-");
    expect(status.textContent).toBe("100%");
    await userEvent.keyboard("{ArrowRight}");
    await expect.poll(() => view.scrollLeft).toBeGreaterThan(0);
    await userEvent.keyboard("0");
    expect(status.textContent).toBe(`${String(Math.round(FIT * 100))}%`);
    expect(view.scrollLeft).toBe(0);
  });

  it("measures the drawing again when it changes size", async () => {
    const { box } = open(["zoom"], "fit");
    await expect.poll(() => Math.round(shownWidth(box))).toBe(INNER);
    (box.querySelector(".drawing") as HTMLElement).style.width = `${String(DRAWING.width * 2)}px`;
    await expect.poll(() => Math.round(shownWidth(box))).toBe(INNER);
  });

  it("keeps where the reader scrolled to when it measures again", async () => {
    const { box, view, inside } = open();
    await expect.poll(() => view.scrollWidth).toBe(DRAWING.width);
    view.scrollLeft = 120;
    (box.querySelector(".drawing") as HTMLElement).style.width = `${String(DRAWING.width + 100)}px`;
    await expect.poll(() => inside.style.inlineSize).toBe(`${String(DRAWING.width + 100)}px`);
    expect(view.scrollLeft).toBe(120);
  });

  // WebKit scrolls smoothly by a wheel, and stops where it is when the view's scroll is clamped or written (CMD-849).
  it("lets a wheel's scroll reach its end while it measures the drawing again", async () => {
    const { box, button, view } = open();
    await expect.poll(() => view.scrollWidth).toBe(DRAWING.width);
    await userEvent.click(button("Zoom in"));
    const drawing = box.querySelector(".drawing") as HTMLElement;
    const change = () => {
      drawing.append(document.createElement("i"));
    };
    view.addEventListener("wheel", change, { passive: true });
    view.addEventListener("scroll", change);
    await commands.wheel(".compmd-view", 200, 0);
    await expect.poll(() => view.scrollLeft).toBe(200);
  });
});

describe("the hand tool", () => {
  it("covers the drawing while it is on, and dragging it pans the view", async () => {
    const { button, hand, view } = open();
    await expect.poll(() => view.scrollWidth).toBe(DRAWING.width);
    expect(getComputedStyle(hand).display).toBe("none");
    await userEvent.click(button("Pan"));
    expect(button("Pan").getAttribute("aria-pressed")).toBe("true");
    expect(getComputedStyle(hand).cursor).toBe("grab");
    const covered = view.getBoundingClientRect();
    expect(document.elementFromPoint(covered.left + covered.width / 2, covered.top + covered.height / 2)).toBe(hand);
    await commands.drag(".compmd-hand", -150, 0);
    expect(view.scrollLeft).toBeGreaterThan(0);
    expect(view.scrollTop).toBe(0);
  });

  it("turns off by its button, by Escape and by Fit", async () => {
    const { button, hand } = open();
    await userEvent.click(button("Pan"));
    await userEvent.click(button("Pan"));
    expect(hand.hidden).toBe(true);
    await userEvent.click(button("Pan"));
    await userEvent.keyboard("{Escape}");
    expect(hand.hidden).toBe(true);
    expect(button("Pan").getAttribute("aria-pressed")).toBe("false");
    await userEvent.click(button("Pan"));
    await userEvent.click(button("Fit"));
    expect(hand.hidden).toBe(true);
  });
});

describe("the toolbar", () => {
  it("names each button for what it does to the drawing", async () => {
    open();
    for (const name of ["Zoom in on A, then B", "Zoom out of A, then B", "Fit A, then B to the box", "Pan A, then B by dragging", "Expand A, then B"]) {
      await expect.element(page.getByRole("toolbar").getByRole("button", { name, exact: true })).toBeInTheDocument();
    }
  });

  it("is reached once by Tab, the arrow keys moving along it, and shows while focus is in it", async () => {
    const { before, button, toolbar, view } = open();
    await expect.poll(() => view.tabIndex).toBe(0);
    await userEvent.hover(before);
    await expect.poll(() => getComputedStyle(toolbar).opacity).toBe("0");
    before.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(button("Zoom in"));
    await expect.poll(() => getComputedStyle(toolbar).opacity).toBe("1");
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(button("Zoom out"));
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(document.activeElement).toBe(button("Expand"));
    await userEvent.tab();
    expect(document.activeElement).toBe(view);
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(button("Expand"));
  });

  it("shows while the pointer is over the box, in its top end corner", async () => {
    const { box, toolbar } = open();
    await userEvent.hover(box);
    await expect.poll(() => getComputedStyle(toolbar).opacity).toBe("1");
    const [outer, bar] = [box.getBoundingClientRect(), toolbar.getBoundingClientRect()];
    expect(outer.right - bar.right).toBeLessThan(8);
    expect(bar.top - outer.top).toBeLessThan(8);
  });

  it("stays in its corner while the view scrolls", async () => {
    const { box, toolbar, view } = open();
    await expect.poll(() => view.scrollWidth).toBe(DRAWING.width);
    const before = toolbar.getBoundingClientRect().left;
    view.scrollLeft = 200;
    expect(toolbar.getBoundingClientRect().left).toBe(before);
    expect(box.getBoundingClientRect().width).toBe(COLUMN);
  });
});

describe("on paper", () => {
  it("prints the drawing at its size without the toolbar, the hand tool or the live region, whatever the reader did", async () => {
    const { button, toolbar, hand, status, inside, view } = open();
    await userEvent.click(button("Zoom in"));
    await userEvent.click(button("Pan"));
    await commands.emulateMedia("print");
    for (const part of [toolbar, hand, status]) expect(getComputedStyle(part).display).toBe("none");
    expect(getComputedStyle(inside).zoom).toBe("1");
    expect(inside.getBoundingClientRect().width).toBe(view.clientWidth);
    expect(getComputedStyle(view).overflowX).toBe("visible");
  });
});
