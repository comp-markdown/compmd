// A new version of the pack index's format, started empty (docs/pack-index.md, decision 8): its root in
// `compmd-index/site/v<N>/`, with the page a person sees there and both lists with no items, which the index's Pages
// workflow publishes until its builder writes them.
//
//   node tools/pack-index/init-version.ts 2    # cargo make init-compmd-index 2

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Where the index's published files are, in its submodule. */
export const SITE = "compmd-index/site";

/** One file of a version's root: its name there and its text. */
export interface RootFile {
  name: string;
  text: string;
}

/**
 * The format version `argument` names: a whole number from 1.
 *
 * @throws Error when it isn't one, saying what it was.
 * @example
 * formatVersion("2"); // 2
 */
export function formatVersion(argument: string | undefined): number {
  if (argument === undefined || !/^[1-9]\d*$/.test(argument)) {
    throw new Error(`The index's format version is a whole number from 1, as in \`cargo make init-compmd-index 2\`; got ${argument === undefined ? "none" : `\`${argument}\``}.`);
  }
  return Number(argument);
}

/**
 * The files of version `format`'s root, as a new index has them: the page, and both lists with no items.
 *
 * @param generated When the lists were written, an RFC 3339 time.
 */
export function rootFiles(format: number, generated: string): RootFile[] {
  return [
    { name: "index.html", text: rootPage(format) },
    { name: "packs.json", text: `${JSON.stringify({ format, generated, packs: [] })}\n` },
    { name: "names.json", text: `${JSON.stringify({ format, names: {} })}\n` },
  ];
}

/** The page a person who opens version `format`'s root sees: what it is, and links to its files and the format. */
export function rootPage(format: number): string {
  const title = `The CompMD pack index, format ${String(format)}`;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <meta name="description" content="The files of the CompMD pack index in format ${String(format)}, for tools." />
    <style>
      :root { color-scheme: light dark; font: 17px/1.55 system-ui, sans-serif; }
      body { max-width: 40rem; margin: 3rem auto; padding: 0 1rem; }
      code { font-size: 0.9em; }
    </style>
  </head>
  <body>
    <h1>${title}</h1>
    <p>
      This is the root of the <a href="../">CompMD pack index</a> in format ${String(format)}, which tools read:
      <a href="packs.json"><code>packs.json</code></a>, every listed pack, <a href="names.json"><code>names.json</code></a>, each component name to the packs that give it, and an entry for each version under <code>packs/</code>.
    </p>
    <p>The format is section 6 of <a href="https://compmd.dev/spec/#registry-6-the-pack-index"><em>CompMD packs on a registry</em></a>, a companion of the spec.</p>
  </body>
</html>
`;
}

/**
 * Writes version `format`'s root under `site`, whole or not at all.
 *
 * @returns The paths written.
 * @throws Error when any of its files is there already, naming them: what is there is the builder's, or an earlier
 *   start's, and is never written over.
 */
export function initVersion(site: string, format: number, generated: string): string[] {
  const root = join(site, `v${String(format)}`);
  const files = rootFiles(format, generated).map((file) => ({ path: join(root, file.name), text: file.text }));
  const there = files.filter((file) => existsSync(file.path)).map((file) => file.path);
  if (there.length > 0) throw new Error(`The index's format ${String(format)} is started already: ${there.join(", ")} ${there.length === 1 ? "is" : "are"} there.`);
  mkdirSync(root, { recursive: true });
  for (const file of files) writeFileSync(file.path, file.text);
  return files.map((file) => file.path);
}

if (import.meta.main) {
  try {
    const written = initVersion(join(import.meta.dirname, "../..", SITE), formatVersion(process.argv[2]), new Date().toISOString());
    console.log(`Wrote ${written.join(", ")}. Commit them in compmd-index; its Pages workflow publishes them.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
