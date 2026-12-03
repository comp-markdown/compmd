import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BlockGrammars } from "./block-grammars.ts";

const require = createRequire(import.meta.url);
const wasm = readFileSync(require.resolve("vscode-oniguruma/release/onig.wasm"));
/** The Mermaid pack's own grammar, as a real pack ships one. */
const MERMAID = join(import.meta.dirname, "..", "..", "..", "compmd-packs", "mermaid", "grammars", "mermaid.tmLanguage.json");
const LEGEND = ["type", "property", "keyword", "string", "comment", "operator", "variable", "number"];

describe("BlockGrammars", () => {
  const grammars = new BlockGrammars(new Uint8Array(wasm).buffer);
  const lines = ["Text.", "", "```mermaid", "graph LR", "  A --> B", "```"];
  const block = { textmate: MERMAID, range: { start: { line: 3, character: 0 }, end: { line: 4, character: 9 } } };

  it("tokenizes a block's lines with its pack's grammar, each token at its place in the document", async () => {
    const tokens = await grammars.tokens(block, lines, LEGEND);
    expect(tokens.length).toBeGreaterThan(0);
    expect(tokens.every((token) => token.line >= 3 && token.line <= 4)).toBe(true);
    const graph = tokens.find((token) => token.line === 3 && token.character === 0);
    expect(graph && lines[3].slice(graph.character, graph.character + graph.length)).toBe("graph");
    expect(graph?.type).toBe(LEGEND.indexOf("keyword"));
  });

  it("gives no tokens for a block without a grammar, or one that can't be read", async () => {
    expect(await grammars.tokens({ range: block.range }, lines, LEGEND)).toEqual([]);
    expect(await grammars.tokens({ ...block, textmate: "/nowhere/grammar.json" }, lines, LEGEND)).toEqual([]);
  });
});
