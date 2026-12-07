// `chord-sheet`: draws a ```chordpro block, a song in ChordPro, its text the `code` param, as a chord sheet: each chord
// over the word it is played on, moved by `transpose` semitones. A reader without the pack sees the ChordPro, which
// reads as a chord sheet too.
import { draw, DrawingSheet } from "@compmd/pack/component";
import { CSS, sheetOf } from "./sheet.ts";
import type { Song } from "./song.ts";
import { songOf } from "./song-reader.ts";
import { isFlatKey, transposeChord, transposeKey } from "./transposition.ts";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  /** The song in ChordPro: the code block's text, or the leaf's param. */
  code: string;
  /** How many semitones to move every chord and the key, up when positive. */
  transpose: number;
}

/**
 * `song` moved `semitones`: its chords and its key. Its notes are spelled with flats when the new key is a flat one,
 * with sharps in a sharp one, and as each chord was written when the song gives no key.
 *
 * @example
 * transposed(songOf("{key: G}\n[G]Amazing [C]grace"), 3).key; // "Bb"
 */
export function transposed(song: Song, semitones: number): Song {
  if (semitones === 0) return song;
  const key = song.key === undefined ? undefined : transposeKey(song.key, semitones);
  const flats = key === undefined ? undefined : isFlatKey(key);
  return {
    ...song,
    ...(key === undefined ? {} : { key }),
    parts: song.parts.map((part) => ({
      ...part,
      lines: part.lines.map((line) => (line.type === "lyrics" ? { ...line, runs: line.runs.map((run) => (run.chord === undefined ? run : { ...run, chord: transposeChord(run.chord, semitones, flats) })) } : line)),
    })),
  };
}

/** The pack's stylesheet, adopted by the frame once. */
let sheet: DrawingSheet | undefined;

export default draw<Params>(({ code, transpose }, { fallback }) => {
  const document = globalThis.document;
  const drawing = sheetOf(transposed(songOf(code), Math.trunc(transpose)), document);
  drawing.setAttribute("role", "document");
  drawing.setAttribute("aria-label", fallback);
  if (sheet === undefined) {
    sheet = new DrawingSheet(document.documentElement);
    sheet.replace(CSS, document.head);
  }
  return drawing;
});
