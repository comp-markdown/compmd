// One way to play a chord, as chords-db writes it (the library's `Voicing`), and what a diagram of it needs to know of
// each instrument.
import type { Instrument } from "@comp-markdown/chord-shapes";

export type { Instrument, Voicing } from "@comp-markdown/chord-shapes";

/** How many strings `instrument` has. */
export const STRINGS: Readonly<Record<Instrument, number>> = { guitar: 6, ukulele: 4 };

/** The frets a diagram shows at least: chords-db's `fretsOnChord`. */
export const FRETS_SHOWN = 4;
