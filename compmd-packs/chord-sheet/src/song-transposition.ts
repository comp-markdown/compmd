// A song with its chords moved: by `transpose`, the key with them, or to a capo's shapes, the key kept.
import type { Song } from "./song.ts";
import { isFlatKey, transposeChord, transposeKey } from "./transposition.ts";

/**
 * `song` with every chord moved `semitones`, spelled with flats when `flats` says so, or as each chord was written
 * when it is `undefined`; nothing else changes.
 */
export function withChordsMoved(song: Song, semitones: number, flats: boolean | undefined): Song {
  if (semitones === 0) return song;
  return {
    ...song,
    parts: song.parts.map((part) => ({
      ...part,
      lines: part.lines.map((line) => (line.type === "lyrics" ? { ...line, runs: line.runs.map((run) => (run.chord === undefined ? run : { ...run, chord: transposeChord(run.chord, semitones, flats) })) } : line)),
    })),
  };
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
  const moved = withChordsMoved(song, semitones, key === undefined ? undefined : isFlatKey(key));
  return key === undefined ? moved : { ...moved, key };
}
