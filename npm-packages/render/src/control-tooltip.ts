// A toolbar button's tooltip (docs/box-controls.md, decision 6): a short name of what the button does, for a sighted
// reader who sees only its icon. It shows while the pointer is over the button or the button has keyboard focus
// (`control-rules.ts`). The button's accessible name, which says the drawing too, stays its own `aria-label`.
import { TOOLTIP } from "./control-rules.ts";

/**
 * An empty tooltip, to append to its button and give its text; hidden from assistive technology, which reads the
 * button's own name.
 *
 * @example
 * const tooltip = button.appendChild(tooltipOf(document));
 * tooltip.textContent = "Zoom in";
 */
export function tooltipOf(document: Document): HTMLElement {
  const tooltip = document.createElement("span");
  tooltip.className = TOOLTIP;
  tooltip.setAttribute("aria-hidden", "true");
  return tooltip;
}
