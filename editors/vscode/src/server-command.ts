// Which `compmd-lsp` the extension runs: the writer's setting, else the binary the extension ships for its platform
// (`server/`, put there when it is packaged for one), else `compmd-lsp` on the `PATH`.

import { existsSync } from "node:fs";
import { join } from "node:path";

/** The server's binary's name on `platform` (Node's `process.platform`). */
export const binaryName = (platform: string): string => (platform === "win32" ? "compmd-lsp.exe" : "compmd-lsp");

/** The command to run: `setting` when it names one, the shipped binary in `extensionPath` when there is one, else the `PATH`'s. */
export function serverCommand(setting: string, extensionPath: string, platform: string, exists: (path: string) => boolean = existsSync): string {
  if (setting.trim() !== "") return setting.trim();
  const shipped = join(extensionPath, "server", binaryName(platform));
  return exists(shipped) ? shipped : "compmd-lsp";
}
