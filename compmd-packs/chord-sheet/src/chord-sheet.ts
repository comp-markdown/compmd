// `chord-sheet`: draws a ```chordpro block, a song in ChordPro, its text the `code` param, as a chord sheet: each chord
// over the word it is played on, moved by `transpose` semitones. A menu above it lets the reader play it with a capo,
// or with the easy one. A reader without the pack sees the ChordPro, which reads as a chord sheet too.
import { draw, DrawingSheet } from "@compmd/pack/component";
import { easyCapo, withCapo, writtenCapo } from "./capo.ts";
import { chordMenu, MENU_CSS } from "./chord-menu.ts";
import { CSS, sheetOf } from "./sheet.ts";
import type { Song } from "./song.ts";
import { songOf } from "./song-reader.ts";
import { transposed } from "./song-transposition.ts";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  /** The song in ChordPro: the code block's text, or the leaf's param. */
  code: string;
  /** How many semitones to move every chord and the key, up when positive. */
  transpose: number;
}

/** Whether `song` has a chord to play. */
const hasChords = (song: Song): boolean => song.parts.some((part) => part.lines.some((line) => line.type === "lyrics" && line.runs.some((run) => run.chord !== undefined)));

/** The pack's stylesheet, adopted by the frame once. */
let sheet: DrawingSheet | undefined;

export default draw<Params>(({ code, transpose }, { fallback }) => {
  const document = globalThis.document;
  const song = transposed(songOf(code), Math.trunc(transpose));
  const drawing = sheetOf(song, document);
  drawing.setAttribute("role", "document");
  drawing.setAttribute("aria-label", fallback);
  if (hasChords(song)) {
    const menu = chordMenu(document, { written: writtenCapo(song), easy: easyCapo(song) }, (capo) => {
      drawing.replaceChildren(menu, ...sheetOf(withCapo(song, capo), document).childNodes);
    });
    drawing.prepend(menu);
  }
  if (sheet === undefined) {
    sheet = new DrawingSheet(document.documentElement);
    sheet.replace(CSS + MENU_CSS, document.head);
  }
  return drawing;
});
