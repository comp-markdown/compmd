// The marks of a chord's strings on its diagram, lit as each string sounds (docs/music-playback.md, decision 3): a
// fretted string's dot, the barre that frets it, or the circle over an open one. svguitar classes what it draws by
// string, counted from the lowest from 0 as a voicing's frets are: `finger-string-0`, `open-string-0`, and a barre by
// its fret (`barre-fret-0`, the diagram's first).
import type { Voicing } from "./voicing.ts";

/** The class of a mark whose string is sounding, which the pack's stylesheet colours. */
export const SOUNDING_CLASS = "chord-sounding";

/** The elements that mark string `index` of `voicing` in `svg`, none for a string not played. */
export function marksOf(svg: Element, voicing: Voicing, index: number): Element[] {
  const fret = voicing.frets[index];
  if (fret === undefined || fret < 0) return [];
  if (fret === 0) return [...svg.querySelectorAll(`.open-string-${String(index)}`)];
  // A finger's number is drawn with its dot's classes: it keeps its colour, to stay readable.
  const dot = [...svg.querySelectorAll(`.finger-string-${String(index)}:not(.finger-text)`)];
  return dot.length > 0 ? dot : [...svg.querySelectorAll(`.barre-fret-${String(fret - 1)}`)];
}

/** The strings lit on one diagram: each lights as it sounds, and all clear at the end. */
export class StringMarks {
  #lit: Element[] = [];

  /**
   * @param svg - the diagram svguitar drew.
   * @param voicing - the voicing it drew.
   */
  constructor(readonly svg: Element, readonly voicing: Voicing) {}

  /** Lights string `index`'s mark. */
  light(index: number): void {
    for (const mark of marksOf(this.svg, this.voicing, index)) {
      mark.classList.add(SOUNDING_CLASS);
      this.#lit.push(mark);
    }
  }

  /** Unlights every mark. */
  clear(): void {
    for (const mark of this.#lit) mark.classList.remove(SOUNDING_CLASS);
    this.#lit = [];
  }
}
