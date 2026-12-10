// A song's bars as alphaTex (docs/music-playback.md, decision 4): one tab staff in a guitar's standard tuning, each
// strum its chord's frets with a brush down or up, an accent on each of its notes, at the song's tempo and metre.
import type { BarBeat, Metre } from "./bar-beats.ts";
import type { ChordSpan, SongBar } from "./song-bars.ts";

/** The instruments the sheet can sound on: General MIDI's acoustic grand piano and steel-string guitar. */
export type Sound = "piano" | "guitar";

/** Each sound's General MIDI program. */
const PROGRAMS: Readonly<Record<Sound, number>> = { piano: 0, guitar: 25 };

/** The tempo without `{tempo}`, in beats a minute (decision 6). */
export const DEFAULT_TEMPO = 100;

/** How many strings a guitar has: alphaTex numbers them from the highest, 1. */
const STRINGS = 6;

/**
 * A chord's frets from the nut, from the lowest string: `0` open, `-1` not played; `undefined` for a chord the sheet
 * has no voicing of, whose bar rests.
 */
export type FretsOf = (chord: string) => readonly number[] | undefined;

/** The tempo `{tempo}` gives, in beats a minute, or the default without one or for one that isn't a number. */
export function tempoOf(tempo: string | undefined): number {
  const beats = Number(tempo?.trim());
  return Number.isFinite(beats) && beats >= 20 && beats <= 400 ? beats : DEFAULT_TEMPO;
}

/** One beat of a chord played on `frets`: its notes strummed as the stroke says, or a rest. */
function beatTex({ stroke, value, dotted }: BarBeat, frets: readonly number[] | undefined): string {
  const notes = (frets ?? []).flatMap((fret, string) => (fret < 0 ? [] : [`${String(fret)}.${String(STRINGS - string)}${stroke.accent ? "{ac}" : ""}`]));
  const dot = dotted ? " d" : "";
  if (stroke.direction === "rest" || notes.length === 0) return `r.${String(value)}${dotted ? " {d}" : ""}`;
  return `(${notes.join(" ")}).${String(value)} {${stroke.direction === "down" ? "bd" : "bu"}${dot}}`;
}

/** A chord's beats, on its frets. */
const spanTex = ({ chord, beats }: ChordSpan, fretsOf: FretsOf) => beats.map((beat) => beatTex(beat, fretsOf(chord))).join(" ");

/**
 * `bars` as alphaTex in `metre` at `tempo`, played on `sound`, each chord on the frets `fretsOf` gives it.
 *
 * @example
 * songTex([[{ chord: "C", place, beats: [{ stroke: { direction: "down", accent: false }, value: 1, dotted: false }] }]], COMMON_TIME, 100, "guitar", () => [-1, 3, 2, 0, 1, 0]);
 * // "\tempo 100\n\ts (4 4)\n\instrument 25\n\tuning (E4 B3 G3 D3 A2 E2)\n.\n(3.5 2.4 0.3 1.2 0.1).1 {bd}"
 */
export function songTex(bars: readonly SongBar[], metre: Metre, tempo: number, sound: Sound, fretsOf: FretsOf): string {
  const head = `\\tempo ${String(tempo)}\n\\ts (${String(metre.beats)} ${String(metre.unit)})\n\\instrument ${String(PROGRAMS[sound])}\n\\tuning (E4 B3 G3 D3 A2 E2)\n.\n`;
  return head + bars.map((bar) => bar.map((span) => spanTex(span, fretsOf)).join(" ")).join(" | ");
}
