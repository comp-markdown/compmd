// A song as the bars it plays (docs/music-playback.md, decision 4): each chord of a lyric line a bar, or, in a song
// that marks its bars with `|`, the bars as marked, the chords in one sharing it; strummed as the part's pattern says,
// or the song's (the one under its heading); a grid's bars as it writes them, chords sharing one; `{chorus}` the last
// chorus again. Each chord keeps where it came from, for the cursor to mark it on the sheet.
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

/** A chord where it starts on the sheet, before its bar gives it beats. */
interface ChordStart {
  readonly chord: string;
  readonly place: SheetPlace;
}

/** A bar of `starts`, each strummed down once, sharing it evenly, or the first for chords that don't divide it. */
function cellBar(starts: readonly ChordStart[], metre: Metre): SongBar {
  const shared = barOf(starts.map(() => ({ direction: "down", accent: false })), metre);
  const [first] = starts;
  if (shared.length !== starts.length) return first === undefined ? [] : [{ ...first, beats: shared }];
  return starts.map((start, index) => ({ ...start, beats: shared.slice(index, index + 1) }));
}

/** How many quarter notes `beat` lasts. */
const quartersOf = ({ value, dotted }: BarBeat) => (4 / value) * (dotted ? 1.5 : 1);

/**
 * A bar of `starts` sharing `beats` evenly: each chord the beats that start in its share of the bar. When a chord would
 * get none (more chords than strokes), each is strummed down once instead, as a grid's cell is.
 */
function sharedBar(starts: readonly ChordStart[], beats: readonly BarBeat[], metre: Metre): SongBar {
  const share = beats.reduce((total, beat) => total + quartersOf(beat), 0) / starts.length;
  const owned: BarBeat[][] = starts.map(() => []);
  let at = 0;
  for (const beat of beats) {
    owned[Math.min(starts.length - 1, Math.floor(at / share + 1e-9))]?.push(beat);
    at += quartersOf(beat);
  }
  if (owned.some((mine) => mine.length === 0)) return cellBar(starts, metre);
  return starts.map((start, index) => ({ ...start, beats: owned[index] ?? [] }));
}

/** Whether `song` marks its bars with `|` in its lyrics, so they play as marked rather than a chord a bar. */
const marksBars = (song: Song): boolean => song.parts.some((part) => part.lines.some((line) => line.type === "lyrics" && line.runs.some((run) => run.bar === true)));

/**
 * The bars of `lines`, lyric lines whose bars `|` marks, the part `index` of the song, each strummed on `beats`: the
 * chords in a bar share it evenly, a bar with none holds the chord before it, and a line's end isn't a bar line. What
 * comes before the first `|` is a bar of its own when it has a chord, and rests when it hasn't.
 */
function markedBars(lines: readonly SongLine[], index: number, beats: readonly BarBeat[], metre: Metre, chorus: readonly SongBar[]): SongBar[] {
  const bars: SongBar[] = [];
  let open: ChordStart[] = [];
  let marked = false;
  let last: ChordStart | undefined;
  // Nothing played or sung since the last `|`, and a line's end since: the next `|` is the same bar line, written
  // again at the next line's start.
  let blankSinceMark = false;
  let lineEndSinceMark = false;
  const close = (atMark: boolean) => {
    if (open.length > 0) bars.push(sharedBar(open, beats, metre));
    else if (atMark && marked && last !== undefined) bars.push(sharedBar([last], beats, metre));
    open = [];
  };
  lines.forEach((line, lineIndex) => {
    if (line.type === "chorus-again") {
      close(false);
      bars.push(...chorus);
      return;
    }
    if (line.type !== "lyrics") return;
    lineEndSinceMark = true;
    line.runs.forEach((run, runIndex) => {
      if (run.bar === true && !(marked && blankSinceMark && lineEndSinceMark)) {
        close(true);
        marked = true;
      }
      if (run.bar === true) [blankSinceMark, lineEndSinceMark] = [true, false];
      if (run.chord !== undefined || run.text.trim() !== "") blankSinceMark = false;
      if (run.chord === undefined) return;
      last = { chord: run.chord, place: { part: index, line: lineIndex, run: runIndex } };
      open.push(last);
    });
  });
  close(false);
  return bars;
}

/** A grid line's bars: each cell between `|`s a bar, its chords sharing it, `%` the bar before again; `.` and `/` hold a chord. */
function gridBars(text: string, place: SheetPlace, metre: Metre): SongBar[] {
  let previous: SongBar | undefined;
  return text.split("|").flatMap((cell): SongBar[] => {
    const tokens = cell.split(/\s+/).filter((token) => token !== "");
    if (tokens.length === 1 && tokens[0] === "%") return previous === undefined ? [] : [previous];
    const chords = tokens.filter((token) => !/^[./x:]+$/.test(token));
    if (chords.length === 0) return [];
    previous = cellBar(
      chords.map((chord) => ({ chord, place })),
      metre,
    );
    return [previous];
  });
}

/**
 * The bars `part`, the song's part `index`, plays, with `pattern` where it has none of its own, and `chorus`, the last
 * chorus's bars, where it says `{chorus}`: as `|` marks them when `marked`, or else each chord a bar.
 */
function partBars(part: SongPart, index: number, pattern: readonly Stroke[] | undefined, metre: Metre, chorus: readonly SongBar[], marked: boolean): SongBar[] {
  const beats = barOf(patternAtTop(part.lines) ?? pattern, metre);
  if (marked && part.kind !== "grid") return markedBars(part.lines, index, beats, metre, chorus);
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
  const marked = marksBars(song);
  let chorus: readonly SongBar[] = [];
  return song.parts.flatMap((part, index) => {
    const bars = partBars(part, index, pattern, metre, chorus, marked);
    if (part.kind === "chorus") chorus = bars;
    return bars;
  });
}
