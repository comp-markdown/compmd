// A framed use's sizer (docs/sizing-components.md, *The mechanism*): it fills the box's one cell and holds an invisible
// block of the component's natural size, so the box sizes as if it held the component, and the frame is placed over it.
// On paper (docs/box-controls.md, decision 9), where no script runs as the browser lays the page out, a component wider
// than its box is scaled down to the box's width by CSS alone: the sizer is a size container, `PAPER_SCALE` is its
// width over the natural width, never above 1, and the block takes the scaled height, so the box does.
import { adoptRules } from "./adopt-rules.ts";

/** On paper, the scale of a frame in a sizer: the sizer's width over the component's natural width, at most 1. */
export const PAPER_SCALE = "--compmd-paper-scale";

const SIZER = "compmd-sizer";
const NATURAL = "compmd-natural";
const NATURAL_WIDTH = "--compmd-natural-width";
const NATURAL_HEIGHT = "--compmd-natural-height";

/**
 * The rules on paper. The sizer is a size container, its width from where it is as before: its box's, else, where the
 * box's width comes from its content, the natural width. The scale stays a token until a frame in the sizer uses it,
 * so `100cqi` is the sizer's width; with no natural size yet, it is 1. A browser that can't divide a length by one
 * prints as before, the frame the sizer's width.
 */
const PAPER_RULES = `@media print { @supports (scale: calc(2px / 1px)) {
  .${SIZER} { container-type: inline-size; contain-intrinsic-inline-size: var(${NATURAL_WIDTH}, none); ${PAPER_SCALE}: min(1, 100cqi / var(${NATURAL_WIDTH}, 100cqi)); }
  .${SIZER} > .${NATURAL} { height: calc(var(${NATURAL_HEIGHT}, 1px) * var(${PAPER_SCALE})) !important; }
} }`;

export interface Sizer {
  /** Fills the box's cell; the frame goes in it, over all of it. */
  sizer: HTMLElement;
  /** Takes the component's natural size, which the frame reports, in CSS pixels. */
  takeNaturalSize: (width: number, height: number) => void;
  /** Takes the sizer out of the box, and the box's cell back to the renderer's. */
  remove(): void;
}

/**
 * A sizer at the end of `box`, a host-language component's box (a grid of one column, `@compmd/render`), whose one row
 * it makes the box's whole inside; `span`s in an inline box.
 *
 * @example
 * const { sizer, takeNaturalSize } = sizerIn(box, false);
 * sizer.append(iframe);
 * takeNaturalSize(640, 360);
 */
export function sizerIn(box: Element, inline: boolean): Sizer {
  const document = box.ownerDocument;
  // A component's box is an HTML element; anything else keeps its rows.
  const { style } = box as Partial<ElementCSSInlineStyle>;
  const tag = inline ? "span" : "div";
  const sizer = document.createElement(tag);
  sizer.className = SIZER;
  sizer.style.cssText = "display: block; position: relative; min-width: 0; min-height: 0; overflow: hidden;";
  const natural = sizer.appendChild(document.createElement(tag));
  natural.className = NATURAL;
  natural.style.cssText = "display: block; visibility: hidden; width: 1px; height: 1px;";
  style?.setProperty("grid-template-rows", "minmax(0, 1fr)");
  box.append(sizer);
  adoptRules(sizer, PAPER_RULES);
  return {
    sizer,
    // Never without area: WebKit may stop rendering a frame with none, and its observers with it.
    takeNaturalSize: (width, height) => {
      const across = `${String(Math.max(1, width))}px`;
      const down = `${String(Math.max(1, height))}px`;
      natural.style.width = across;
      natural.style.height = down;
      sizer.style.setProperty(NATURAL_WIDTH, across);
      sizer.style.setProperty(NATURAL_HEIGHT, down);
    },
    remove: () => {
      sizer.remove();
      style?.removeProperty("grid-template-rows");
    },
  };
}
