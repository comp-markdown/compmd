// A use frame's place over its sizer (docs/sizing-components.md, *The mechanism*; docs/box-controls.md, decision 4).
// The frame covers the sizer and adds nothing to its size. It takes the sizer's size from the page's observer of the
// sizer, not from CSS percentages: a renderer that lays the box out at another size for a moment, to measure it, as a
// box's controls do, would otherwise resize the frame's document each time, and a browser that draws the frame in a
// process of its own draws it at that size. In a box whose controls zoom it, the frame cancels the inside's `zoom`
// and is scaled by a transform instead, so its document keeps its size and its pixel ratio: a browser zooms a frame's
// document with its element, and WebKit narrows its viewport too.
import { VIEW_SCALE } from "@compmd/render";

/** The view's scale where a box's controls zoom the frame, and 1 elsewhere. */
const SCALE = `var(${VIEW_SCALE}, 1)`;

/** The frame's style but its size: over the sizer from its top left corner, its zoom always 1, scaled up to the sizer. */
const FRAME_STYLE = `position: absolute; left: 0; top: 0; zoom: calc(1 / ${SCALE}); transform: scale(${SCALE}); transform-origin: 0 0; border: 0; display: block;`;

/**
 * The frame's size until the observer gives it the sizer's, and on paper, where no observer runs as the browser lays
 * the page out: the sizer's, in the frame's own pixels.
 */
const SIZER_SIZE = `calc(100% / ${SCALE})`;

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
  iframe.style.cssText = FRAME_STYLE;
  const paper = sizer.ownerDocument.defaultView?.matchMedia("print");
  let size: { width: number; height: number } | undefined;
  const apply = () => {
    const pixels = paper?.matches ? undefined : size;
    iframe.style.width = pixels ? `${String(pixels.width)}px` : SIZER_SIZE;
    iframe.style.height = pixels ? `${String(pixels.height)}px` : SIZER_SIZE;
  };
  apply();
  // The page's observer of the sizer is never paused, unlike the frame's own off screen, and it runs once layout is
  // done, never for a size the page had only while it measured.
  const sizes = new ResizeObserver(([entry]) => {
    if (!entry) return;
    size = { width: entry.contentRect.width, height: entry.contentRect.height };
    apply();
    resized(size.width);
  });
  sizes.observe(sizer);
  paper?.addEventListener("change", apply);
  return {
    stop: () => {
      sizes.disconnect();
      paper?.removeEventListener("change", apply);
    },
  };
}
