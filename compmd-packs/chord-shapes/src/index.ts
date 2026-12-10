// chords-db's chords, as packs import them (docs/music-playback.md, settled 4): each instrument's file, and a chord's
// voicings by its name as people write it, so `chord` and `chord-sheet` find a chord the same way. chords-db's package
// has no module of its own, only its JSON files, so they are re-exported by name.
//
//   import { chordNamed } from "@comp-markdown/chord-shapes";
export { default as guitar } from "@tombatossals/chords-db/lib/guitar.json";
export { default as ukulele } from "@tombatossals/chords-db/lib/ukulele.json";
export { chordNamed, type NamedChord } from "./chord-book.ts";
export type { Instrument, Voicing } from "./voicing.ts";
