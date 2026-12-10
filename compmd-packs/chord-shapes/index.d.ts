// The module's types, for the packs that import it: chords-db's files, and a chord's voicings by its name.

/**
 * Frets from the lowest string, relative to `baseFret`: `0` open, `-1` not played. `fingers` has the finger on each
 * (1 to 4, `0` none), when known; `barres` the relative frets one finger holds across strings.
 */
export interface Voicing {
  readonly frets: readonly number[];
  readonly fingers?: readonly number[];
  readonly baseFret: number;
  readonly barres: readonly number[];
}

/** The instruments chords-db has voicings for, as it names them. */
export type Instrument = "guitar" | "ukulele";

/** One of chords-db's voicings, as its file has it: a `Voicing`, with its notes as MIDI keys. */
export interface Position extends Voicing {
  readonly midi?: readonly number[];
}

/** A chords-db file: each key's chords, each with its suffix (`major`, `m7`, `/E`) and its voicings. */
export interface ChordBookFile {
  readonly chords: Readonly<Record<string, readonly { readonly key: string; readonly suffix: string; readonly positions: readonly Position[] }[]>>;
}

/** chords-db's guitar chords, in standard tuning. */
export declare const guitar: ChordBookFile;

/** chords-db's ukulele chords, tuned G C E A. */
export declare const ukulele: ChordBookFile;

/** A chord found by its name: its name as a diagram titles it, and its voicings, the most usual first. */
export interface NamedChord {
  readonly title: string;
  readonly voicings: readonly Voicing[];
}

/**
 * The chord `name`, as people write it (`Am7`, `A-7`, `Amin7`, `C/E`), moved `transpose` semitones (up when positive),
 * on `instrument`: its name as written for a title, and chords-db's voicings of it. chord-symbol reads the name, so
 * spellings of one chord find the same voicings.
 *
 * @throws Error when chord-symbol can't read `name`, or chords-db has no voicing of the chord on `instrument`.
 * @example
 * chordNamed("Am7", "guitar", 0).voicings[0]; // { frets: [-1, 0, 2, 0, 1, 0], … }
 * chordNamed("G", "ukulele", 2).title; // "A"
 */
export declare function chordNamed(name: string, instrument: Instrument, transpose: number): NamedChord;
