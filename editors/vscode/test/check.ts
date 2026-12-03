// The extension in a real VS Code, against local builds (`cargo make vscode-check`): VS Code started on a temporary
// workspace (`workspace.ts`), and `in-vscode.cjs` run inside it. It opens a VS Code window for a few seconds.
//
//   node test/check.ts <compmd-lsp> [VS Code's executable]

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { codeOf, extension, runCode, workspace } from "./workspace.ts";

const [server, given] = process.argv.slice(2);
if (server === undefined) {
  console.error("usage: node test/check.ts <compmd-lsp> [VS Code's executable]");
  process.exit(2);
}

const { root, work } = workspace(server);
// VS Code's own log is long and says nothing of the check: the check's result is in `result.json`.
runCode(codeOf(given), root, work, [`--extensionTestsPath=${join(extension, "test", "in-vscode.cjs")}`], { stdio: "ignore", timeout: 120_000 });
const result = join(work, "result.json");
const { passed, failed } = (existsSync(result) ? JSON.parse(readFileSync(result, "utf8")) : { failed: "VS Code ran no check: no result.json" }) as { passed?: string; failed?: string };
if (passed !== undefined) console.log(`✓ ${passed}`);
else {
  console.error(`✗ ${failed ?? "no result"}`);
  process.exitCode = 1;
}
