// `chord-sheet`: draws a ```chordpro block, a song in ChordPro, its text the `code` param, as a chord sheet: each chord
// over the word it is played on, moved by `transpose` semitones. Above it, a menu lets the reader play it with a capo,
// or with the easy one, and a button plays its chords offline, each a bar strummed as its pattern says, the chord
// playing and its line marked (docs/music-playback.md, decision 4). A reader without the pack sees the ChordPro, which
// reads as a chord sheet too.
import { chordNamed } from "@comp-markdown/chord-shapes";
import { draw, DrawingSheet, type Scheme } from "@compmd/pack/component";
import { type Metre, metreOf } from "./bar-beats.ts";
import { easyCapo, withCapo, writtenCapo } from "./capo.ts";
import { chordMenu, MENU_CSS } from "./chord-menu.ts";
import { PLAY_CLASS, playButton } from "./play-button.ts";
import { CURSOR_CLASSES, SheetCursor } from "./sheet-cursor.ts";
import { CSS as SHEET_CSS, SHEET, sheetOf } from "./sheet.ts";
import type { Song } from "./song.ts";
import { barsOf } from "./song-bars.ts";
import { songOf } from "./song-reader.ts";
import { type Sound, songTex, tempoOf } from "./song-tex.ts";
import { transposed } from "./song-transposition.ts";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  /** The song in ChordPro: the code block's text, or the leaf's param. */
  code: string;
  /** How many semitones to move every chord and the key, up when positive. */
  transpose: number;
  /** Whether the sheet has a play button. */
  play: boolean;
  /** The instrument the play button strums the chords on. */
  sound: Sound;
  /** The line playing's mark, a CSS colour; a blue for the scheme without one. */
  cursor?: string;
  /** The chord playing's colour, a CSS colour; a blue for the scheme without one. */
  highlight?: string;
}

/** The cursor's and the chord playing's colour in `scheme` when the document gives none: music-abc's blue. */
export function accentOf(scheme: Scheme): string {
  return scheme === "dark" ? "#4493f8" : "#0969da";
}

/** The colour the document gave, `given`, when the browser reads it as one, or else the accent in `scheme`. */
export function colourOf(given: string | undefined, scheme: Scheme): string {
  return given !== undefined && CSS.supports("color", given) ? given : accentOf(scheme);
}

/**
 * A chord's frets from the nut, from the lowest string, as chords-db's first guitar voicing of it has them, the shape
 * `chord` draws; `undefined` for a chord it has none of (`N.C.`), whose bar rests.
 */
export function fretsOf(chord: string): readonly number[] | undefined {
  try {
    const voicing = chordNamed(chord, "guitar", 0).voicings[0];
    return voicing?.frets.map((fret) => (fret > 0 ? fret + voicing.baseFret - 1 : fret));
  } catch {
    return undefined;
  }
}

/**
 * The button that plays the chords the sheet shows for the capo on fret `capo`, as they are named: a capo the reader
 * chooses is heard, the song lower by its frets.
 */
function playButtonFor(song: Song, capo: number, metre: Metre, sound: Sound, cursor: SheetCursor, signal: AbortSignal): HTMLButtonElement {
  const bars = barsOf(withCapo(song, capo), metre);
  return playButton(songTex(bars, metre, tempoOf(song.tempo), sound, fretsOf), bars, cursor, signal);
}

/** Whether `song` has a chord to play. */
const hasChords = (song: Song): boolean => song.parts.some((part) => part.lines.some((line) => (line.type === "lyrics" && line.runs.some((run) => run.chord !== undefined)) || (part.kind === "grid" && line.type === "verbatim")));

const CURSOR_PROPERTY = "--chord-sheet-cursor";
const HIGHLIGHT_PROPERTY = "--chord-sheet-highlight";

/**
 * The controls' and the cursor's stylesheet: the menu and the button in a row above the sheet; the line playing shaded
 * with a bar beside it, the chord playing in the highlight colour, on the screen; on paper, no button and no marks.
 */
const PLAYING_CSS = `
.${SHEET}-controls { display: flex; flex-wrap: wrap; gap: 0.5em 1em; align-items: center; margin: 0 0 0.6em; }
.${SHEET}-controls .${SHEET}-menu { margin: 0; }
@media screen {
  .${CURSOR_CLASSES.line} { background: color-mix(in srgb, var(${CURSOR_PROPERTY}) 12%, transparent); box-shadow: -0.4em 0 0 var(${CURSOR_PROPERTY}); }
  .${CURSOR_CLASSES.chord} { color: var(${HIGHLIGHT_PROPERTY}); }
}
@media print { .${PLAY_CLASS} { display: none; } }
`;

/** The pack's stylesheet, adopted by the frame once. */
let sheet: DrawingSheet | undefined;

export default draw<Params>(({ code, transpose, play, sound, cursor, highlight }, { fallback, scheme, signal }) => {
  const document = globalThis.document;
  const song = transposed(songOf(code), Math.trunc(transpose));
  const drawing = sheetOf(song, document);
  drawing.setAttribute("role", "document");
  drawing.setAttribute("aria-label", fallback);
  if (hasChords(song)) {
    const controls = document.createElement("div");
    controls.className = `${SHEET}-controls`;
    const metre = metreOf(song.time);
    const sheetCursor = new SheetCursor(drawing, !globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches);
    // A choice in the menu stops the button it replaces.
    let replaced = new AbortController();
    const buttonFor = (capo: number) => {
      replaced.abort();
      replaced = new AbortController();
      return playButtonFor(song, capo, metre, sound, sheetCursor, AbortSignal.any([signal, replaced.signal]));
    };
    let button = play && barsOf(song, metre).length > 0 ? buttonFor(writtenCapo(song)) : undefined;
    const menu = chordMenu(document, { written: writtenCapo(song), easy: easyCapo(song) }, (capo) => {
      drawing.replaceChildren(controls, ...sheetOf(withCapo(song, capo), document).childNodes);
      if (button === undefined) return;
      const next = buttonFor(capo);
      button.replaceWith(next);
      button = next;
    });
    controls.append(menu);
    if (button !== undefined) {
      controls.append(button);
      drawing.style.setProperty(CURSOR_PROPERTY, colourOf(cursor, scheme));
      drawing.style.setProperty(HIGHLIGHT_PROPERTY, colourOf(highlight, scheme));
    }
    drawing.prepend(controls);
  }
  if (sheet === undefined) {
    sheet = new DrawingSheet(document.documentElement);
    sheet.replace(SHEET_CSS + MENU_CSS + PLAYING_CSS, document.head);
  }
  return drawing;
});
