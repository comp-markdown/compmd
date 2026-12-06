// The hand tool (docs/box-controls.md, decision 4): while it is on, a transparent layer covers the view, a frame's
// drawing included, and dragging it scrolls the view. Off, the drawing is itself: its links, tooltips and inputs work.
import { GRABBING, HAND } from "./control-rules.ts";

/**
 * The hand tool of the view `view`, its layer the box's: `box` must be positioned, as a component's box is. Escape
 * while focus is in the box turns it off.
 *
 * @example
 * const hand = new HandTool(box, view, (on) => button.setAttribute("aria-pressed", String(on)));
 * hand.toggle();
 */
export class HandTool {
  /** The layer that catches the pointer while the tool is on; hidden while it is off. */
  readonly layer: HTMLElement;
  readonly #box: HTMLElement;
  readonly #view: HTMLElement;
  readonly #onChange: (on: boolean) => void;
  /** Where a drag started: the pointer's place and the view's scroll then. */
  #drag: { pointer: number; x: number; y: number; left: number; top: number } | undefined;

  constructor(box: HTMLElement, view: HTMLElement, onChange: (on: boolean) => void) {
    this.#box = box;
    this.#view = view;
    this.#onChange = onChange;
    this.layer = box.ownerDocument.createElement("div");
    this.layer.className = HAND;
    this.layer.hidden = true;
    this.layer.addEventListener("pointerdown", this.#onDown);
    this.layer.addEventListener("pointermove", this.#onMove);
    this.layer.addEventListener("pointerup", this.#onUp);
    this.layer.addEventListener("pointercancel", this.#onUp);
    box.addEventListener("keydown", this.#onKey);
  }

  get on(): boolean {
    return !this.layer.hidden;
  }

  toggle(): void {
    this.#set(!this.on);
  }

  off(): void {
    this.#set(false);
  }

  destroy(): void {
    this.#box.removeEventListener("keydown", this.#onKey);
    this.layer.remove();
  }

  #set(on: boolean): void {
    if (on === this.on) return;
    this.layer.hidden = !on;
    this.#drag = undefined;
    this.layer.classList.remove(GRABBING);
    this.#onChange(on);
  }

  readonly #onDown = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    this.#drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, left: this.#view.scrollLeft, top: this.#view.scrollTop };
    this.layer.setPointerCapture(event.pointerId);
    this.layer.classList.add(GRABBING);
    event.preventDefault();
  };

  readonly #onMove = (event: PointerEvent): void => {
    const drag = this.#drag;
    if (drag?.pointer !== event.pointerId) return;
    this.#view.scrollLeft = drag.left - (event.clientX - drag.x);
    this.#view.scrollTop = drag.top - (event.clientY - drag.y);
  };

  readonly #onUp = (event: PointerEvent): void => {
    if (this.#drag?.pointer !== event.pointerId) return;
    this.#drag = undefined;
    this.layer.classList.remove(GRABBING);
  };

  /** Escape turns the tool off first; it goes no further, so an expanded box stays open until the next Escape. */
  readonly #onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || !this.on) return;
    this.off();
    event.preventDefault();
    event.stopPropagation();
  };
}
