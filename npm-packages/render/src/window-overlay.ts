// Expand (docs/box-controls.md, decision 5): the box shows over the whole window as a popover, in the browser's top
// layer, so it isn't held to a size container around it and a frame in it isn't moved in the document, so not
// reloaded. A placeholder of its size keeps its place in the page. Close, Escape or the browser's back gesture (a
// `CloseWatcher`, where there is one) puts it back. Focus stays in it while it is open. `history` is never touched.
import { PLACEHOLDER } from "./control-rules.ts";
import { trapFocus } from "./focus-trap.ts";

/** The browser's `CloseWatcher`, where it has one (Chrome): Escape, and Android's back gesture, close the box. */
interface CloseWatcherLike {
  onclose: (() => void) | null;
  destroy(): void;
}
type CloseWatcherConstructor = new () => CloseWatcherLike;

/** What the page's place of an expanded box keeps: its size, its margins and its place in a grid or a row. */
const KEPT = ["margin-block-start", "margin-block-end", "margin-inline-start", "margin-inline-end", "grid-area", "align-self", "justify-self", "order", "flex"];

/**
 * Shows `box` over the window, and back. `onChange` is told each time, so the view fits the window and the button
 * changes; when it closes, focus goes where `focusAfter` says. Printing while it is open prints the box in its place.
 *
 * @example
 * const overlay = new WindowOverlay(box, (open) => zoom[open ? "enterWindow" : "leaveWindow"](), () => expandButton);
 * overlay.open();
 */
export class WindowOverlay {
  readonly #box: HTMLElement;
  readonly #onChange: (open: boolean) => void;
  readonly #focusAfter: () => HTMLElement | undefined;
  readonly #print: MediaQueryList | undefined;
  #placeholder: HTMLElement | undefined;
  #watcher: CloseWatcherLike | undefined;
  #releaseFocus: (() => void) | undefined;
  /** Whether it is open but in the page, while the page prints. */
  #printing = false;

  constructor(box: HTMLElement, onChange: (open: boolean) => void, focusAfter: () => HTMLElement | undefined) {
    this.#box = box;
    this.#onChange = onChange;
    this.#focusAfter = focusAfter;
    const window = box.ownerDocument.defaultView;
    this.#print = window?.matchMedia("print");
    this.#print?.addEventListener("change", this.#onPrintChange);
    window?.addEventListener("beforeprint", this.#onBeforePrint);
    window?.addEventListener("afterprint", this.#onAfterPrint);
  }

  get isOpen(): boolean {
    return this.#placeholder !== undefined;
  }

  /** Shows the box over the window; nothing in a browser without popovers. */
  open(): void {
    const box = this.#box;
    if (this.isOpen || typeof box.showPopover !== "function") return;
    this.#placeholder = this.#placeholderOf(box);
    box.before(this.#placeholder);
    this.#raise();
    const window = box.ownerDocument.defaultView as (Window & { CloseWatcher?: CloseWatcherConstructor }) | null;
    if (window?.CloseWatcher) {
      this.#watcher = new window.CloseWatcher();
      this.#watcher.onclose = () => {
        this.#watcher = undefined;
        this.close();
      };
    } else box.addEventListener("keydown", this.#onEscape);
    this.#releaseFocus = trapFocus(box);
    this.#onChange(true);
  }

  /** Puts the box back in the page, focus where `focusAfter` says. */
  close(): void {
    if (!this.isOpen) return;
    this.#lower();
    this.#placeholder?.remove();
    this.#placeholder = undefined;
    this.#printing = false;
    this.#watcher?.destroy();
    this.#watcher = undefined;
    this.#box.removeEventListener("keydown", this.#onEscape);
    this.#releaseFocus?.();
    this.#releaseFocus = undefined;
    this.#onChange(false);
    this.#focusAfter()?.focus();
  }

  destroy(): void {
    this.close();
    const window = this.#box.ownerDocument.defaultView;
    this.#print?.removeEventListener("change", this.#onPrintChange);
    window?.removeEventListener("beforeprint", this.#onBeforePrint);
    window?.removeEventListener("afterprint", this.#onAfterPrint);
  }

  #placeholderOf(box: HTMLElement): HTMLElement {
    const placeholder = box.ownerDocument.createElement("div");
    placeholder.className = PLACEHOLDER;
    const { width, height } = box.getBoundingClientRect();
    const style = box.ownerDocument.defaultView?.getComputedStyle(box);
    placeholder.style.width = `${String(width)}px`;
    placeholder.style.height = `${String(height)}px`;
    for (const property of KEPT) placeholder.style.setProperty(property, style?.getPropertyValue(property) ?? "");
    return placeholder;
  }

  #raise(): void {
    this.#box.setAttribute("popover", "manual");
    this.#box.showPopover();
  }

  /** Takes the box out of the top layer: it is a popover only while it is shown. */
  #lower(): void {
    if (this.#box.hasAttribute("popover")) this.#box.hidePopover();
    this.#box.removeAttribute("popover");
  }

  readonly #onEscape = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    event.preventDefault();
    this.close();
  };

  /** On paper the box prints in its place, the placeholder hidden by the print rules; after, it is over the window again. */
  readonly #onBeforePrint = (): void => {
    if (!this.isOpen || this.#printing) return;
    this.#printing = true;
    this.#lower();
  };

  readonly #onAfterPrint = (): void => {
    if (!this.#printing) return;
    this.#printing = false;
    this.#raise();
  };

  readonly #onPrintChange = (event: MediaQueryListEvent): void => {
    if (event.matches) this.#onBeforePrint();
    else this.#onAfterPrint();
  };
}
