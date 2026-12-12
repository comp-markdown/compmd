// The VS Code extension ships its language server (docs/releases.md, decision 11): `compmdLsp` in its `package.json`
// names the `compmd-lsp` release it is packaged with. It is the language server's own version, so a release of the
// implementation can't leave the extension on an older server: the commit that moves `crates/lsp`'s version moves the
// pin too, and the extension's release follows the implementation's (RELEASING.md).

import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The extension's manifest and the language server's, relative to the repository. */
export const EXTENSION_MANIFEST = "editors/vscode/package.json";
export const SERVER_MANIFEST = "crates/lsp/Cargo.toml";

/** The package's own `version = "…"`, the first at a line's start in `Cargo.toml`. */
const CARGO_VERSION = /^version\s*=\s*"([^"]+)"/m;

/**
 * What is wrong with the extension's pinned server `pinned` against the language server's version `current`: nothing,
 * or the message that says what to do.
 *
 * @example
 * serverPinError("0.16.1", "0.17.0"); // "editors/vscode/package.json pins compmd-lsp 0.16.1, but crates/lsp/Cargo.toml is 0.17.0: …"
 */
export function serverPinError(pinned: string | undefined, current: string | undefined): string | undefined {
  if (pinned === undefined) return `${EXTENSION_MANIFEST} has no compmdLsp`;
  if (current === undefined) return `${SERVER_MANIFEST} has no version`;
  if (pinned === current) return undefined;
  return `${EXTENSION_MANIFEST} pins compmd-lsp ${pinned}, but ${SERVER_MANIFEST} is ${current}: set compmdLsp to ${current} and the extension's version to its next, and release the extension once ${current} is out (RELEASING.md, *The VS Code extension*)`;
}

/** `cargo make editor-versions`, which `ci` runs: fails when the extension's pinned server isn't the current one. */
export function checkServerPin(root: string): number {
  const manifest = JSON.parse(readFileSync(join(root, EXTENSION_MANIFEST), "utf8")) as { compmdLsp?: string };
  const current = CARGO_VERSION.exec(readFileSync(join(root, SERVER_MANIFEST), "utf8"))?.[1];
  const problem = serverPinError(manifest.compmdLsp, current);
  if (problem !== undefined) console.error(problem);
  return problem === undefined ? 0 : 1;
}

if (import.meta.main) process.exitCode = checkServerPin(join(import.meta.dirname, "../.."));
