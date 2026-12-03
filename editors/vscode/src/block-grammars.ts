// A rendered block highlighted by its pack's own TextMate grammar (content-languages.md, decisions 4 and 7): each
// grammar loaded once from the file the server names, the block's lines tokenized with it, each token typed by the
// legend's nearest type. A grammar is data, and runs here as any grammar the writer installs runs in VS Code.

import { readFile } from "node:fs/promises";
import oniguruma from "vscode-oniguruma";
import textmate from "vscode-textmate";
import type { Token } from "./semantic-tokens.ts";
import { tokenTypeOf } from "./token-types.ts";

/** A rendered block, as the server's `compmd/blocks` gives it: its grammar, and where its text is (lines from 0). */
export interface Block {
  textmate?: string;
  range: { start: { line: number; character: number }; end: { line: number; character: number } };
}

/** The grammars of the packs' blocks, each loaded once by its file. */
export class BlockGrammars {
  readonly #registry: textmate.Registry;
  readonly #grammars = new Map<string, Promise<textmate.IGrammar | null>>();

  /** Grammars tokenized with Oniguruma, from `onigWasm`, the bytes of `vscode-oniguruma`'s `onig.wasm`. */
  constructor(onigWasm: ArrayBuffer) {
    const onigLib = oniguruma.loadWASM(onigWasm).then(() => ({
      createOnigScanner: (sources: string[]) => new oniguruma.OnigScanner(sources),
      createOnigString: (text: string) => new oniguruma.OnigString(text),
    }));
    // A pack's grammar is loaded by its file; the languages it embeds aren't loaded, and stay plain.
    this.#registry = new textmate.Registry({ onigLib, loadGrammar: () => Promise.resolve(null) });
  }

  /** The grammar in the file at `path`, loaded the first time it is asked for; null when it can't be read. */
  grammar(path: string): Promise<textmate.IGrammar | null> {
    let loaded = this.#grammars.get(path);
    if (loaded === undefined) {
      loaded = readFile(path, "utf8")
        .then((text) => this.#registry.addGrammar(textmate.parseRawGrammar(text, path)))
        .catch(() => null);
      this.#grammars.set(path, loaded);
    }
    return loaded;
  }

  /** The tokens of `block`'s text in `lines` (the document's lines), by its grammar and `legend`; none without one. */
  async tokens(block: Block, lines: readonly string[], legend: readonly string[]): Promise<Token[]> {
    const grammar = block.textmate === undefined ? null : await this.grammar(block.textmate);
    if (grammar === null) return [];
    const tokens: Token[] = [];
    let state = textmate.INITIAL;
    const { start, end } = block.range;
    for (let line = start.line; line <= end.line; line++) {
      const whole = lines[line] ?? "";
      const from = line === start.line ? start.character : 0;
      const to = line === end.line ? end.character : whole.length;
      const result = grammar.tokenizeLine(whole.slice(from, to), state);
      state = result.ruleStack;
      for (const token of result.tokens) {
        const type = tokenTypeOf(token.scopes, legend);
        const length = Math.min(token.endIndex, to - from) - token.startIndex;
        if (type !== undefined && length > 0) tokens.push({ line, character: from + token.startIndex, length, type, modifiers: 0 });
      }
    }
    return tokens;
  }
}
