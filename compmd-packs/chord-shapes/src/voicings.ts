// chords-db's voicings filed by each chord's shape (src/chord-shape.ts). Filed once per instrument, the first time a
// chord is looked up, so each later lookup is one read.
import guitar from "@tombatossals/chords-db/lib/guitar.json";
import ukulele from "@tombatossals/chords-db/lib/ukulele.json";
import { parsed, shapeOf } from "./chord-shape.ts";
import type { Instrument, Voicing } from "./voicing.ts";

/** A chords-db file: each key's chords, each with its suffix (`major`, `m7`, `/E`) and its voicings, some without fingers. */
interface ChordBookFile {
  readonly chords: Readonly<Record<string, readonly { readonly key: string; readonly suffix: string; readonly positions: readonly Voicing[] }[]>>;
}

/** A chords-db suffix as a chord symbol's descriptor: `minor` is `m`, `/E` stays `/E`, read over its own key. */
const DESCRIPTORS: Readonly<Record<string, string>> = { major: "", minor: "m", alt: "7alt" };

/** Each instrument's chords-db file. */
const BOOKS: Readonly<Record<Instrument, ChordBookFile>> = { guitar, ukulele };

/** `book`'s voicings by shape, the first chord of a shape kept, without its MIDI notes; a suffix chord-symbol can't read is left out. */
export function filed(book: ChordBookFile): Record<string, Voicing[]> {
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
