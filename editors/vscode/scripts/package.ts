// Packages the extension for one platform, with that platform's `compmd-lsp` in it (`server/`), as a `.vsix` the
// Marketplace and Open VSX take per platform (editor-support.md, decision 9).
//
//   node scripts/package.ts <target> <compmd-lsp binary>
//
// <target> is VS Code's: darwin-arm64, darwin-x64, linux-arm64, linux-x64, win32-arm64, win32-x64. Run the build first.

import { chmodSync, copyFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { binaryName } from "../src/server-command.ts";

const TARGETS = ["darwin-arm64", "darwin-x64", "linux-arm64", "linux-x64", "win32-arm64", "win32-x64"];
const [target, binary] = process.argv.slice(2);
if (target === undefined || !TARGETS.includes(target) || binary === undefined) {
  console.error(`usage: node scripts/package.ts <${TARGETS.join("|")}> <compmd-lsp binary>`);
  process.exit(2);
}

const root = join(import.meta.dirname, "..");
const server = join(root, "server");
rmSync(server, { recursive: true, force: true });
mkdirSync(server);
const shipped = join(server, binaryName(target.split("-")[0]));
copyFileSync(binary, shipped);
chmodSync(shipped, 0o755);
// vsce at a pinned version, fetched for the packaging alone: it brings a large tree the workspace doesn't need.
execFileSync("pnpm", ["dlx", "@vscode/vsce@4.1.0", "package", "--target", target, "--no-dependencies"], { cwd: root, stdio: "inherit" });
