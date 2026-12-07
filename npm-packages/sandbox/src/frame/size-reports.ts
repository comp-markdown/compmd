// The sizes a frame reports to its parent (docs/sizing-components.md, *The frame reports the component's natural
// size*), and the one case where a measurement isn't reported: content that flips between two layouts.

/** A width and a height, in CSS pixels. */
export interface Size {
  width: number;
  height: number;
}

const same = (one: Size | undefined, other: Size | undefined): boolean =>
  one !== undefined && other !== undefined && one.width === other.width && one.height === other.height;

/**
 * The sizes a frame has reported, which decide whether a new measurement is reported. A natural size doesn't depend on
 * the frame's, but Chrome lays content out a 64th of a pixel wider or narrower depending on the layout before, so
 * content that wraps right at that edge (a row of controls just as wide as its box) measures two sizes in turn, each
 * one's frame prompting the other, without end. A measurement that only the frame's own layout prompted, back to the
 * size reported before the last, is such a flip: the frame keeps the larger of the two, so nothing is cut off, until
 * its content or its width changes.
 *
 * @example
 * const reports = new SizeReports();
 * reports.next({ width: 861, height: 451 }, true); // reported: the component mounted
 * reports.next({ width: 861, height: 491 }, false); // reported: the frame's layout changed it
 * reports.next({ width: 861, height: 451 }, false); // undefined: a flip, 491 is kept
 */
export class SizeReports {
  #shown: Size | undefined;
  #before: Size | undefined;
  /** The two sizes a flip goes between, never reported again until something changes. */
  #flip: Size[] = [];

  /**
   * The size to report for `measured`, or `undefined` when there is none to report: it is the size reported last, or
   * one of a flip's.
   *
   * @param measured - The component's natural size, just measured.
   * @param changed - Whether its content or its box's width changed since the last measurement; `false` when only the
   *   frame's own layout prompted it.
   */
  next(measured: Size, changed: boolean): Size | undefined {
    if (changed) this.#flip = [];
    if (same(measured, this.#shown) || this.#flip.some((size) => same(size, measured))) return undefined;
    let size = measured;
    if (!changed && this.#shown !== undefined && same(measured, this.#before)) {
      this.#flip = [measured, this.#shown];
      size = { width: Math.max(measured.width, this.#shown.width), height: Math.max(measured.height, this.#shown.height) };
      if (same(size, this.#shown)) return undefined;
    }
    this.#before = this.#shown;
    this.#shown = size;
    return size;
  }
}
