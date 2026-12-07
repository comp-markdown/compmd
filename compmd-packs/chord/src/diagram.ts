// A voicing as svguitar draws it. svguitar numbers strings from the highest (1) and counts frets from the diagram's
// first, as chords-db does, so a voicing's frets carry over and its strings turn round.
import type { Barre, Chord, Finger } from "svguitar";
import { FRETS_SHOWN, type Voicing } from "./voicing.ts";

/** What svguitar draws for a voicing: the chord, the fret its diagram starts at, and how many frets it shows. */
export interface Diagram {
  readonly chord: Chord;
  readonly position: number;
  readonly frets: number;
}

/** Each barre of `voicing`: a fret one finger holds from the lowest string at it to the highest. */
function barresOf(voicing: Voicing, strings: number): Barre[] {
  return voicing.barres.flatMap((fret) => {
    const at = voicing.frets.flatMap((played, index) => (played === fret ? [index] : []));
    const lowest = at[0];
    const highest = at.at(-1);
    return lowest === undefined || highest === undefined || lowest === highest ? [] : [{ fromString: strings - lowest, toString: strings - highest, fret }];
  });
}

/**
 * `voicing` as svguitar draws it, titled `title`: a dot for each fretted string, its finger in it when known, a bar
 * for each barre, `o` over an open string and `x` over one not played.
 *
 * @example
 * diagramOf({ frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], baseFret: 1, barres: [] }, "C").chord.fingers[0]; // [6, "x"]
 */
export function diagramOf(voicing: Voicing, title: string): Diagram {
  const strings = voicing.frets.length;
  const barres = barresOf(voicing, strings);
  const underBarre = (string: number, fret: number) => barres.some((barre) => barre.fret === fret && string <= barre.fromString && string >= barre.toString);
  const fingers: Finger[] = voicing.frets.flatMap((fret, index): Finger[] => {
    const string = strings - index;
    if (fret < 0) return [[string, "x"]];
    if (fret === 0) return [[string, 0]];
    if (underBarre(string, fret)) return [];
    const finger = voicing.fingers?.[index] ?? 0;
    return [finger > 0 ? [string, fret, String(finger)] : [string, fret]];
  });
  return { chord: { fingers, barres, title }, position: voicing.baseFret, frets: Math.max(FRETS_SHOWN, ...voicing.frets) };
}
