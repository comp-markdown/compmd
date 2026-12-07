// Writes src/voicings.ts: chords-db's guitar and ukulele voicings filed by each chord's shape (src/chord-shape.ts), so
// a frame looks a chord up without reading chords-db's 4,000 names first, with only what a diagram draws (no MIDI
// notes). Run it after a new chords-db: `node scripts/voicings.ts`.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import guitar from "@tombatossals/chords-db/lib/guitar.json" with { type: "json" };
import ukulele from "@tombatossals/chords-db/lib/ukulele.json" with { type: "json" };
import { parsed, shapeOf } from "../src/chord-shape.ts";
import type { Voicing } from "../src/voicing.ts";

interface ChordBookFile {
  readonly chords: Readonly<Record<string, readonly { key: string; suffix: string; positions: readonly (Voicing & { midi?: number[] })[] }[]>>;
}

/** A chords-db suffix as a chord symbol's descriptor: `minor` is `m`, `/E` stays `/E`, read over its own key. */
const DESCRIPTORS: Readonly<Record<string, string>> = { major: "", minor: "m", alt: "7alt" };

/** `file`'s voicings by shape, the first chord of a shape kept; a suffix chord-symbol can't read is left out. */
function filed(file: ChordBookFile): Record<string, Voicing[]> {
  const voicings: Record<string, Voicing[]> = {};
  for (const chords of Object.values(file.chords)) {
    for (const { key, suffix, positions } of chords) {
      const chord = parsed(`${key}${DESCRIPTORS[suffix] ?? suffix}`);
      const shape = chord && shapeOf(chord);
      if (shape === undefined || shape in voicings) continue;
      voicings[shape] = positions.map(({ frets, fingers, baseFret, barres }) => (fingers === undefined ? { frets, baseFret, barres } : { frets, fingers, baseFret, barres }));
    }
  }
  return voicings;
}

const out = new URL("../src/voicings.ts", import.meta.url);
writeFileSync(
  out,
  `// Written by scripts/voicings.ts from @tombatossals/chords-db 0.5.1 (MIT): don't edit.\nimport type { Instrument, Voicing } from "./voicing.ts";\n\n/** chords-db's voicings of each chord on each instrument, by the chord's shape (src/chord-shape.ts), the most usual first. */\nexport const VOICINGS: Readonly<Record<Instrument, Readonly<Record<string, readonly Voicing[]>>>> = ${JSON.stringify({ guitar: filed(guitar), ukulele: filed(ukulele) })};\n`,
);
console.log(`wrote ${fileURLToPath(out)}`);
