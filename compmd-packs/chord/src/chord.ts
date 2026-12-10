// `chord`: a guitar or ukulele chord diagram, from a chord's name (looked up in chords-db, transposed, by the library
// pack chord-shapes) or from a fingering, drawn as SVG by svguitar in the page's colours, with a play button that
// strums it offline on the synth of the library pack the guitar packs share. A reader without the pack sees the
// fallback.
import { chordNamed } from "@comp-markdown/chord-shapes";
import { draw, DrawingSheet, type Scheme } from "@compmd/pack/component";
import { SVGuitarChord } from "svguitar";
import { type Diagram, diagramOf } from "./diagram.ts";
import { fingeringOf } from "./fingering.ts";
import { PLAY_CLASS, playButton } from "./play-button.ts";
import { SOUNDING_CLASS, StringMarks } from "./string-marks.ts";
import { type Duration, pitchesOf, type Sound, strumOf } from "./strum.ts";
import { type Instrument, STRINGS, type Voicing } from "./voicing.ts";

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
  /** Whether the diagram has a play button. */
  play: boolean;
  /** The instrument the play button strums it on. */
  sound: Sound;
  /** How long the strum sounds, a note value at 80 beats a minute. */
  duration: Duration;
  /** The sounding strings' colour, a CSS colour; a blue for the scheme without one. */
  highlight?: string;
}

/** The diagram's lines, dots and text in `scheme`: the page's text colour, close to it. */
export function inkOf(scheme: Scheme): string {
  return scheme === "dark" ? "#e6edf3" : "#1f2328";
}

/** A finger's number, written in its dot: the page's background colour, close to it. */
const paperOf = (scheme: Scheme): string => (scheme === "dark" ? "#0d1117" : "#ffffff");

/** The sounding strings' colour in `scheme` when the document gives none: music-abc's blue. */
export function accentOf(scheme: Scheme): string {
  return scheme === "dark" ? "#4493f8" : "#0969da";
}

/** The colour the document gave, `given`, when the browser reads it as one, or else the accent in `scheme`. */
export function colourOf(given: string | undefined, scheme: Scheme): string {
  return given !== undefined && CSS.supports("color", given) ? given : accentOf(scheme);
}

/** The voicing the params ask for, and its title. */
interface TitledVoicing {
  voicing: Voicing;
  title: string;
}

/**
 * The voicing the params ask for.
 *
 * @throws Error when neither `name` nor `frets` is given, `transpose` is asked of a fingering, the name or the
 *   fingering can't be read, or chords-db hasn't the voicing asked for.
 */
export function voicingFor({ name, frets, instrument, transpose, voicing }: Params): TitledVoicing {
  if (frets !== undefined) {
    if (transpose !== 0) throw new Error("transpose moves a chord named by name; a fingering is drawn as written");
    return { voicing: fingeringOf(frets, instrument), title: name ?? "" };
  }
  if (name === undefined) throw new Error("chord draws a chord from its name or its frets: give one of them");
  const chord = chordNamed(name, instrument, transpose);
  const chosen = chord.voicings[voicing - 1];
  if (chosen === undefined) throw new Error(`chords-db has ${String(chord.voicings.length)} ${instrument} voicings of ${chord.title}: voicing is 1 to ${String(chord.voicings.length)}`);
  return { voicing: chosen, title: chord.title };
}

/** The diagram the params ask for, as `voicingFor` finds its voicing. */
export function diagramFor(params: Params): Diagram {
  const { voicing, title } = voicingFor(params);
  return diagramOf(voicing, title);
}

const HIGHLIGHT_PROPERTY = "--chord-highlight";

/**
 * The pack's stylesheet: the sounding strings' marks in the highlight colour on the screen, a dot or a barre filled,
 * an open string's circle outlined; on paper, no button.
 */
const CSS_TEXT = `@media screen { .${SOUNDING_CLASS} { stroke: var(${HIGHLIGHT_PROPERTY}); } .${SOUNDING_CLASS}:not(.open-string) { fill: var(${HIGHLIGHT_PROPERTY}); } }
@media print { .${PLAY_CLASS} { display: none; } }`;

/** The pack's stylesheet, adopted by the frame once. */
let sheet: DrawingSheet | undefined;

export default draw<Params>((params, { scheme, fallback, signal }) => {
  const document = globalThis.document;
  const { voicing, title } = voicingFor(params);
  const diagram = diagramOf(voicing, title);
  const drawing = document.createElement("div");
  drawing.className = "chord";
  const figure = drawing.appendChild(document.createElement("div"));
  figure.setAttribute("role", "img");
  figure.setAttribute("aria-label", fallback);
  const ink = inkOf(scheme);
  new SVGuitarChord(figure)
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
      // The title's row and the row over the nut kept when there is no title, or no string open or muted, so diagrams
      // side by side have their frets level. svguitar then draws only a title its settings give, not the chord's.
      fixedDiagramPosition: true,
      title: diagram.chord.title,
    })
    .chord(diagram.chord)
    .draw();
  const svg = figure.querySelector("svg");
  const pitches = pitchesOf(voicing, params.instrument);
  if (params.play && svg !== null && pitches.some((pitch) => pitch !== undefined)) {
    drawing.style.setProperty(HIGHLIGHT_PROPERTY, colourOf(params.highlight, scheme));
    drawing.append(playButton(strumOf(voicing, params.instrument, params.sound, params.duration), new StringMarks(svg, voicing), pitches, signal));
  }
  if (sheet === undefined) {
    sheet = new DrawingSheet(document.documentElement);
    sheet.replace(CSS_TEXT, document.head);
  }
  return drawing;
});
