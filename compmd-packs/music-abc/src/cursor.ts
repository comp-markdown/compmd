// The cursor that follows a tune as it plays: a line at the notes being played, drawn in the score's SVG, and the
// notes themselves in the accent colour. abcjs times the tune's events (`TimingCallbacks`), each with the notes'
// elements, which `add_classes` lets a class mark, and their place in the drawing.
import { TimingCallbacks, type NoteTimingEvent, type TuneObject } from "abcjs";
import type { Scheme } from "@compmd/pack/component";

/** The classes the pack's stylesheet styles: the line, and a note being played. */
export const CURSOR_CLASSES = { line: "music-abc-cursor", playing: "music-abc-playing" } as const;

/** The custom property the playing notes' colour is set in, on the drawing, for the stylesheet's rule on them. */
export const HIGHLIGHT_PROPERTY = "--music-abc-highlight";

/** The cursor's and the playing notes' colour in `scheme` when the document gives none: a blue that stands out from the ink. */
export function accentOf(scheme: Scheme): string {
  return scheme === "dark" ? "#4493f8" : "#0969da";
}

/**
 * The colour the document gave, `given`, when the browser reads it as one (`#d1242f`, `rebeccapurple`), or else the
 * accent in `scheme`: a typo leaves the cursor its default rather than none.
 *
 * @example
 * colourOf("tomato", "light"); // "tomato"
 * colourOf("tomatoe", "light"); // "#0969da"
 */
export function colourOf(given: string | undefined, scheme: Scheme): string {
  return given !== undefined && CSS.supports("color", given) ? given : accentOf(scheme);
}

const SVG = "http://www.w3.org/2000/svg";

/** How far left of the notes the line is drawn, in the score's units: just before them. */
const LEAD = 3;

/** The line's width, in the score's units. */
const WIDTH = 2;

/** The cursor in one score: shows each event abcjs gives as the tune plays, and clears at its end. */
export class ScoreCursor {
  #line: SVGRectElement | undefined;
  #lit: Element[] = [];

  /**
   * @param score - the element abcjs drew the tune in.
   * @param accent - the line's colour.
   */
  constructor(readonly score: HTMLElement, readonly accent: string) {}

  /** Moves to `event`: its notes marked and the line before them. The end of the tune (`null`, or `end`) clears. */
  show(event: NoteTimingEvent | null): void {
    this.#unmark();
    if (event === null || event.type === "end") {
      this.clear();
      return;
    }
    for (const element of (event.elements ?? []).flat()) {
      element.classList.add(CURSOR_CLASSES.playing);
      this.#lit.push(element);
    }
    const { left, top, height } = event;
    if (left === undefined || top === undefined || height === undefined) return;
    const line = this.#lineIn();
    if (line === undefined) return;
    line.setAttribute("x", String(left - LEAD - WIDTH / 2));
    line.setAttribute("y", String(top));
    line.setAttribute("height", String(height));
  }

  /** Takes the line away and unmarks the notes. */
  clear(): void {
    this.#unmark();
    this.#line?.remove();
    this.#line = undefined;
  }

  #unmark(): void {
    for (const element of this.#lit) element.classList.remove(CURSOR_CLASSES.playing);
    this.#lit = [];
  }

  /** The line, drawn in the score's SVG the first time: a thin rectangle, which has a width, as a line's box hasn't. */
  #lineIn(): SVGRectElement | undefined {
    if (this.#line !== undefined) return this.#line;
    const svg = this.score.querySelector("svg");
    if (svg === null) return undefined;
    const line = svg.ownerDocument.createElementNS(SVG, "rect");
    line.setAttribute("class", CURSOR_CLASSES.line);
    line.setAttribute("aria-hidden", "true");
    line.setAttribute("width", String(WIDTH));
    line.setAttribute("rx", String(WIDTH / 2));
    line.style.cssText = `fill: ${this.accent}; pointer-events: none;`;
    svg.append(line);
    this.#line = line;
    return line;
  }
}

/** A cursor following a tune: `stop` ends it and clears the score. */
export interface Following {
  stop(): void;
}

/** Starts `cursor` following `tune`, from its start, at the tempo abcjs plays it at. */
export function follow(tune: TuneObject, cursor: ScoreCursor): Following {
  const timing = new TimingCallbacks(tune, {
    eventCallback: (event) => {
      cursor.show(event);
      return undefined;
    },
  });
  timing.start();
  return {
    stop: () => {
      timing.stop();
      cursor.clear();
    },
  };
}
