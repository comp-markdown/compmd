// Expand (docs/box-controls.md, decisions 5, 7 and 9): the box over the whole window in the top layer, from inside a
// size container too, its place kept, focus kept in it, Escape and Close putting it back as it was, and paper.
import { afterEach, describe, expect, it } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { controlsPage, diagram, DRAWING, shownWidth } from "./controls-page.ts";

let opened: ReturnType<typeof controlsPage> | undefined;
let container: HTMLElement | undefined;
afterEach(async () => {
  opened?.destroy();
  opened = undefined;
  container?.remove();
  container = undefined;
  await commands.emulateMedia("screen");
});

function open(controls?: string[], parent?: HTMLElement) {
  opened = controlsPage([diagram(controls)], parent);
  return opened;
}

const isOpen = (box: HTMLElement) => box.matches(":popover-open");

describe("expand", () => {
  it("shows the box over the whole window, the drawing fitted to it, and its place kept in the page", async () => {
    const { box, button, view } = open();
    await expect.poll(() => view.scrollWidth).toBe(DRAWING.width);
    const place = box.getBoundingClientRect();
    await userEvent.click(button("Expand"));
    expect(isOpen(box)).toBe(true);
    const shown = box.getBoundingClientRect();
    expect([shown.left, shown.top, shown.width, shown.height]).toEqual([0, 0, window.innerWidth, window.innerHeight]);
    const placeholder = box.previousElementSibling as HTMLElement;
    expect(placeholder.className).toBe("compmd-placeholder");
    expect([placeholder.getBoundingClientRect().width, placeholder.getBoundingClientRect().height]).toEqual([place.width, place.height]);
    const fit = Math.min(4, view.clientWidth / DRAWING.width, view.clientHeight / DRAWING.height);
    await expect.poll(() => Math.round(shownWidth(box))).toBe(Math.round(DRAWING.width * fit));
    expect(getComputedStyle(view).overscrollBehaviorY).toBe("contain");
    await expect.element(page.getByRole("button", { name: "Close A, then B" })).toBeInTheDocument();
  });

  it("takes the window from inside a size container, which a fixed box would be held to", async () => {
    container = document.body.appendChild(document.createElement("div"));
    container.style.cssText = "container-type: inline-size; width: 300px; margin: 40px";
    const { box, button } = open(["expand"], container);
    await userEvent.click(button("Expand"));
    expect(box.getBoundingClientRect().width).toBe(window.innerWidth);
    expect(box.getBoundingClientRect().left).toBe(0);
  });

  it("puts the box back by Close, with the zoom it had and focus on Expand", async () => {
    const { box, button, view } = open();
    await expect.poll(() => view.scrollWidth).toBe(DRAWING.width);
    await userEvent.click(button("Zoom in"));
    const zoomed = shownWidth(box);
    await userEvent.click(button("Expand"));
    await userEvent.click(button("Close"));
    expect(isOpen(box)).toBe(false);
    expect(box.previousElementSibling?.className).not.toBe("compmd-placeholder");
    expect(document.activeElement).toBe(button("Expand"));
    await expect.poll(() => shownWidth(box)).toBe(zoomed);
  });

  it("closes by Escape, after the hand tool's own Escape", async () => {
    const { box, button } = open();
    await userEvent.click(button("Expand"));
    await userEvent.click(button("Pan"));
    await userEvent.keyboard("{Escape}");
    expect(button("Pan").getAttribute("aria-pressed")).toBe("false");
    expect(isOpen(box)).toBe(true);
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => isOpen(box)).toBe(false);
    expect(document.activeElement).toBe(button("Expand"));
  });

  it("keeps focus in the box while it is open", async () => {
    const { box, button } = open();
    await userEvent.click(button("Expand"));
    const close = button("Close");
    expect(document.activeElement).toBe(close);
    for (let i = 0; i < 4; i++) {
      await userEvent.tab();
      expect(box.contains(document.activeElement)).toBe(true);
    }
    close.focus();
    await userEvent.tab({ shift: true });
    expect(box.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(close);
  });

  it("prints an expanded box in its place, and shows it over the window again after", async () => {
    const { box, button, toolbar } = open();
    await userEvent.click(button("Expand"));
    await commands.emulateMedia("print");
    await expect.poll(() => isOpen(box)).toBe(false);
    expect(getComputedStyle(box.previousElementSibling as HTMLElement).display).toBe("none");
    expect(getComputedStyle(toolbar).display).toBe("none");
    await commands.emulateMedia("screen");
    await expect.poll(() => isOpen(box)).toBe(true);
  });
});
