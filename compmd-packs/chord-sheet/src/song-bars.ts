// A song as the bars it plays (docs/music-playback.md, decision 4): each chord of a lyric line a bar, strummed as its
// part's pattern says, or the song's (the one under its heading); a grid's bars as it writes them, chords sharing one;
// `{chorus}` the last chorus again. Each chord keeps where it came from, for the cursor to mark it on the sheet.
import { type BarBeat, barOf, type Metre } from "./bar-beats.ts";
import type { Song, SongLine, SongPart, Stroke } from "./song.ts";

/** Where a chord is on the sheet: its part, its line in the part, and its run in the line, if it has one. */
export interface SheetPlace {
  readonly part: number;
  readonly line: number;
  readonly run?: number;
}

/** A chord played in a bar: its name, where it is on the sheet, and its beats. */
export interface ChordSpan {
  readonly chord: string;
  readonly place: SheetPlace;
  readonly beats: readonly BarBeat[];
}

/** A bar the song plays: its chords, one for a lyric line's chord, one or more for a grid's cell. */
export type SongBar = readonly ChordSpan[];

/** The strokes of the first pattern in `lines` before their first lyric line: a part's own pattern, at its top. */
function patternAtTop(lines: readonly SongLine[]): readonly Stroke[] | undefined {
  for (const line of lines) {
    if (line.type === "strum") return line.strokes;
    if (line.type === "lyrics") return undefined;
  }
  return undefined;
}

/** The song's pattern: the first before any lyric line, under its heading. */
const songPattern = (song: Song): readonly Stroke[] | undefined => patternAtTop(song.parts.flatMap((part) => part.lines));

/** A grid cell's bar: its chords sharing it, each strummed down once, or the first for chords that don't divide it. */
function cellBar(chords: readonly string[], place: SheetPlace, metre: Metre): SongBar {
  const shared = barOf(chords.map(() => ({ direction: "down", accent: false })), metre);
  if (shared.length !== chords.length) return [{ chord: chords[0] ?? "", place, beats: shared }];
  return chords.map((chord, index) => ({ chord, place, beats: shared.slice(index, index + 1) }));
}

/** A grid line's bars: each cell between `|`s a bar, its chords sharing it, `%` the bar before again; `.` and `/` hold a chord. */
function gridBars(text: string, place: SheetPlace, metre: Metre): SongBar[] {
  let previous: SongBar | undefined;
  return text.split("|").flatMap((cell): SongBar[] => {
    const tokens = cell.split(/\s+/).filter((token) => token !== "");
    if (tokens.length === 1 && tokens[0] === "%") return previous === undefined ? [] : [previous];
    const chords = tokens.filter((token) => !/^[./x:]+$/.test(token));
    if (chords.length === 0) return [];
    previous = cellBar(chords, place, metre);
    return [previous];
  });
}

/**
 * The bars `part`, the song's part `index`, plays, with `pattern` where it has none of its own, and `chorus`, the last
 * chorus's bars, where it says `{chorus}`.
 */
function partBars(part: SongPart, index: number, pattern: readonly Stroke[] | undefined, metre: Metre, chorus: readonly SongBar[]): SongBar[] {
  const beats = barOf(patternAtTop(part.lines) ?? pattern, metre);
  return part.lines.flatMap((line, lineIndex): readonly SongBar[] => {
    switch (line.type) {
      case "lyrics":
        return line.runs.flatMap((run, runIndex) => (run.chord === undefined ? [] : [[{ chord: run.chord, place: { part: index, line: lineIndex, run: runIndex }, beats }]]));
      case "verbatim":
        return part.kind === "grid" ? gridBars(line.text, { part: index, line: lineIndex }, metre) : [];
      case "chorus-again":
        return chorus;
      default:
        return [];
    }
  });
}

/**
 * The chord playing at beat `beat` of bar `bar`, both from 0, in `bars`: the span whose beats hold it.
 *
 * @example
 * spanAt(bars, 2, 1)?.chord; // the chord of the third bar's second beat
 */
export function spanAt(bars: readonly SongBar[], bar: number, beat: number): ChordSpan | undefined {
  let start = 0;
  for (const span of bars[bar] ?? []) {
    start += span.beats.length;
    if (beat < start) return span;
  }
  return undefined;
}

/**
 * The bars `song` plays in `metre`, in order: each part's, and the last chorus's again where `{chorus}` asks for it.
 *
 * @example
 * barsOf(songOf("[G]Amazing [C]grace"), COMMON_TIME).map((bar) => bar[0]?.chord); // ["G", "C"]
 */
export function barsOf(song: Song, metre: Metre): SongBar[] {
  const pattern = songPattern(song);
  let chorus: readonly SongBar[] = [];
  return song.parts.flatMap((part, index) => {
    const bars = partBars(part, index, pattern, metre, chorus);
    if (part.kind === "chorus") chorus = bars;
    return bars;
  });
}
