// A use frame's place over its sizer (docs/sizing-components.md, *The mechanism*; docs/box-controls.md, decisions 4
// and 9). The frame covers the sizer and adds nothing to its size. It takes the sizer's size from the page's observer of
// the sizer, not from CSS percentages: a renderer that lays the box out at another size for a moment, to measure it, as
// a box's controls do, would otherwise resize the frame's document each time, and a browser that draws the frame in a
// process of its own draws it at that size. In a box whose controls zoom it, the frame cancels the inside's `zoom` and
// is scaled by a transform instead, so its document keeps its size and its pixel ratio: a browser zooms a frame's
// document with its element, and WebKit narrows its viewport too. On paper, where no observer runs, it is the sizer's
// size over the sizer's paper scale, scaled by it: a component wider than its box prints whole, at the box's width.
import { VIEW_SCALE } from "@compmd/render";
import { adoptRules } from "./adopt-rules.ts";
import { PAPER_SCALE } from "./sizer.ts";

const FRAME = "compmd-frame";

/** What the frame is scaled by: on paper the sizer's paper scale, else the view's scale, 1 where nothing zooms it. */
const SCALE = `var(${PAPER_SCALE}, var(${VIEW_SCALE}, 1))`;

/**
 * The frame's style but its size: over the sizer from its top left corner, its zoom cancelling the inside's (1 on
 * paper), scaled up to the sizer.
 */
const FRAME_STYLE = `position: absolute; left: 0; top: 0; zoom: calc(1 / var(${VIEW_SCALE}, 1)); transform: scale(${SCALE}); transform-origin: 0 0; border: 0; display: block;`;

/** The frame's size until the observer gives it the sizer's, and on paper: the sizer's, in the frame's own pixels. */
const SIZER_SIZE = `calc(100% / ${SCALE})`;

const PAPER_RULES = `@media print { .${FRAME} { width: ${SIZER_SIZE} !important; height: ${SIZER_SIZE} !important; } }`;

export interface FramePlacement {
  /** Stops following the sizer; the frame keeps its style. */
  stop(): void;
}

/**
 * Places `iframe` over `sizer` and keeps it at the sizer's size, calling `resized` with the sizer's width each time
 * the page's observer gives it.
 *
 * @example
 * const placement = placeFrame(iframe, sizer, (width) => {
 *   child?.box(width);
 * });
 * placement.stop();
 */
export function placeFrame(iframe: HTMLIFrameElement, sizer: HTMLElement, resized: (width: number) => void): FramePlacement {
  iframe.classList.add(FRAME);
  iframe.style.cssText = `${FRAME_STYLE} width: ${SIZER_SIZE}; height: ${SIZER_SIZE};`;
  adoptRules(sizer, PAPER_RULES);
  // The page's observer of the sizer is never paused, unlike the frame's own off screen, and it runs once layout is
  // done, never for a size the page had only while it measured.
  const sizes = new ResizeObserver(([entry]) => {
    if (!entry) return;
    const { width, height } = entry.contentRect;
    iframe.style.width = `${String(width)}px`;
    iframe.style.height = `${String(height)}px`;
    resized(width);
  });
  sizes.observe(sizer);
  return {
    stop: () => {
      sizes.disconnect();
    },
  };
}
