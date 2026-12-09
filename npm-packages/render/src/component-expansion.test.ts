import { afterEach, describe, expect, it } from "vitest";
import { ComponentExpansion } from "./component-expansion.ts";
import { COMPONENT_EXPANDED } from "./control-rules.ts";

let expansions: ComponentExpansion[] = [];
afterEach(() => {
  for (const expansion of expansions) expansion.destroy();
  expansions = [];
  document.body.replaceChildren();
  readerClick(undefined);
});

/** Whether the window has a reader's click now, as `navigator.userActivation` says; `undefined` where it can't say. */
function readerClick(isActive: boolean | undefined): void {
  Object.defineProperty(window.navigator, "userActivation", { value: isActive === undefined ? undefined : { isActive }, configurable: true });
}

/** A component's box in a page, with the popover methods happy-dom hasn't, and what its component is told. */
function setup() {
  const box = document.body.appendChild(document.createElement("div"));
  let open = false;
  box.showPopover = () => void (open = true);
  box.hidePopover = () => void (open = false);
  const told: boolean[] = [];
  const expansion = new ComponentExpansion(box, (expanded) => told.push(expanded));
  expansions.push(expansion);
  return { box, told, expansion, isOpen: () => open };
}

describe("ComponentExpansion", () => {
  it("shows the box over the window on a reader's click, marked as its component's, and back", () => {
    const { box, told, expansion, isOpen } = setup();
    readerClick(true);
    expansion.ask(true);
    expect([isOpen(), expansion.expanded, box.classList.contains(COMPONENT_EXPANDED)]).toEqual([true, true, true]);
    expansion.ask(false);
    expect([isOpen(), expansion.expanded, box.classList.contains(COMPONENT_EXPANDED)]).toEqual([false, false, false]);
    expect(told).toEqual([true, false]);
  });

  it("does nothing without a reader's click, or where the browser can't say", () => {
    const { told, expansion, isOpen } = setup();
    readerClick(false);
    expansion.ask(true);
    readerClick(undefined);
    expansion.ask(true);
    expect([isOpen(), told]).toEqual([false, []]);
  });

  it("does nothing when asked for what it is already, or while the box's own control has it over the window", () => {
    const { box, told, expansion } = setup();
    readerClick(true);
    expansion.ask(false);
    box.setAttribute("popover", "manual");
    expansion.ask(true);
    expect(told).toEqual([]);
  });

  it("tells its component when the reader puts the box back with Escape", () => {
    const { box, told, expansion } = setup();
    readerClick(true);
    expansion.ask(true);
    box.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect([expansion.expanded, told]).toEqual([false, [true, false]]);
  });
});
