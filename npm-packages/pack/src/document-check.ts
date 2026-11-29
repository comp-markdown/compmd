// The pack's document processed as a host's processed document, at the end of `compmd-pack build`: so its
// definitions' examples run (spec §7.3), which a document that imports the pack never runs, and what they and the
// document report is found before the pack is published (docs/component-docs.md, decision 3).

import { readFileSync } from "node:fs";
import { initSync, process as processDocument, type Diagnostic } from "@compmd/processor";
import { loadApp } from "@compmd/vite";
import { pageConfig } from "./dev.ts";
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

/** `diagnostic` as a line of the build's output: where it is in the pack, its code and its message. */
const lineOf = ({ code, message, file, range }: Diagnostic, document: string): string =>
  `${file ?? document}:${String(range.start.line)}:${String(range.start.column)}: ${code} ${message}`;

/**
 * Processes `pack`'s document as the processed one, with the host its test page has: the pack as a folder pack, and the
 * packs installed beside it, which it may import. A components pack only; a library pack has no document.
 *
 * @example
 * const { errors } = await documentFindings(await readPack("compmd-packs/card"));
 * // ["index.comp.md:22:23: F014 unknown interpolation path `md.doc.missing`; …"]
 */
export async function documentFindings(pack: Pack): Promise<DocumentFindings> {
  if (pack.kind !== "components") return { errors: [], warnings: [] };
  // A pack the host can't load, or whose document is in error where it is imported, is that one error.
  const app = await loadApp(pack.dir, await pageConfig(pack), { analysis: false }).catch((error: unknown) => (error instanceof Error ? error : new Error(String(error))));
  if (app instanceof Error) return { errors: [app.message], warnings: [] };
  const own = app.packs.find((found) => found.folder === "./");
  loadProcessor();
  const { diagnostics } = processDocument({
    ...app.request,
    path: pack.document,
    files: own?.files ?? {},
    now: new Date(0).toISOString(),
  });
  const lines = (severity: Diagnostic["severity"]) => diagnostics.filter((diagnostic) => diagnostic.severity === severity).map((diagnostic) => lineOf(diagnostic, pack.document));
  return { errors: lines("error"), warnings: lines("warning") };
}
