// The pack's document processed as a host's processed document, at the end of `compmd-pack build`: so its
// definitions' examples run (spec §7.3), which a document that imports the pack never runs, and what they and the
// document report is found before the pack is published (docs/component-docs.md, decision 3).

import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, matchesGlob } from "node:path";
import { initSync, process as processDocument, type Diagnostic } from "@compmd/processor";
import { loadApp } from "@compmd/vite";
import { pageConfig, READ } from "./dev.ts";
import type { Pack } from "./pack.ts";

/** What processing a pack's document reports: its errors, which stop the build, and its warnings. */
export interface DocumentFindings {
  errors: string[];
  warnings: string[];
}

let loaded = false;

function loadProcessor(): void {
  if (loaded) return;
  initSync({ module: readFileSync(new URL(import.meta.resolve("@compmd/processor/compmd_wasm_bg.wasm"))) });
  loaded = true;
}

/**
 * What a reader of the published pack in `dir` has for a document of it to read (spec §8.6): each of the `published`
 * files that is a document or a data file, by its path in the pack. All of them, not what a document's frontmatter
 * names, since a demo's examples are documents of their own, each with its own imports and data.
 */
async function readerFiles(dir: string, published: readonly string[]): Promise<Record<string, string>> {
  const texts = await Promise.all(published.filter((path) => matchesGlob(path, READ)).map(async (path) => [path, await readFile(join(dir, ...path.split("/")), "utf8")] as const));
  return Object.fromEntries(texts);
}

/**
 * What processing reports that the reader settles, not the pack: data from another site, disallowed until the reader
 * allows its origin (F028, spec §8.6), as it is here, where nobody is asked.
 */
const READER_DECIDES = new Set(["F028"]);

/** `diagnostic` as a line of the build's output: where it is in the pack, its code and its message. */
const lineOf = ({ code, message, file, range }: Diagnostic, document: string): string =>
  `${file ?? document}:${String(range.start.line)}:${String(range.start.column)}: ${code} ${message}`;

/**
 * Processes `pack`'s document, or another document of the pack (its demo) with the files the pack publishes, as the
 * processed one, with the host its test page has: the pack as a folder pack, and the packs installed beside it, which
 * it may import. A components pack only; a library pack has no document.
 *
 * @example
 * const { errors } = await documentFindings(await readPack("compmd-packs/card"));
 * // ["index.comp.md:22:23: F014 unknown interpolation path `md.doc.missing`; …"]
 */
export async function documentFindings(pack: Pack, other?: { path: string; published: readonly string[] }): Promise<DocumentFindings> {
  if (pack.kind !== "components") return { errors: [], warnings: [] };
  // A pack the host can't load, or whose document is in error where it is imported, is that one error.
  const app = await loadApp(pack.dir, await pageConfig(pack), { analysis: false }).catch((error: unknown) => (error instanceof Error ? error : new Error(String(error))));
  if (app instanceof Error) return { errors: [app.message], warnings: [] };
  const own = app.packs.find((found) => found.folder === "./");
  loadProcessor();
  const document = other?.path ?? pack.document;
  const { diagnostics } = processDocument({
    ...app.request,
    path: document,
    files: { ...(own?.files ?? {}), ...(other === undefined ? {} : await readerFiles(pack.dir, other.published)) },
    now: new Date(0).toISOString(),
  });
  const lines = (severity: Diagnostic["severity"]) =>
    diagnostics.filter((diagnostic) => diagnostic.severity === severity && !READER_DECIDES.has(diagnostic.code)).map((diagnostic) => lineOf(diagnostic, document));
  return { errors: lines("error"), warnings: lines("warning") };
}
