// CompMD in VS Code (editor-support.md, decision 6): the language `compmd` with its TextMate grammar (the package's
// `contributes`), the language server's client for CompMD and Markdown files, the preview in the browser from the
// editor's title bar, each rendered block highlighted by its pack's own grammar, merged into the server's semantic
// tokens, and the document drawn in place by the server's plan (editor-rendering.md). In a folder VS Code doesn't
// trust yet, only the language and its highlighting, until the writer trusts it (`untrusted.ts`).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as vscode from "vscode";
import { LanguageClient, type LanguageClientOptions, type ServerOptions } from "vscode-languageclient/node";
import { BlockGrammars, type Block } from "./block-grammars.ts";
import { drawingFeature } from "./drawing/capability.ts";
import type { Decoration } from "./drawing/decorations.ts";
import { Renderer } from "./drawing/renderer.ts";
import { decode, encode, withBlocks, type Token } from "./semantic-tokens.ts";
import { serverCommand } from "./server-command.ts";
import { awaitTrust } from "./untrusted.ts";

/** The server's command that opens a document's preview in the browser. */
const PREVIEW = "compmd.preview";

let client: LanguageClient | undefined;
let renderer: Renderer | undefined;

/** The document's rendered blocks, as the server gives them; none when it can't say. */
async function blocksOf(document: vscode.TextDocument): Promise<Block[]> {
  if (client === undefined) return [];
  return client.sendRequest<Block[]>("compmd/blocks", { textDocument: { uri: document.uri.toString() } }).catch(() => []);
}

/**
 * What the extension gives other extensions, and its check: a document's rendered blocks, as the server gives them,
 * their tokens from their packs' grammars, and what its editors show of the drawing.
 */
export interface CompmdApi {
  blocks(document: vscode.TextDocument): Promise<Block[]>;
  blockTokens(document: vscode.TextDocument): Promise<Token[]>;
  drawn(document: vscode.TextDocument): readonly Decoration[];
}

/** The renderer's own setting (editor-rendering.md, decision 8): hide and replace text by CSS. */
const hidingOn = (): boolean => vscode.workspace.getConfiguration("compmd").get("render.vscodeHiding", true);

export async function activate(context: vscode.ExtensionContext): Promise<CompmdApi> {
  const grammars = new BlockGrammars(new Uint8Array(readFileSync(join(context.extensionPath, "dist", "onig.wasm"))).buffer);
  /** The document's blocks that have a grammar, and their tokens by it. */
  const blockTokensOf = async (document: vscode.TextDocument): Promise<[Block[], Token[]]> => {
    const legend = client?.initializeResult?.capabilities.semanticTokensProvider?.legend.tokenTypes ?? [];
    const blocks = (await blocksOf(document)).filter((block) => block.textmate !== undefined);
    const lines = document.getText().split(/\r?\n/);
    return [blocks, (await Promise.all(blocks.map((block) => grammars.tokens(block, lines, legend)))).flat()];
  };
  context.subscriptions.push(
    // The primitives are declared as the client starts: a change to hiding starts it again.
    vscode.workspace.onDidChangeConfiguration(async (event) => {
      if (event.affectsConfiguration("compmd.render.vscodeHiding")) {
        await client?.restart();
        renderer?.refresh();
      }
    }),
    vscode.commands.registerCommand("compmd.openPreview", async () => {
      const document = vscode.window.activeTextEditor?.document;
      if ((document?.languageId !== "compmd" && document?.languageId !== "markdown") || client === undefined) return;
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
  const start = (): Promise<void> => startServer(context, blockTokensOf);
  if (vscode.workspace.isTrusted) await start();
  else awaitTrust(context, start);
  return {
    blocks: blocksOf,
    blockTokens: async (document) => (await blockTokensOf(document))[1],
    drawn: (document) => renderer?.shownIn(document) ?? [],
  };
}

/** The language server's client, started on a trusted folder's files, and the drawing it gives. */
async function startServer(context: vscode.ExtensionContext, blockTokensOf: (document: vscode.TextDocument) => Promise<[Block[], Token[]]>): Promise<void> {
  const command = serverCommand(vscode.workspace.getConfiguration("compmd").get("server.path", ""), context.extensionPath, process.platform);
  const server: ServerOptions = { command, args: ["--stdio"] };
  const options: LanguageClientOptions = {
    // Markdown files too: the server reads each as the spec does (editor-rendering.md, decision 13).
    documentSelector: [{ language: "compmd" }, { language: "markdown" }],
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
  client.registerFeature(drawingFeature(hidingOn));
  const drawing = new Renderer(client);
  renderer = drawing;
  client.onRequest("compmd/drawing/refresh", () => {
    drawing.refresh();
    return null;
  });
  context.subscriptions.push(drawing);
  await client.start();
  drawing.refresh();
}

export async function deactivate(): Promise<void> {
  await client?.stop();
}
