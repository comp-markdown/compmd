// The cursor that follows a sheet as it plays (docs/music-playback.md, decision 4): the chord playing marked, its line
// marked, and the sheet scrolled to keep the line in view. It finds them by the places the sheet writes: its parts in
// order, each line's `data-line`, each run's `data-run`.
import type { SheetPlace } from "./song-bars.ts";
import { SHEET } from "./sheet.ts";

/** The classes the pack's stylesheet styles: the line playing, and the chord playing. */
export const CURSOR_CLASSES = { line: `${SHEET}-playing-line`, chord: `${SHEET}-playing-chord` } as const;

/** The cursor on one sheet: marks each place it is shown, and clears at the end. */
export class SheetCursor {
  #marked: Element[] = [];

  /**
   * @param sheet - the element the sheet is drawn in, its parts its `.chord-sheet-part` descendants.
   * @param smooth - whether keeping the line in view scrolls smoothly: not for a reader who prefers reduced motion.
   */
  constructor(readonly sheet: Element, readonly smooth: boolean) {}

  /** Marks the chord at `place` and its line, the line scrolled into view. */
  show({ part, line, run }: SheetPlace): void {
    this.clear();
    const lineElement = this.sheet.querySelectorAll(`.${SHEET}-part`)[part]?.querySelector(`:scope > [data-line="${String(line)}"]`);
    if (lineElement === null || lineElement === undefined) return;
    lineElement.classList.add(CURSOR_CLASSES.line);
    this.#marked.push(lineElement);
    const chord = run === undefined ? null : lineElement.querySelector(`:scope > [data-run="${String(run)}"] > .${SHEET}-chord`);
    if (chord !== null) {
      chord.classList.add(CURSOR_CLASSES.chord);
      this.#marked.push(chord);
    }
    lineElement.scrollIntoView({ block: "nearest", behavior: this.smooth ? "smooth" : "auto" });
  }

  /** Unmarks the chord and the line. */
  clear(): void {
    for (const element of this.#marked) element.classList.remove(CURSOR_CLASSES.line, CURSOR_CLASSES.chord);
    this.#marked = [];
  }
}
