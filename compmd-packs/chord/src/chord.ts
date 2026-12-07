// `chord`: a guitar or ukulele chord diagram, from a chord's name (looked up in chords-db, transposed by chord-symbol)
// or from a fingering, drawn as SVG by svguitar in the page's colours. A reader without the pack sees the fallback.
import { draw, type Scheme } from "@compmd/pack/component";
import { SVGuitarChord } from "svguitar";
import { chordNamed } from "./chord-book.ts";
import { type Diagram, diagramOf } from "./diagram.ts";
import { fingeringOf } from "./fingering.ts";
import { type Instrument, STRINGS } from "./voicing.ts";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  /** The chord's name (`Am7`), its diagram's title. */
  name?: string;
  /** A fingering in frets from the lowest string (`x32010`), drawn in place of chords-db's. */
  frets?: string;
  instrument: Instrument;
  /** Semitones to move the named chord, up when positive. */
  transpose: number;
  /** Which of chords-db's voicings of the named chord, from 1, the most usual. */
  voicing: number;
}

/** The diagram's lines, dots and text in `scheme`: the page's text colour, close to it. */
export function inkOf(scheme: Scheme): string {
  return scheme === "dark" ? "#e6edf3" : "#1f2328";
}

/** A finger's number, written in its dot: the page's background colour, close to it. */
const paperOf = (scheme: Scheme): string => (scheme === "dark" ? "#0d1117" : "#ffffff");

/**
 * The diagram the params ask for.
 *
 * @throws Error when neither `name` nor `frets` is given, `transpose` is asked of a fingering, the name or the
 *   fingering can't be read, or chords-db hasn't the voicing asked for.
 */
export function diagramFor({ name, frets, instrument, transpose, voicing }: Params): Diagram {
  if (frets !== undefined) {
    if (transpose !== 0) throw new Error("transpose moves a chord named by name; a fingering is drawn as written");
    return diagramOf(fingeringOf(frets, instrument), name ?? "");
  }
  if (name === undefined) throw new Error("chord draws a chord from its name or its frets: give one of them");
  const chord = chordNamed(name, instrument, transpose);
  const chosen = chord.voicings[voicing - 1];
  if (chosen === undefined) throw new Error(`chords-db has ${String(chord.voicings.length)} ${instrument} voicings of ${chord.title}: voicing is 1 to ${String(chord.voicings.length)}`);
  return diagramOf(chosen, chord.title);
}

export default draw<Params>((params, { scheme, fallback }) => {
  const diagram = diagramFor(params);
  const drawing = globalThis.document.createElement("div");
  drawing.className = "chord";
  drawing.setAttribute("role", "img");
  drawing.setAttribute("aria-label", fallback);
  const ink = inkOf(scheme);
  new SVGuitarChord(drawing)
    .configure({
      strings: STRINGS[params.instrument],
      frets: diagram.frets,
      position: diagram.position,
      fontFamily: "inherit",
      color: ink,
      titleColor: ink,
      stringColor: ink,
      fretColor: ink,
      fretLabelColor: ink,
      fingerColor: ink,
      fingerTextColor: paperOf(scheme),
      backgroundColor: "none",
    })
    .chord(diagram.chord)
    .draw();
  return drawing;
});
