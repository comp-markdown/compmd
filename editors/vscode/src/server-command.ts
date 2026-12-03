// Which `compmd-lsp` the extension runs: the writer's setting, else the binary the extension ships for its platform
// (`server/`, put there when it is packaged for one), else `compmd-lsp` on the `PATH`.

import { chmodSync, existsSync } from "node:fs";
import { join } from "node:path";

/** The server's binary's name on `platform` (Node's `process.platform`). */
export const binaryName = (platform: string): string => (platform === "win32" ? "compmd-lsp.exe" : "compmd-lsp");

/**
 * The command to run: `setting` when it names one, the shipped binary in `extensionPath` when there is one, else the
 * `PATH`'s. A shipped binary is made executable first: a `.vsix` keeps no file's executable bit.
 */
export function serverCommand(
  setting: string,
  extensionPath: string,
  platform: string,
  exists: (path: string) => boolean = existsSync,
  makeExecutable: (path: string) => void = (path) => chmodSync(path, 0o755),
): string {
  if (setting.trim() !== "") return setting.trim();
  const shipped = join(extensionPath, "server", binaryName(platform));
  if (!exists(shipped)) return "compmd-lsp";
  if (platform !== "win32") makeExecutable(shipped);
  return shipped;
}
