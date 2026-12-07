// A fingering as a writer gives it: a fret for each string from the lowest, `x` for one not played, `0` for an open
// one. One character each (`x32010`), or separated by spaces, commas or hyphens once a fret has two digits
// (`x 10 12 12 11 10`).
import { FRETS_SHOWN, type Instrument, STRINGS, type Voicing } from "./voicing.ts";

const SEPARATOR = /[\s,-]+/;

/** The fret `token` stands for: `-1` for `x`. */
function fretOf(token: string, fingering: string): number {
  if (/^[xX]$/.test(token)) return -1;
  if (!/^\d{1,2}$/.test(token)) throw new Error(`"${fingering}" isn't a fingering: "${token}" is neither a fret nor x`);
  return Number(token);
}

/**
 * `fingering` on `instrument`, its frets counted from the first fret it uses when they don't all fit the first
 * frets a diagram shows.
 *
 * @example
 * fingeringOf("x32010", "guitar"); // { frets: [-1, 3, 2, 0, 1, 0], baseFret: 1, barres: [] }
 * fingeringOf("x 10 12 12 11 10", "guitar"); // { frets: [-1, 1, 3, 3, 2, 1], baseFret: 10, barres: [] }
 * @throws Error when a token is neither a fret nor `x`, or there isn't one for each string.
 */
export function fingeringOf(fingering: string, instrument: Instrument): Voicing {
  const text = fingering.trim();
  const tokens = SEPARATOR.test(text) ? text.split(SEPARATOR) : (text.match(/./gu) ?? []);
  const frets = tokens.map((token) => fretOf(token, text));
  const strings = STRINGS[instrument];
  if (frets.length !== strings) throw new Error(`"${text}" has ${String(frets.length)} frets: a ${instrument}'s fingering has one for each of its ${String(strings)} strings, from the lowest`);
  const fretted = frets.filter((fret) => fret > 0);
  const highest = Math.max(0, ...fretted);
  if (highest <= FRETS_SHOWN) return { frets, baseFret: 1, barres: [] };
  const baseFret = Math.min(...fretted);
  return { frets: frets.map((fret) => (fret > 0 ? fret - baseFret + 1 : fret)), baseFret, barres: [] };
}
