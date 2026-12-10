// A chord as alphaTab plays it (docs/music-playback.md, decision 3): one beat of a tab staff, a whole note strummed
// down (`{bd}`), low string to high, each string's fret counted from the nut, at 100 beats a minute (decision 6).
import { type Instrument, type Voicing } from "./voicing.ts";

/** The instruments the chord can sound on: General MIDI's acoustic grand piano and steel-string guitar. */
export type Sound = "piano" | "guitar";

/** Each sound's General MIDI program. */
const PROGRAMS: Readonly<Record<Sound, number>> = { piano: 0, guitar: 25 };

/** The chord's tempo, in quarter notes a minute: a chord gives none. */
export const TEMPO = 100;

/** Each instrument's open strings, from the lowest, as MIDI keys: standard tuning, and a ukulele's G C E A, its G high. */
export const TUNINGS: Readonly<Record<Instrument, readonly number[]>> = { guitar: [40, 45, 50, 55, 59, 64], ukulele: [67, 60, 64, 69] };

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

/** `key`'s name as alphaTex writes a tuning (`E2`, `C#4`). */
const noteName = (key: number) => `${NOTE_NAMES[key % 12] ?? "C"}${String(Math.floor(key / 12) - 1)}`;

/** Each string's fret from the nut, from the lowest: `0` open, `-1` not played. */
function fretsFromNut({ frets, baseFret }: Voicing): number[] {
  return frets.map((fret) => (fret > 0 ? fret + baseFret - 1 : fret));
}

/**
 * The key each string of `voicing` sounds, from the lowest, `undefined` for one not played: what alphaTab's MIDI
 * plays for it, so a note the synth reports names its strings.
 */
export function pitchesOf(voicing: Voicing, instrument: Instrument): (number | undefined)[] {
  const tuning = TUNINGS[instrument];
  return fretsFromNut(voicing).map((fret, string) => {
    const open = tuning[string];
    return fret < 0 || open === undefined ? undefined : open + fret;
  });
}

/**
 * `voicing` on `instrument` as alphaTex: the tuning and the sound, then one whole-note beat of every string played,
 * strummed down. alphaTex numbers strings from the highest, 1.
 *
 * @example
 * strumOf({ frets: [-1, 3, 2, 0, 1, 0], baseFret: 1, barres: [] }, "guitar", "guitar");
 * // "\tempo 100\n\instrument 25\n\tuning (E4 B3 G3 D3 A2 E2)\n.\n(3.5 2.4 0.3 1.2 0.1).1 {bd}"
 */
export function strumOf(voicing: Voicing, instrument: Instrument, sound: Sound): string {
  const tuning = TUNINGS[instrument];
  const strings = tuning.length;
  const notes = fretsFromNut(voicing).flatMap((fret, string) => (fret < 0 ? [] : [`${String(fret)}.${String(strings - string)}`]));
  const highestFirst = [...tuning].reverse().map(noteName).join(" ");
  return `\\tempo ${String(TEMPO)}\n\\instrument ${String(PROGRAMS[sound])}\n\\tuning (${highestFirst})\n.\n(${notes.join(" ")}).1 {bd}`;
}
