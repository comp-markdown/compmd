// chords-db's chords, as packs import them: `import { guitar, ukulele } from "@comp-markdown/chord-shapes"`. Its package
// has no module of its own, only its JSON files, so they are re-exported by name.
export { default as guitar } from "@tombatossals/chords-db/lib/guitar.json";
export { default as ukulele } from "@tombatossals/chords-db/lib/ukulele.json";
