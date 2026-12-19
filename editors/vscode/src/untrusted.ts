// A folder VS Code doesn't trust yet (Restricted Mode, settled with the maintainer, CMD-770): the language and its
// highlighting stay, the language server doesn't run on the folder's files, and the first CompMD document opened
// says why, with a button to VS Code's trust dialog. Trusting the folder starts the server.

import * as vscode from "vscode";

const MESSAGE =
  "CompMD: completion, diagnostics, the drawing and the preview are off until you trust this folder, since they run the language server on its files.";
const MANAGE_TRUST = "Manage Workspace Trust";

/**
 * Waits for the folder's trust: says why on the first CompMD document, open now or once one opens (not on every
 * Markdown file the extension also serves), and calls `start` once the writer trusts the folder.
 */
export function awaitTrust(context: vscode.ExtensionContext, start: () => Promise<void>): void {
  let told = false;
  const tell = async (document: vscode.TextDocument | undefined): Promise<void> => {
    if (told || document?.languageId !== "compmd") return;
    told = true;
    if ((await vscode.window.showInformationMessage(MESSAGE, MANAGE_TRUST)) === MANAGE_TRUST) {
      await vscode.commands.executeCommand("workbench.trust.manage");
    }
  };
  context.subscriptions.push(vscode.workspace.onDidOpenTextDocument(tell), vscode.workspace.onDidGrantWorkspaceTrust(start));
  void tell(vscode.workspace.textDocuments.find((document) => document.languageId === "compmd"));
}
