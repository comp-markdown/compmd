// The toolbar of a box's controls (docs/box-controls.md, decisions 6 and 7): icon buttons, each named for what it does
// to the drawing, from its text alternative, with a tooltip that shows a short name of it; a `toolbar` Tab reaches once
// (a roving `tabindex`), the arrow keys moving along it; and a polite live region that says the view's scale after
// each zoom.
import { iconOf } from "./control-icons.ts";
import { STATUS, TOOLBAR, TOOLTIP_DISMISSED } from "./control-rules.ts";
import { tooltipOf } from "./control-tooltip.ts";
import { isRtl } from "./fit.ts";

/** What the toolbar's buttons do. */
export interface ToolbarActions {
  zoomIn(): void;
  zoomOut(): void;
  fit(): void;
  pan(): void;
  expand(): void;
}

/** What the buttons show: which controls the box has, what the drawing is called, and the tools' state. */
export interface ToolbarState {
  zoom: boolean;
  expand: boolean;
  /** The drawing's text alternative, which each button's name says. */
  label: string;
  panning: boolean;
  expanded: boolean;
}

type ButtonName = "zoomIn" | "zoomOut" | "fit" | "pan" | "expand";

/** Each button's name, from what it does and the drawing's text alternative. */
const NAMES: Record<ButtonName, (label: string, expanded: boolean) => string> = {
  zoomIn: (label) => `Zoom in on ${label}`,
  zoomOut: (label) => `Zoom out of ${label}`,
  fit: (label) => `Fit ${label} to the box`,
  pan: (label) => `Pan ${label} by dragging`,
  expand: (label, expanded) => `${expanded ? "Close" : "Expand"} ${label}`,
};

/** Each button's tooltip: a short name of what it does. */
const TIPS: Record<ButtonName, (expanded: boolean) => string> = {
  zoomIn: () => "Zoom in",
  zoomOut: () => "Zoom out",
  fit: () => "Fit to the box",
  pan: () => "Pan by dragging",
  expand: (expanded) => (expanded ? "Close" : "Expand"),
};

const ZOOM_BUTTONS: readonly ButtonName[] = ["zoomIn", "zoomOut", "fit", "pan"];

/** The text alternative a box with none is named by. */
export const UNNAMED = "the drawing";

/**
 * The toolbar and the live region of a box's controls; the caller places both in the box.
 *
 * @example
 * const toolbar = new ControlToolbar(document, actions);
 * box.append(toolbar.element, toolbar.status);
 * toolbar.show({ zoom: true, expand: true, label: "Draft, then review", panning: false, expanded: false });
 * toolbar.announce(1.5); // "150%"
 */
export class ControlToolbar {
  readonly element: HTMLElement;
  /** The polite live region the scale is said in. */
  readonly status: HTMLElement;
  readonly #buttons: Record<ButtonName, HTMLButtonElement>;
  /** Each button's tooltip, in it. */
  readonly #tooltips = new Map<ButtonName, HTMLElement>();

  constructor(document: Document, actions: ToolbarActions) {
    this.element = document.createElement("div");
    this.element.className = TOOLBAR;
    this.element.setAttribute("role", "toolbar");
    this.status = document.createElement("span");
    this.status.className = STATUS;
    this.status.setAttribute("role", "status");
    this.status.setAttribute("aria-live", "polite");
    const button = (name: ButtonName) => {
      const element = this.element.appendChild(document.createElement("button"));
      element.type = "button";
      element.tabIndex = -1;
      const tooltip = tooltipOf(document);
      this.#tooltips.set(name, tooltip);
      element.append(iconOf(document, name), tooltip);
      // A click closes the button's tooltip, as Escape does: it has been read, and Escape then reaches the tool.
      element.addEventListener("click", () => {
        element.classList.add(TOOLTIP_DISMISSED);
        actions[name]();
      });
      // A tooltip the reader closed shows again once both the pointer and focus have left the button and one comes
      // back: a button clicked keeps focus after the pointer leaves, and a key pressed then (Escape for the hand tool)
      // would show its tooltip again, as focus shows after a key.
      element.addEventListener("pointerleave", () => {
        if (!element.matches(":focus")) element.classList.remove(TOOLTIP_DISMISSED);
      });
      element.addEventListener("focusout", () => {
        if (!element.matches(":hover")) element.classList.remove(TOOLTIP_DISMISSED);
      });
      return element;
    };
    this.#buttons = { zoomIn: button("zoomIn"), zoomOut: button("zoomOut"), fit: button("fit"), pan: button("pan"), expand: button("expand") };
    this.#buttons.pan.setAttribute("aria-pressed", "false");
    this.element.addEventListener("keydown", this.#onKey);
    this.element.addEventListener("focusin", this.#onFocus);
    // Escape closes a shown tooltip before anything else takes it (WCAG 1.4.13): from a focused button, and while the
    // pointer is over the toolbar, from wherever focus is.
    this.element.addEventListener("keydown", this.#onEscape, { capture: true });
    this.element.addEventListener("pointerenter", () => {
      document.addEventListener("keydown", this.#onEscape, { capture: true });
    });
    this.element.addEventListener("pointerleave", () => {
      document.removeEventListener("keydown", this.#onEscape, { capture: true });
    });
  }

  /** Shows the buttons the box has, named for its drawing, in the tools' state. */
  show(state: ToolbarState): void {
    for (const name of ZOOM_BUTTONS) this.#buttons[name].hidden = !state.zoom;
    this.#buttons.expand.hidden = !state.expand;
    this.element.hidden = !state.zoom && !state.expand;
    for (const [name, button] of Object.entries(this.#buttons) as [ButtonName, HTMLButtonElement][]) {
      button.setAttribute("aria-label", NAMES[name](state.label, state.expanded));
      const tooltip = this.#tooltips.get(name);
      if (tooltip) tooltip.textContent = TIPS[name](state.expanded);
    }
    this.#buttons.pan.setAttribute("aria-pressed", String(state.panning));
    this.#buttons.expand.firstElementChild?.replaceWith(iconOf(this.element.ownerDocument, state.expanded ? "close" : "expand"));
    const shown = this.#shown();
    if (!shown.some((button) => button.tabIndex === 0)) this.#rove(shown[0]);
  }

  /** Says the view's scale in the live region, as a percentage. */
  announce(scale: number): void {
    this.status.textContent = `${String(Math.round(scale * 100))}%`;
  }

  /** Moves focus to *Expand*, as the box closes. */
  get expandButton(): HTMLButtonElement {
    return this.#buttons.expand;
  }

  #shown(): HTMLButtonElement[] {
    return Object.values(this.#buttons).filter((button) => !button.hidden);
  }

  /** Makes `button` the one Tab reaches. */
  #rove(button: HTMLButtonElement | undefined): void {
    for (const other of Object.values(this.#buttons)) other.tabIndex = other === button ? 0 : -1;
  }

  readonly #onFocus = (event: FocusEvent): void => {
    const button = event.target as HTMLButtonElement;
    if (Object.values(this.#buttons).includes(button)) this.#rove(button);
  };

  /** Escape closes the tooltips shown and goes no further; with none shown it is the hand tool's, or the box's. */
  readonly #onEscape = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    const shown = this.#shown().filter((button) => !button.classList.contains(TOOLTIP_DISMISSED) && button.matches(":hover, :focus-visible"));
    if (shown.length === 0) return;
    for (const button of shown) button.classList.add(TOOLTIP_DISMISSED);
    event.preventDefault();
    event.stopPropagation();
  };

  readonly #onKey = (event: KeyboardEvent): void => {
    const shown = this.#shown();
    const at = shown.indexOf(event.target as HTMLButtonElement);
    if (at < 0) return;
    const forward = isRtl(this.element) ? "ArrowLeft" : "ArrowRight";
    const back = isRtl(this.element) ? "ArrowRight" : "ArrowLeft";
    let next: number;
    if (event.key === forward || event.key === "ArrowDown") next = (at + 1) % shown.length;
    else if (event.key === back || event.key === "ArrowUp") next = (at - 1 + shown.length) % shown.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = shown.length - 1;
    else return;
    event.preventDefault();
    shown[next]?.focus();
  };
}
