// Moves chord names and a key by semitones. A chord's root and its bass (`/B`) move; what follows the root, its
// quality (`m7`, `sus4`, `maj9`), stays. Notes are spelled with flats in a flat key (F, B♭, …, D minor, G minor, …)
// and with sharps otherwise; without a key, as the chord itself was spelled.

const SHARPS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLATS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const NATURALS: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** The keys spelled with flats that have none in their name. */
const FLAT_KEYS = new Set(["F", "Dm", "Gm", "Cm", "Fm"]);

/** A chord name: its root, what follows it, and its bass after a `/`. */
const CHORD = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/;

/** The pitch class of a note, 0 for C. */
const pitchOf = (letter: string, accidental: string): number => ((NATURALS[letter] ?? 0) + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0) + 12) % 12;

/** The note `semitones` above the pitch class `pitch`, spelled with flats or sharps. */
const noteAt = (pitch: number, semitones: number, flats: boolean): string => (flats ? FLATS : SHARPS)[(((pitch + semitones) % 12) + 12) % 12] ?? "C";

/** Whether `key` (`Bb`, `F`, `Dm`, `F#m`) is spelled with flats. */
export const isFlatKey = (key: string): boolean => FLAT_KEYS.has(key) || /^[A-G]b/.test(key);

/**
 * The chord `name` moved `semitones` (up when positive), spelled with flats when `flats` says so, or as `name` was
 * when it is `undefined`. A name that isn't a chord (`N.C.`, a riff's label) is kept as written.
 *
 * @example
 * transposeChord("Am7", 2, undefined); // "Bm7"
 * transposeChord("G/B", 3, true); // "Bb/D"
 */
export function transposeChord(name: string, semitones: number, flats: boolean | undefined): string {
  const match = CHORD.exec(name);
  if (semitones === 0 || match === null) return name;
  const [, letter = "C", accidental = "", quality = "", bassLetter, bassAccidental = ""] = match;
  const spelled = flats ?? accidental === "b";
  const root = noteAt(pitchOf(letter, accidental), semitones, spelled);
  return bassLetter === undefined ? `${root}${quality}` : `${root}${quality}/${noteAt(pitchOf(bassLetter, bassAccidental), semitones, spelled)}`;
}

/** The major keys and the minor keys by their tonic's pitch class, as they are usually written. */
const MAJOR_KEYS = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const MINOR_KEYS = ["Cm", "C#m", "Dm", "Ebm", "Em", "Fm", "F#m", "Gm", "G#m", "Am", "Bbm", "Bm"];

/**
 * The key `key` moved `semitones`, as it is usually written (`Bb`, not `A#`); a key that isn't a note, with `m` for a
 * minor one, is kept as written.
 *
 * @example
 * transposeKey("G", 3); // "Bb"
 * transposeKey("Em", 2); // "F#m"
 */
export function transposeKey(key: string, semitones: number): string {
  const match = /^([A-G])([#b]?)(m?)$/.exec(key.trim());
  if (match === null) return key;
  const [, letter = "C", accidental = "", minor = ""] = match;
  const pitch = (((pitchOf(letter, accidental) + semitones) % 12) + 12) % 12;
  return (minor === "m" ? MINOR_KEYS : MAJOR_KEYS)[pitch] ?? key;
}
