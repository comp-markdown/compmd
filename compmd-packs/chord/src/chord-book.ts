// chords-db's voicings, found by a chord's name as people write it (`Am7`, `A-7`, `Amin7`, `C/E`), read by
// chord-symbol, which knows a chord by its notes rather than its spelling, and transposed by it.
import guitar from "@tombatossals/chords-db/lib/guitar.json" with { type: "json" };
import ukulele from "@tombatossals/chords-db/lib/ukulele.json" with { type: "json" };
import { chordParserFactory, chordRendererFactory, type Chord } from "chord-symbol";
import type { Instrument, Voicing } from "./voicing.ts";

/** A chords-db file: its chords by key, each with its suffix (`minor`, `m7`, `/E`) and its voicings. */
interface ChordBookFile {
  readonly suffixes: readonly string[];
  readonly chords: Readonly<Record<string, readonly { key: string; suffix: string; positions: readonly Voicing[] }[]>>;
}

/** A chord found by its name: its name as the diagram titles it, and its voicings, the most usual first. */
export interface NamedChord {
  readonly title: string;
  readonly voicings: readonly Voicing[];
}

const PITCHES: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** The pitch class of a note in English names (`C#`, `Eb`, `B`), 0 for C. */
function pitchOf(note: string): number {
  const natural = PITCHES[note.charAt(0)] ?? 0;
  const accidentals = note.slice(1);
  const shift = (accidentals.match(/#/g)?.length ?? 0) - (accidentals.match(/b/g)?.length ?? 0);
  return (natural + shift + 12) % 12;
}

/** What tells chords apart, whatever their root: their intervals from the root, and their bass's when it isn't the root. */
const shapeOf = (chord: Chord): string => {
  const { semitones, rootNote, bassNote } = chord.normalized;
  const bass = bassNote ? `/${String((pitchOf(bassNote) - pitchOf(rootNote) + 12) % 12)}` : "";
  return [...new Set(semitones)].sort((a, b) => a - b).join(",") + bass;
};

const parse = chordParserFactory({ notationSystems: ["english"] });
const parsed = (symbol: string): Chord | undefined => {
  const chord = parse(symbol);
  return "error" in chord ? undefined : chord;
};

/** A chords-db suffix as a chord symbol's descriptor, over a root of C: `minor` is `m`, `/E` is `/E`. */
const DESCRIPTORS: Readonly<Record<string, string>> = { major: "", minor: "m", alt: "7alt" };

/** A chords-db book indexed by root pitch class and shape. */
class ChordBook {
  readonly #voicings = new Map<string, readonly Voicing[]>();

  constructor(file: ChordBookFile) {
    for (const chords of Object.values(file.chords)) {
      for (const { key, suffix, positions } of chords) {
        // A slash suffix names its bass absolutely (`/E`), so it is read over its own key.
        const chord = parsed(`${key}${DESCRIPTORS[suffix] ?? suffix}`);
        const at = chord && `${String(pitchOf(key))}:${shapeOf(chord)}`;
        if (at !== undefined && !this.#voicings.has(at)) this.#voicings.set(at, positions);
      }
    }
  }

  voicingsOf(chord: Chord): readonly Voicing[] | undefined {
    return this.#voicings.get(`${String(pitchOf(chord.normalized.rootNote))}:${shapeOf(chord)}`);
  }
}

const BOOKS: Record<Instrument, ChordBook | undefined> = { guitar: undefined, ukulele: undefined };
const FILES: Readonly<Record<Instrument, ChordBookFile>> = { guitar, ukulele };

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
  const render = chordRendererFactory({ useShortNamings: true, transposeValue: transpose, printer: "raw" });
  // chord-symbol types its renderer's result as text, which the `raw` printer's isn't: it is the chord, moved.
  const moved = transpose === 0 ? chord : (render(chord) as unknown as Chord | null);
  if (moved === null) throw new Error(`"${name}" can't be transposed by ${String(transpose)}`);
  const title = (chordRendererFactory({ useShortNamings: true, transposeValue: transpose })(chord) as string | null) ?? name;
  const book = (BOOKS[instrument] ??= new ChordBook(FILES[instrument]));
  const voicings = book.voicingsOf(moved);
  if (voicings === undefined || voicings.length === 0) throw new Error(`chords-db has no ${instrument} voicing of ${title}: give its fingering in frets`);
  return { title, voicings };
}
