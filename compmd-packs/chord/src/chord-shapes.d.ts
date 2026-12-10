// `@comp-markdown/chord-shapes`, the library pack of chords-db's chords (docs/music-playback.md, settled 4), as this pack
// reads it: each instrument's file, its chords by key.
declare module "@comp-markdown/chord-shapes" {
  /** One of chords-db's voicings: frets from the lowest string, relative to `baseFret`, as `Voicing` (src/voicing.ts). */
  interface Position {
    readonly frets: readonly number[];
    readonly fingers?: readonly number[];
    readonly baseFret: number;
    readonly barres: readonly number[];
    readonly midi?: readonly number[];
  }

  /** A chords-db file: each key's chords, each with its suffix (`major`, `m7`, `/E`) and its voicings. */
  interface ChordBookFile {
    readonly chords: Readonly<Record<string, readonly { key: string; suffix: string; positions: readonly Position[] }[]>>;
  }

  export const guitar: ChordBookFile;
  export const ukulele: ChordBookFile;
}
