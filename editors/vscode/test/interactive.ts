// VS Code with the extension, against local builds, for trying it by hand (`cargo make vscode-interactive`): the same
// workspace as the check's, a profile of its own, `notes.comp.md` to open.
//
//   node test/interactive.ts <compmd-lsp> [VS Code's executable]

import { codeOf, runCode, workspace } from "./workspace.ts";

const [server, given] = process.argv.slice(2);
if (server === undefined) {
  console.error("usage: node test/interactive.ts <compmd-lsp> [VS Code's executable]");
  process.exit(2);
}

const { root, work } = workspace(server);
console.log(`VS Code on ${work}: open notes.comp.md. The title bar's preview button opens it in the browser.`);
runCode(codeOf(given), root, work, [], { stdio: "ignore" });
