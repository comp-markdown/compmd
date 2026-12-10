// chords-db's voicings filed by each chord's shape (src/chord-shape.ts), from `@comp-markdown/chord-shapes`, the library
// pack `chord` and `chord-sheet` share (docs/music-playback.md, settled 4). Filed once per instrument, the first time a
// chord is looked up, so each later lookup is one read.
import { guitar, ukulele } from "@comp-markdown/chord-shapes";
import { parsed, shapeOf } from "./chord-shape.ts";
import type { Instrument, Voicing } from "./voicing.ts";

/** A chords-db suffix as a chord symbol's descriptor: `minor` is `m`, `/E` stays `/E`, read over its own key. */
const DESCRIPTORS: Readonly<Record<string, string>> = { major: "", minor: "m", alt: "7alt" };

/** Each instrument's chords-db file. */
const BOOKS = { guitar, ukulele } as const;

/** `book`'s voicings by shape, the first chord of a shape kept, without its MIDI notes; a suffix chord-symbol can't read is left out. */
export function filed(book: (typeof BOOKS)[Instrument]): Record<string, Voicing[]> {
  const voicings: Record<string, Voicing[]> = {};
  for (const chords of Object.values(book.chords)) {
    for (const { key, suffix, positions } of chords) {
      const chord = parsed(`${key}${DESCRIPTORS[suffix] ?? suffix}`);
      const shape = chord && shapeOf(chord);
      if (shape === undefined || shape in voicings) continue;
      voicings[shape] = positions.map(({ frets, fingers, baseFret, barres }) => (fingers === undefined ? { frets, baseFret, barres } : { frets, fingers, baseFret, barres }));
    }
  }
  return voicings;
}

const filing: Partial<Record<Instrument, Readonly<Record<string, readonly Voicing[]>>>> = {};

/**
 * chords-db's voicings on `instrument`, by the chord's shape, the most usual first.
 *
 * @example
 * voicingsOn("guitar")[shapeOf(parsed("Am7"))]?.[0]; // { frets: [-1, 0, 2, 0, 1, 0], … }
 */
export function voicingsOn(instrument: Instrument): Readonly<Record<string, readonly Voicing[]>> {
  return (filing[instrument] ??= filed(BOOKS[instrument]));
}
