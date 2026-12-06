// Runs inside VS Code (its `--extensionTestsPath`), on the workspace `check.ts` sets up: a document of the language
// `compmd`, its grammar's scopes, the server's semantic tokens with a Mermaid block's tokens from the Mermaid pack's own
// grammar, the preview's command, and the drawing's decorations. CommonJS, as VS Code requires a test runner.

const assert = require("node:assert/strict");
const path = require("node:path");
const vscode = require("vscode");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** `data`, LSP's encoding, as tokens at their places. */
function decode(data) {
  const tokens = [];
  let line = 0;
  let character = 0;
  for (let i = 0; i + 4 < data.length; i += 5) {
    line += data[i];
    character = data[i] === 0 ? character + data[i + 1] : data[i + 1];
    tokens.push({ line, character, length: data[i + 2], type: data[i + 3] });
  }
  return tokens;
}

/** What `ask` gives once `ready` says it is ready, within 30 s. */
async function eventually(ask, ready, what) {
  for (let tries = 0; tries < 60; tries++) {
    const answer = await ask();
    if (ready(answer)) return answer;
    await sleep(500);
  }
  throw new Error(`${what}: not within 30 s`);
}

/** Runs `check` and writes what it found to `result.json` in the workspace, for `check.ts`: VS Code's own log is long. */
exports.run = async () => {
  const folder = vscode.workspace.workspaceFolders[0].uri.fsPath;
  const write = (result) => require("node:fs").writeFileSync(path.join(folder, "result.json"), JSON.stringify(result));
  try {
    write({ passed: await check(folder) });
  } catch (error) {
    write({ failed: error instanceof Error ? error.stack ?? error.message : String(error) });
    throw error;
  }
};

async function check(folder) {
  const document = await vscode.workspace.openTextDocument(path.join(folder, "notes.comp.md"));
  await vscode.window.showTextDocument(document);
  assert.equal(document.languageId, "compmd", "a .comp.md file is CompMD");

  const extension = vscode.extensions.getExtension("comp-markdown.compmd");
  await extension.activate();
  const commands = await vscode.commands.getCommands(true);
  assert.ok(commands.includes("compmd.openPreview"), "the preview's command");

  const legend = await eventually(
    () => vscode.commands.executeCommand("vscode.provideDocumentSemanticTokensLegend", document.uri),
    (answer) => answer !== undefined && answer.tokenTypes.length > 0,
    "the server's legend",
  );
  const lines = document.getText().split("\n");
  const at = (text) => {
    const line = lines.findIndex((line) => line.includes(text));
    return { line, character: lines[line].indexOf(text) };
  };
  const graph = at("graph LR");
  const card = at("card");
  const blocks = await eventually(
    () => extension.exports.blocks(document),
    (blocks) => blocks.length > 0,
    "the server's rendered blocks",
  );
  assert.match(blocks[0].textmate ?? "", /mermaid\.tmLanguage\.json$/, `the Mermaid block's grammar, in ${JSON.stringify(blocks)}`);
  const blockTokens = await extension.exports.blockTokens(document);
  assert.ok(blockTokens.some((token) => token.line === graph.line), `the Mermaid block's tokens by its grammar: ${JSON.stringify(blockTokens)}`);
  const tokens = await eventually(
    async () => decode((await vscode.commands.executeCommand("vscode.provideDocumentSemanticTokens", document.uri))?.data ?? []),
    (tokens) => tokens.some((token) => token.line === graph.line),
    "the Mermaid block's tokens",
  );
  const typeAt = ({ line, character }) => legend.tokenTypes[tokens.find((token) => token.line === line && token.character === character)?.type];
  assert.equal(typeAt(card), "type", "the server's token for a component's name");
  assert.equal(typeAt(graph), "keyword", "the Mermaid pack's grammar's token for `graph`");
  assert.equal(typeAt(at("depth")), "function", "the server's token for a function's name");

  // The drawing: the cursor on the first line, so nothing below gives way.
  const heading = at("# Harbour").line;
  const bullet = at("- tides").line;
  const inside = at("The flow:").line;
  const drawn = await eventually(
    () => extension.exports.drawn(document),
    (decorations) => decorations.some((decoration) => decoration.kind === "text" && decoration.at.line === inside),
    "the drawing",
  );
  const on = (kind, line) => drawn.filter((decoration) => decoration.kind === kind && (decoration.at ?? decoration.range.start).line === line);
  assert.ok(on("hidden", heading).length > 0 && on("text", heading).length > 0, `the heading's #s hidden and its glyph drawn: ${JSON.stringify(drawn)}`);
  assert.ok(on("styled", heading).some((decoration) => decoration.style === "compmd.heading.1"), "the heading in its style");
  assert.ok(on("text", bullet).some((decoration) => decoration.style === "compmd.bullet.1"), "the bullet drawn as its glyph");
  assert.ok(on("text", inside).some((decoration) => decoration.at.character === 0 && decoration.style === "compmd.container.border"), "the container's gutter before its line");
  // `Name` padded to `Low water`'s width: the spaces the extension draws as no-break spaces, which keep their width.
  const header = at("| Name").line;
  assert.ok(on("text", header).some((decoration) => /^ {3,}$/.test(decoration.text)), `the table's header cell padded: ${JSON.stringify(on("text", header))}`);
  return "the language, the server's semantic tokens, a Mermaid block by its pack's grammar, the preview's command, the drawing";
}
