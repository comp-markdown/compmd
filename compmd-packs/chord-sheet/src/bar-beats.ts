// The beats of a chord's bar, from the song's metre and its strumming pattern (docs/music-playback.md, decision 4).
// The strokes divide the bar when each is a note value alphaTex writes; when they don't, or there is no pattern to
// divide it, the bar is strummed down on each beat, or once for a pattern that doesn't fit.
import type { Stroke } from "./song.ts";

/** A metre: how many beats a bar has, and the note value of each (`3/4`: 3 beats of a quarter). */
export interface Metre {
  readonly beats: number;
  readonly unit: number;
}

/** 4/4, for a song without `{time}`, or with one the pack can't read. */
export const COMMON_TIME: Metre = { beats: 4, unit: 4 };

/** The note values alphaTex writes, a whole note to a sixteenth. */
const NOTE_VALUES = new Set([1, 2, 4, 8, 16]);

/**
 * The metre `time` writes (`3/4`, `6/8`), or 4/4 without one or for one that isn't a metre.
 *
 * @example
 * metreOf("3/4"); // { beats: 3, unit: 4 }
 */
export function metreOf(time: string | undefined): Metre {
  const match = /^\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*$/.exec(time ?? "");
  const beats = Number(match?.[1]);
  const unit = Number(match?.[2]);
  return beats > 0 && NOTE_VALUES.has(unit) ? { beats, unit } : COMMON_TIME;
}

/** A beat of a bar: a strum down or up, accented or not, or a rest, its note value, and whether it is dotted. */
export interface BarBeat {
  readonly stroke: Stroke;
  readonly value: number;
  readonly dotted: boolean;
}

const DOWN: Stroke = { direction: "down", accent: false };
const REST: Stroke = { direction: "rest", accent: false };

/** The note value `quarters` quarter notes long, when alphaTex writes it, plain or dotted. */
function valueOf(quarters: number): { value: number; dotted: boolean } | undefined {
  const plain = 4 / quarters;
  if (NOTE_VALUES.has(plain)) return { value: plain, dotted: false };
  const dotted = 4 / (quarters / 1.5);
  return NOTE_VALUES.has(dotted) ? { value: dotted, dotted: true } : undefined;
}

/** How many quarter notes a bar of `metre` lasts. */
const barQuarters = ({ beats, unit }: Metre) => (beats * 4) / unit;

/** One strum down a whole bar long; for a bar no note fills (5/4), a strum on its first beat and rests on the others. */
function oneStrum(metre: Metre): BarBeat[] {
  const whole = valueOf(barQuarters(metre));
  if (whole !== undefined) return [{ stroke: DOWN, ...whole }];
  return Array.from({ length: metre.beats }, (_, beat) => ({ stroke: beat === 0 ? DOWN : REST, value: metre.unit, dotted: false }));
}

/**
 * The beats of a bar of `metre` strummed as `strokes` say: each stroke a beat of the note value that divides the bar
 * into them (eighths for six strokes in 3/4); one strum down for strokes that don't divide it; one strum down a beat
 * without a pattern.
 *
 * @example
 * barOf(undefined, { beats: 3, unit: 4 }).length; // 3, each a quarter, down
 */
export function barOf(strokes: readonly Stroke[] | undefined, metre: Metre): BarBeat[] {
  if (strokes === undefined || strokes.length === 0) return Array.from({ length: metre.beats }, () => ({ stroke: DOWN, value: metre.unit, dotted: false }));
  const value = 4 / (barQuarters(metre) / strokes.length);
  if (!NOTE_VALUES.has(value)) return oneStrum(metre);
  return strokes.map((stroke) => ({ stroke, value, dotted: false }));
}
