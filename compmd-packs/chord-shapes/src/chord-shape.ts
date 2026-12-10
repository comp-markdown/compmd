// What a chord is, whatever its spelling: its root's pitch class, its intervals from the root, and its bass's when
// the bass isn't the root. `Am7`, `Amin7` and `A-7` have one; so do `F#m` and `Gbm`. The voicings are filed under it.
import { chordParserFactory, type Chord } from "chord-symbol/lib/chord-symbol-esm.js";

const PITCHES: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** The pitch class of a note in English names (`C#`, `Eb`, `B`), 0 for C. */
export function pitchOf(note: string): number {
  const accidentals = note.slice(1);
  const shift = (accidentals.match(/#/g)?.length ?? 0) - (accidentals.match(/b/g)?.length ?? 0);
  return ((PITCHES[note.charAt(0)] ?? 0) + shift + 12) % 12;
}

/**
 * The key `chord` is filed under: `9:0,3,7,10` for A minor seventh, `0:0,4,7/4` for C over E.
 *
 * @example
 * shapeOf(parsed("Am7")); // "9:0,3,7,10"
 */
export function shapeOf(chord: Chord): string {
  const { semitones, rootNote, bassNote } = chord.normalized;
  const root = pitchOf(rootNote);
  const bass = bassNote ? `/${String((pitchOf(bassNote) - root + 12) % 12)}` : "";
  return `${String(root)}:${[...new Set(semitones)].sort((a, b) => a - b).join(",")}${bass}`;
}

const parse = chordParserFactory({ notationSystems: ["english"] });

/** `symbol` read by chord-symbol, in English note names; `undefined` when it can't read it. */
export function parsed(symbol: string): Chord | undefined {
  const chord = parse(symbol);
  return "error" in chord ? undefined : chord;
}
