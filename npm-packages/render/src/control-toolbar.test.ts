import { describe, expect, it, vi } from "vitest";
import { ControlToolbar, type ToolbarState } from "./control-toolbar.ts";

const STATE: ToolbarState = { zoom: true, expand: true, label: "Draft, then review", panning: false, expanded: false };

function setup(state: Partial<ToolbarState> = {}) {
  const actions = { zoomIn: vi.fn(), zoomOut: vi.fn(), fit: vi.fn(), pan: vi.fn(), expand: vi.fn() };
  const toolbar = new ControlToolbar(document, actions);
  document.body.replaceChildren(toolbar.element, toolbar.status);
  toolbar.show({ ...STATE, ...state });
  const buttons = [...toolbar.element.querySelectorAll("button")];
  const shown = () => buttons.filter((button) => !button.hidden);
  return { toolbar, actions, buttons, shown };
}

const names = (buttons: HTMLButtonElement[]) => buttons.map((button) => button.getAttribute("aria-label"));

describe("ControlToolbar", () => {
  it("is a toolbar of buttons named for what each does to the drawing, with icons hidden from screen readers", () => {
    const { toolbar, shown } = setup();
    expect(toolbar.element.getAttribute("role")).toBe("toolbar");
    expect(names(shown())).toEqual(["Zoom in on Draft, then review", "Zoom out of Draft, then review", "Fit Draft, then review to the box", "Pan Draft, then review by dragging", "Expand Draft, then review"]);
    for (const button of shown()) {
      expect(button.type).toBe("button");
      expect(button.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    }
  });

  it("gives each button a tooltip with a short name of what it does, hidden from screen readers, and no title", () => {
    const { toolbar, shown } = setup();
    const tooltips = () => shown().map((button) => button.querySelector(".compmd-tooltip"));
    expect(tooltips().map((tooltip) => tooltip?.textContent)).toEqual(["Zoom in", "Zoom out", "Fit to the box", "Pan by dragging", "Expand"]);
    for (const tooltip of tooltips()) expect(tooltip?.getAttribute("aria-hidden")).toBe("true");
    for (const button of shown()) expect(button.hasAttribute("title")).toBe(false);
    toolbar.show({ ...STATE, expanded: true });
    expect(tooltips()[4]?.textContent).toBe("Close");
    expect(shown()[4]?.querySelectorAll("svg")).toHaveLength(1);
  });

  it("shows only the controls the box has, and nothing for none", () => {
    expect(names(setup({ zoom: false }).shown())).toEqual(["Expand Draft, then review"]);
    expect(setup({ expand: false }).shown()).toHaveLength(4);
    expect(setup({ zoom: false, expand: false }).toolbar.element.hidden).toBe(true);
  });

  it("runs each button's action", () => {
    const { actions, buttons } = setup();
    for (const button of buttons) button.click();
    for (const action of Object.values(actions)) expect(action).toHaveBeenCalledOnce();
  });

  it("presses the hand tool's button while it is on, and names Close while the box is expanded", () => {
    const { toolbar, buttons } = setup({ panning: true, expanded: true });
    expect(buttons[3]?.getAttribute("aria-pressed")).toBe("true");
    expect(buttons[4]?.getAttribute("aria-label")).toBe("Close Draft, then review");
    expect(toolbar.expandButton).toBe(buttons[4]);
  });

  it("is reached once by Tab, the arrow keys, Home and End moving along it", () => {
    const { shown } = setup();
    const [first, , , , last] = shown();
    expect(shown().map((button) => button.tabIndex)).toEqual([0, -1, -1, -1, -1]);
    first?.focus();
    first?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(document.activeElement).toBe(shown()[1]);
    expect(shown().map((button) => button.tabIndex)).toEqual([-1, 0, -1, -1, -1]);
    document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    expect(document.activeElement).toBe(last);
    last?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(document.activeElement).toBe(first);
    first?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    expect(document.activeElement).toBe(last);
    last?.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    expect(document.activeElement).toBe(first);
  });

  it("moves the other way in right-to-left text", () => {
    const { toolbar, shown } = setup();
    toolbar.element.dir = "rtl";
    const [first] = shown();
    first?.focus();
    first?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    expect(document.activeElement).toBe(shown()[1]);
  });

  it("keeps Tab's stop on a shown button when the one it was on goes", () => {
    const { toolbar, shown } = setup();
    toolbar.show({ ...STATE, zoom: false });
    expect(shown().map((button) => button.tabIndex)).toEqual([0]);
  });

  it("says the scale in a polite live region", () => {
    const { toolbar } = setup();
    expect(toolbar.status.getAttribute("aria-live")).toBe("polite");
    expect(toolbar.status.textContent).toBe("");
    toolbar.announce(1.5);
    expect(toolbar.status.textContent).toBe("150%");
  });
});
