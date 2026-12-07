// Writes `src/piano.ts`, the pack's sound font: FluidR3_GM's acoustic grand piano in the MIDI.js format, from
// gleitz/midi-js-soundfonts at a pinned commit, checked against its hash, trimmed to one note in three (A0, C1, Eb1, …
// C8). The notes between are made from these when the reader presses play (`src/notes.ts`).
//
//   node scripts/piano.ts
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

const COMMIT = "044fab8e1456bfafc5776e86dfd6bb8697149aef";
const SOURCE = `https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/${COMMIT}/FluidR3_GM/acoustic_grand_piano-mp3.js`;
const SHA256 = "00eebe0214c12ff8f32c47c2f7ac92ef352800e868ab0f883b80854486ac4ca6";
const OUTPUT = join(import.meta.dirname, "../src/piano.ts");

/** Every MIDI.js note of `text`, in the file's order (A0 to C8), with its mp3 as base64. */
function notesOf(text: string): [string, string][] {
  return [...text.matchAll(/"([A-G]b?\d)":\s*"data:audio\/mp3;base64,([^"]+)"/g)].map(([, name, base64]) => [name ?? "", base64 ?? ""]);
}

const response = await fetch(SOURCE);
if (!response.ok) throw new Error(`${SOURCE}: HTTP ${String(response.status)}`);
const text = await response.text();
const hash = createHash("sha256").update(text).digest("hex");
if (hash !== SHA256) throw new Error(`${SOURCE} has changed: its SHA-256 is ${hash}, not ${SHA256}`);
const notes = notesOf(text);
if (notes.length !== 88) throw new Error(`${SOURCE} has ${String(notes.length)} notes, not a piano's 88`);
const kept = notes.filter((_, index) => index % 3 === 0);

await writeFile(
  OUTPUT,
  `// Written by \`scripts/piano.ts\`; don't edit. FluidR3_GM's acoustic grand piano (CC BY 3.0, THIRD-PARTY-NOTICES.md),
// one note in three, from ${SOURCE}.

/** Each note's mp3, as base64, by its name in abcjs's sound font (\`A0\`, \`C1\`, \`Eb1\` … \`C8\`). */
export const PIANO: Readonly<Record<string, string>> = {
${kept.map(([name, base64]) => `  ${name}: "${base64}",`).join("\n")}
};
`,
);
console.log(`Wrote ${OUTPUT}: ${String(kept.length)} notes, ${String(kept.reduce((total, [, base64]) => total + base64.length, 0))} characters of base64`);
