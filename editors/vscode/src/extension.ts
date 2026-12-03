// CompMD in VS Code (editor-support.md, decision 6): the language `compmd` with its TextMate grammar (the package's
// `contributes`), the language server's client, the preview in the browser from the editor's title bar, and each
// rendered block highlighted by its pack's own grammar, merged into the server's semantic tokens.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as vscode from "vscode";
import { LanguageClient, type LanguageClientOptions, type ServerOptions } from "vscode-languageclient/node";
import { BlockGrammars, type Block } from "./block-grammars.ts";
import { decode, encode, withBlocks, type Token } from "./semantic-tokens.ts";
import { serverCommand } from "./server-command.ts";

/** The server's command that opens a document's preview in the browser. */
const PREVIEW = "compmd.preview";

let client: LanguageClient | undefined;

/** The document's rendered blocks, as the server gives them; none when it can't say. */
async function blocksOf(document: vscode.TextDocument): Promise<Block[]> {
  if (client === undefined) return [];
  return client.sendRequest<Block[]>("compmd/blocks", { textDocument: { uri: document.uri.toString() } }).catch(() => []);
}

/**
 * What the extension gives other extensions, and its check: a document's rendered blocks, as the server gives them,
 * and their tokens from their packs' grammars.
 */
export interface CompmdApi {
  blocks(document: vscode.TextDocument): Promise<Block[]>;
  blockTokens(document: vscode.TextDocument): Promise<Token[]>;
}

export async function activate(context: vscode.ExtensionContext): Promise<CompmdApi> {
  const grammars = new BlockGrammars(new Uint8Array(readFileSync(join(context.extensionPath, "dist", "onig.wasm"))).buffer);
  const command = serverCommand(vscode.workspace.getConfiguration("compmd").get("server.path", ""), context.extensionPath, process.platform);
  const server: ServerOptions = { command, args: ["--stdio"] };
  /** The document's blocks that have a grammar, and their tokens by it. */
  const blockTokensOf = async (document: vscode.TextDocument): Promise<[Block[], Token[]]> => {
    const legend = client?.initializeResult?.capabilities.semanticTokensProvider?.legend.tokenTypes ?? [];
    const blocks = (await blocksOf(document)).filter((block) => block.textmate !== undefined);
    const lines = document.getText().split(/\r?\n/);
    return [blocks, (await Promise.all(blocks.map((block) => grammars.tokens(block, lines, legend)))).flat()];
  };
  const options: LanguageClientOptions = {
    documentSelector: [{ language: "compmd" }],
    synchronize: { configurationSection: "compmd" },
    middleware: {
      // The server's tokens, with each rendered block's from its pack's grammar in their place.
      provideDocumentSemanticTokens: async (document, token, next) => {
        const tokens = await next(document, token);
        const [blocks, blockTokens] = await blockTokensOf(document);
        if (tokens == null || blocks.length === 0) return tokens;
        const merged = withBlocks(decode(tokens.data), blocks.map((block) => ({ start: block.range.start.line, end: block.range.end.line })), blockTokens);
        return new vscode.SemanticTokens(encode(merged), tokens.resultId);
      },
    },
  };
  client = new LanguageClient("compmd", "CompMD", server, options);
  context.subscriptions.push(
    vscode.commands.registerCommand("compmd.openPreview", async () => {
      const document = vscode.window.activeTextEditor?.document;
      if (document?.languageId !== "compmd" || client === undefined) return;
      await client.sendRequest("workspace/executeCommand", { command: PREVIEW, arguments: [document.uri.toString()] });
    }),
    // An extraction's new name, renamed at once: the server gives the document and the name's place.
    vscode.commands.registerCommand("compmd.renameAt", async (uri: string, position: { line: number; character: number }) => {
      const editor = await vscode.window.showTextDocument(vscode.Uri.parse(uri));
      const at = new vscode.Position(position.line, position.character);
      editor.selection = new vscode.Selection(at, at);
      await vscode.commands.executeCommand("editor.action.rename");
    }),
  );
  await client.start();
  return { blocks: blocksOf, blockTokens: async (document) => (await blockTokensOf(document))[1] };
}

export async function deactivate(): Promise<void> {
  await client?.stop();
}
