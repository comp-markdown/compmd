// A component's own expansion of its box (spec §7.4, `expand`): the box over the window, as the box's `expand` control
// shows it (window-overlay.ts), but with nothing scaled: the component lays itself out for the window's size.
import { COMPONENT_EXPANDED } from "./control-rules.ts";
import { hasReaderClick } from "./reader-click.ts";
import { WindowOverlay } from "./window-overlay.ts";

/**
 * Shows a component's box over the window, and back, when its component asks on a reader's click. The reader puts it
 * back with Escape or the back gesture too; `onChange` is told each time, whoever changed it.
 *
 * @example
 * const expansion = new ComponentExpansion(box, (expanded) => { context.expanded = expanded; update(); });
 * button.addEventListener("click", () => expansion.ask(!expansion.expanded));
 */
export class ComponentExpansion {
  readonly #box: HTMLElement;
  readonly #onChange: (expanded: boolean) => void;
  #overlay: WindowOverlay | undefined;

  constructor(box: HTMLElement, onChange: (expanded: boolean) => void) {
    this.#box = box;
    this.#onChange = onChange;
  }

  get expanded(): boolean {
    return this.#overlay?.isOpen ?? false;
  }

  /**
   * Expands the box (`on`) or puts it back, only while its window has a reader's click; ignored otherwise, and while the
   * box is over the window by its `expand` control.
   */
  ask(on: boolean): void {
    const window = this.#box.ownerDocument.defaultView;
    if (!window || !hasReaderClick(window) || on === this.expanded) return;
    if (!on) {
      this.#overlay?.close();
      return;
    }
    // A box is a popover only while it shows over the window (window-overlay.ts).
    if (this.#box.hasAttribute("popover")) return;
    this.#overlay ??= new WindowOverlay(
      this.#box,
      (open) => {
        this.#box.classList.toggle(COMPONENT_EXPANDED, open);
        this.#onChange(open);
      },
      () => undefined,
    );
    this.#overlay.open();
  }

  destroy(): void {
    this.#overlay?.destroy();
  }
}
