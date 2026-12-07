// A chord's voicings by its name as people write it (`Am7`, `A-7`, `Amin7`, `C/E`): chord-symbol reads the name, and
// transposes it, and the voicings are found by the chord's shape, filed at build time (scripts/voicings.ts).
import { chordRendererFactory, type Chord } from "chord-symbol/lib/chord-symbol-esm.js";
import { parsed, shapeOf } from "./chord-shape.ts";
import type { Instrument, Voicing } from "./voicing.ts";
import { VOICINGS } from "./voicings.ts";

/** A chord found by its name: its name as the diagram titles it, and its voicings, the most usual first. */
export interface NamedChord {
  readonly title: string;
  readonly voicings: readonly Voicing[];
}

/**
 * The chord `name`, moved `transpose` semitones (up when positive), on `instrument`: its name as written for the
 * diagram's title, and chords-db's voicings of it.
 *
 * @example
 * chordNamed("Am7", "guitar", 0).voicings[0]; // { frets: [-1, 0, 2, 0, 1, 0], … }
 * chordNamed("G", "ukulele", 2).title; // "A"
 * @throws Error when chord-symbol can't read `name`, or chords-db has no voicing of the chord on `instrument`.
 */
export function chordNamed(name: string, instrument: Instrument, transpose: number): NamedChord {
  const chord = parsed(name.trim());
  if (chord === undefined) throw new Error(`"${name}" isn't a chord name chord-symbol can read: write it as a root and a quality, such as Am7 or F#dim`);
  // chord-symbol types its renderer's result as text, which the `raw` printer's isn't: it is the chord, moved.
  const moved = transpose === 0 ? chord : (chordRendererFactory({ useShortNamings: true, transposeValue: transpose, printer: "raw" })(chord) as unknown as Chord | null);
  if (moved === null) throw new Error(`"${name}" can't be transposed by ${String(transpose)}`);
  const title = (chordRendererFactory({ useShortNamings: true, transposeValue: transpose })(chord) as string | null) ?? name;
  const voicings = VOICINGS[instrument][shapeOf(moved)];
  if (voicings === undefined || voicings.length === 0) throw new Error(`chords-db has no ${instrument} voicing of ${title}: give its fingering in frets`);
  return { title, voicings };
}
