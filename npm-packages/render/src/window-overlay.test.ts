import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { PLACEHOLDER } from "./control-rules.ts";
import { WindowOverlay } from "./window-overlay.ts";

let overlays: WindowOverlay[] = [];
afterEach(() => {
  for (const overlay of overlays) overlay.destroy();
  overlays = [];
  document.body.replaceChildren();
});

/** A box in a page, with the popover methods happy-dom hasn't, and a button to focus when it closes. */
function setup() {
  const page = document.body.appendChild(document.createElement("main"));
  const box = page.appendChild(document.createElement("div"));
  const button = box.appendChild(document.createElement("button"));
  const shown: boolean[] = [];
  box.showPopover = () => void shown.push(true);
  box.hidePopover = () => void shown.push(false);
  box.getBoundingClientRect = () => ({ width: 300, height: 120 }) as DOMRect;
  const onChange = vi.fn();
  const overlay = new WindowOverlay(box, onChange, () => button);
  overlays.push(overlay);
  return { page, box, button, shown, onChange, overlay };
}

const escape = (target: Element) => {
  const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
};

describe("WindowOverlay", () => {
  it("shows the box as a manual popover, a placeholder of its size in its place", () => {
    const { page, box, shown, onChange, overlay } = setup();
    overlay.open();
    expect(overlay.isOpen).toBe(true);
    expect(box.getAttribute("popover")).toBe("manual");
    expect(shown).toEqual([true]);
    const placeholder = page.firstElementChild as HTMLElement;
    expect(placeholder.className).toBe(PLACEHOLDER);
    expect([placeholder.style.width, placeholder.style.height]).toEqual(["300px", "120px"]);
    expect(placeholder.nextElementSibling).toBe(box);
    expect(onChange).toHaveBeenLastCalledWith(true);
  });

  it("puts the box back as it was, focus on the button it is given", () => {
    const { page, box, button, shown, onChange, overlay } = setup();
    overlay.open();
    overlay.close();
    expect(overlay.isOpen).toBe(false);
    expect(box.hasAttribute("popover")).toBe(false);
    expect(shown).toEqual([true, false]);
    expect(page.children).toHaveLength(1);
    expect(onChange).toHaveBeenLastCalledWith(false);
    expect(document.activeElement).toBe(button);
  });

  it("closes at Escape without a CloseWatcher, unless something in the box took it first", () => {
    const { box, button, overlay } = setup();
    overlay.open();
    button.addEventListener(
      "keydown",
      (event) => {
        event.preventDefault();
      },
      { once: true },
    );
    escape(button);
    expect(overlay.isOpen).toBe(true);
    expect(escape(button).defaultPrevented).toBe(true);
    expect(overlay.isOpen).toBe(false);
    escape(box);
    expect(overlay.isOpen).toBe(false);
  });

  it("closes by a CloseWatcher where the browser has one, which goes when it closes", () => {
    const watchers: { onclose: (() => void) | null; destroy: () => void }[] = [];
    const view = document.defaultView as unknown as Record<string, unknown>;
    view.CloseWatcher = class {
      onclose: (() => void) | null = null;
      destroy = vi.fn();
      constructor() {
        watchers.push(this);
      }
    };
    onTestFinished(() => {
      delete view.CloseWatcher;
    });
    const { box, overlay } = setup();
    overlay.open();
    escape(box);
    expect(overlay.isOpen).toBe(true);
    watchers[0]?.onclose?.();
    expect(overlay.isOpen).toBe(false);
    overlay.open();
    overlay.close();
    expect(watchers[1]?.destroy).toHaveBeenCalled();
  });

  it("traps focus in the box while it is open", () => {
    const { box, button, overlay } = setup();
    const other = box.appendChild(document.createElement("button"));
    for (const element of [button, other]) element.getClientRects = () => ({ length: 1 }) as DOMRectList;
    overlay.open();
    other.focus();
    other.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(button);
  });

  it("prints the box in its place, and shows it over the window again after", () => {
    const { box, shown, overlay } = setup();
    overlay.open();
    document.defaultView?.dispatchEvent(new Event("beforeprint"));
    expect(box.hasAttribute("popover")).toBe(false);
    expect(overlay.isOpen).toBe(true);
    document.defaultView?.dispatchEvent(new Event("afterprint"));
    expect(box.getAttribute("popover")).toBe("manual");
    expect(shown).toEqual([true, false, true]);
  });

  it("does nothing in a browser without popovers", () => {
    const { box, overlay } = setup();
    Object.defineProperty(box, "showPopover", { value: undefined });
    overlay.open();
    expect(overlay.isOpen).toBe(false);
  });
});
