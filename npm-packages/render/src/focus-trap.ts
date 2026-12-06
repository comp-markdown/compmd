// Keeping focus in an element (an expanded box, docs/box-controls.md decision 7): Tab from its last tabbable element
// goes to its first, and Shift-Tab from its first to its last.

const FOCUSABLE = "a[href], area[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [contenteditable], [tabindex]";

/** The elements in `root` that Tab reaches, in order: shown, enabled, and not taken out by a negative `tabindex`. */
export function tabbablesIn(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((element) => element.tabIndex >= 0 && !element.closest("[hidden], [inert]") && element.getClientRects().length > 0);
}

/**
 * Moves Tab and Shift-Tab along `root`'s tabbable elements, wrapping around, until the function it returns is called.
 * It moves focus itself rather than leaving it to the browser, whose Tab may skip what this counts (Safari skips links
 * by default) and so leave `root`.
 *
 * @example
 * const release = trapFocus(box);
 * release();
 */
export function trapFocus(root: HTMLElement): () => void {
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return;
    const tabbables = tabbablesIn(root);
    if (tabbables.length === 0) return;
    const active = (root.getRootNode() as Document | ShadowRoot).activeElement;
    const at = tabbables.findIndex((element) => element === active);
    const step = event.shiftKey ? -1 : 1;
    const next = at < 0 ? (event.shiftKey ? tabbables.length - 1 : 0) : (at + step + tabbables.length) % tabbables.length;
    event.preventDefault();
    tabbables[next]?.focus();
  };
  root.addEventListener("keydown", onKey);
  return () => {
    root.removeEventListener("keydown", onKey);
  };
}
