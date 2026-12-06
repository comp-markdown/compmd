// What the check and the interactive session share: VS Code's executable, and a temporary workspace with the Mermaid
// pack, a document that uses it, and the local server, VS Code started on it with the extension from this folder, a
// profile and an extensions folder of its own.

import { spawnSync, type SpawnSyncOptions } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/** The extension's folder, `editors/vscode/`. */
export const extension = join(import.meta.dirname, "..");

/** VS Code's executable where macOS installs it, when none is given. */
const MAC_CODE = "/Applications/Visual Studio Code.app/Contents/MacOS/Code";

/** `given`, or VS Code where macOS installs it; exits saying how to name it when there is neither. */
export function codeOf(given: string | undefined): string {
  const code = given ?? MAC_CODE;
  if (!existsSync(code)) {
    console.error(`No VS Code at ${code}: name its executable, \`cargo make vscode-check <path>\``);
    process.exit(2);
  }
  return code;
}

/**
 * A sample document: a heading, a list, a container, a table not aligned, a Mermaid block of the Mermaid pack, and a
 * function.
 */
const DOCUMENT =
  '---\nmd:\n  import:\n    - from: "@comp-markdown/mermaid@0"\n      names: [mermaid]\n---\n\n# Harbour notes\n\n- tides\n- boats\n\n::: card {title="Steps"}\nThe flow:\n::: /card\n\n| Name | Tide |\n|---|---|\n| Low water | 06:10 |\n\n```mermaid\ngraph LR\n  A --> B\n```\n\n```compmd function=depth\nparams:\n  level: number\nreturns: number\n---\nlevel * 2.0\n```\n';

/** A temporary folder holding a workspace (`work`) with the Mermaid pack, `notes.comp.md`, and `server` as compmd-lsp. */
export function workspace(server: string): { root: string; work: string } {
  const root = mkdtempSync(join(tmpdir(), "compmd-vscode-"));
  const work = join(root, "work");
  mkdirSync(join(work, ".vscode"), { recursive: true });
  symlinkSync(join(extension, "..", "..", "compmd-packs", "mermaid"), join(work, "mermaid"));
  writeFileSync(join(work, "compmd.config.json"), JSON.stringify({ packs: { "./mermaid": {} } }));
  writeFileSync(join(work, ".vscode", "settings.json"), JSON.stringify({ "compmd.server.path": resolve(server) }));
  writeFileSync(join(work, "notes.comp.md"), DOCUMENT);
  return { root, work };
}

/** Runs `code` on `work` with the extension from this folder, a profile in `root`, and `extra` arguments. */
export function runCode(code: string, root: string, work: string, extra: string[], options: SpawnSyncOptions): void {
  spawnSync(
    code,
    [
      `--extensionDevelopmentPath=${extension}`,
      `--user-data-dir=${join(root, "user")}`,
      `--extensions-dir=${join(root, "extensions")}`,
      "--disable-workspace-trust",
      "--skip-welcome",
      "--skip-release-notes",
      ...extra,
      work,
    ],
    options,
  );
}
