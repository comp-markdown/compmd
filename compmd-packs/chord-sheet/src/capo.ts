// The chords to play with a capo, the song sounding as written: with the capo on fret N, every chord is played N
// semitones lower. As in ChordPro, `{key}` is the key the chords are written in and `{capo}` the fret they are written
// for, so the song sounds in its key raised by its capo. The easy capo is the one whose shapes are the most open chords.
import type { Song } from "./song.ts";
import { transposed } from "./song-transposition.ts";

/** The highest fret the reader can put the capo on. */
export const HIGHEST_CAPO = 7;

/** The chords played in the first position with open strings, as their shapes are named. */
const OPEN_CHORDS = new Set([
  ...["C", "C7", "Cmaj7", "Cadd9"],
  ...["A", "Am", "A7", "Am7", "Amaj7", "Asus2", "Asus4"],
  ...["G", "G7", "Gmaj7", "G6"],
  ...["E", "Em", "E7", "Em7", "Esus4"],
  ...["D", "Dm", "D7", "Dm7", "Dmaj7", "Dsus2", "Dsus4"],
]);

/** The fret the song's chords are written for: its `{capo}`, or 0. */
export function writtenCapo(song: Song): number {
  const capo = Number.parseInt(song.capo ?? "", 10);
  return Number.isInteger(capo) && capo > 0 ? capo : 0;
}

/**
 * `song`'s chords as played with the capo on fret `capo`, sounding as written: its chords and its key moved by the
 * difference between its own capo and `capo`, spelled by that key, and its capo `capo`.
 *
 * @example
 * withCapo(songOf("{key: A}\n[A]La [E]la"), 2); // [G]La [D]la, in G, with "Capo: 2"
 */
export function withCapo(song: Song, capo: number): Song {
  const moved: { -readonly [Field in keyof Song]: Song[Field] } = { ...transposed(song, writtenCapo(song) - capo) };
  delete moved.capo;
  return capo === 0 ? moved : { ...moved, capo: String(capo) };
}

/** The chord names of `song`, each time a line uses it. */
const chordsOf = (song: Song): string[] =>
  song.parts.flatMap((part) => part.lines.flatMap((line) => (line.type === "lyrics" ? line.runs.flatMap((run) => (run.chord === undefined ? [] : [run.chord])) : [])));

/** How many of `song`'s chords are open chords, a slash chord by its shape above the bass. */
const openCount = (song: Song): number => chordsOf(song).filter((chord) => OPEN_CHORDS.has(chord.split("/")[0] ?? chord)).length;

/**
 * The capo, from none to {@link HIGHEST_CAPO}, whose shapes for `song` are the most open chords; the lowest of those
 * that tie.
 *
 * @example
 * easyCapo(songOf("{key: Bb}\n[Bb]La [Eb]la [F]la")); // 1: A, D and E shapes
 */
export function easyCapo(song: Song): number {
  let best = 0;
  let bestCount = -1;
  for (let capo = 0; capo <= HIGHEST_CAPO; capo++) {
    const count = openCount(withCapo(song, capo));
    if (count > bestCount) [best, bestCount] = [capo, count];
  }
  return best;
}
