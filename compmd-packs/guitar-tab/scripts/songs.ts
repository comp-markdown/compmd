// Writes the demo's Guitar Pro file, `songs/greensleeves.gp`: the first phrase of Greensleeves (traditional), written
// here in alphaTex and saved as Guitar Pro 7 by alphaTab, so the pack ships no one else's file.
//
//   node scripts/songs.ts
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { exporter, importer, Settings } from "@coderline/alphatab";

/** The first phrase, in A minor and 3/4, on the top four strings: `fret.string.duration`, `{d}` dotted. */
export const GREENSLEEVES = String.raw`\title "Greensleeves"
\subtitle "Traditional, the first phrase"
\tempo 90
.
\ts 3 4
r.2 2.3.4 |
1.2.2 3.2.4 |
0.1.4{d} 1.1.8 0.1.4 |
3.2.2 0.2.4 |
0.3.4{d} 2.3.8 0.2.4 |
1.2.2 2.3.4 |
2.3.4{d} 1.3.8 2.3.4 |
0.2.2 1.3.4 |
2.4.2 2.3.4`;

const OUTPUT = join(import.meta.dirname, "../songs/greensleeves.gp");

const settings = new Settings();
const reader = new importer.AlphaTexImporter();
reader.initFromString(GREENSLEEVES, settings);
const bytes = new exporter.Gp7Exporter().export(reader.readScore(), settings);
await writeFile(OUTPUT, bytes);
console.log(`Wrote ${OUTPUT}: ${String(bytes.length)} bytes`);
