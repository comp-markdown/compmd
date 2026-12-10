// One way to play a chord on an instrument, as chords-db writes it: a fret for each string from the lowest, counted
// from `baseFret` (1 is the first fret, `0` the open string, `-1` a string not played).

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
