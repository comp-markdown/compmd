// The pack's grammars of the wireframe language (`compmd.languages`), on every example of LANGUAGE.md and the demo:
// the TextMate grammar as VS Code tokenizes it, and the tree-sitter grammar's WebAssembly with its highlights query.

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { loadWASM, OnigScanner, OnigString } from "vscode-oniguruma";
import { INITIAL, Registry, type IGrammar } from "vscode-textmate";
import { Language, Parser, Query } from "web-tree-sitter";

const pack = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, pack), "utf8");

/** The text of every ```` ```wireframe ```` block of `markdown`. */
function wireframes(markdown: string): string[] {
  return [...markdown.matchAll(/^```wireframe[^\n]*\n([\s\S]*?)^```$/gm)].map(([, source = ""]) => source);
}

const EXAMPLES = [...wireframes(read("LANGUAGE.md")), ...wireframes(read("demo.comp.md"))];

/** Every kind of line and argument, once. */
const KINDS = '# a comment\nwindow "Settings \\"A\\"":\n  col 30%:\n    progress value=2 max=3 label="Step"\n    image width=0-100 type=password\n    tab "General" active\n';

async function textmate(): Promise<IGrammar> {
  const require = createRequire(import.meta.url);
  await loadWASM(readFileSync(require.resolve("vscode-oniguruma/release/onig.wasm")).buffer);
  const registry = new Registry({
    onigLib: Promise.resolve({ createOnigScanner: (patterns) => new OnigScanner(patterns), createOnigString: (text) => new OnigString(text) }),
    loadGrammar: () => Promise.resolve(JSON.parse(read("grammars/wireframe.tmLanguage.json")) as never),
  });
  const grammar = await registry.loadGrammar("source.wireframe");
  if (!grammar) throw new Error("no grammar");
  return grammar;
}

/** Each token of `source` with its innermost scope, by the TextMate grammar. */
function scopes(grammar: IGrammar, source: string): [text: string, scope: string][] {
  let stack = INITIAL;
  return source.split("\n").flatMap((line) => {
    const { tokens, ruleStack } = grammar.tokenizeLine(line, stack);
    stack = ruleStack;
    return tokens.map(({ startIndex, endIndex, scopes }): [string, string] => [line.slice(startIndex, endIndex), scopes.at(-1) ?? ""]);
  });
}

describe("the TextMate grammar", () => {
  it("gives each kind of line and argument its scope", async () => {
    const tokens = scopes(await textmate(), KINDS);
    const scope = (text: string) => tokens.find(([written]) => written === text)?.[1];
    expect(scope("# a comment".slice(1))).toBe("comment.line.number-sign.wireframe");
    expect(scope("window")).toBe("entity.name.tag.wireframe");
    expect(scope('\\"')).toBe("constant.character.escape.wireframe");
    expect(scope("30%")).toBe("constant.numeric.wireframe");
    expect(scope("value")).toBe("entity.other.attribute-name.wireframe");
    expect(scope("0-100")).toBe("constant.numeric.range.wireframe");
    expect(scope("password")).toBe("string.unquoted.wireframe");
    expect(scope("active")).toBe("constant.language.flag.wireframe");
    expect(scope(":")).toBe("punctuation.separator.children.wireframe");
  });

  it("names the part on every line of the examples", async () => {
    const grammar = await textmate();
    expect(EXAMPLES.length).toBeGreaterThan(3);
    for (const example of EXAMPLES) {
      for (const line of example.split("\n").filter((line) => line.trim() !== "" && !line.trim().startsWith("#"))) {
        const [first] = scopes(grammar, line.trimStart());
        expect(first?.[1], line).toBe("entity.name.tag.wireframe");
      }
    }
  });
});

describe("the tree-sitter grammar", async () => {
  await Parser.init();
  const language = await Language.load(new URL("grammars/tree-sitter-wireframe.wasm", pack).pathname);
  const parser = new Parser();
  parser.setLanguage(language);
  const query = new Query(language, read("grammars/tree-sitter-wireframe/queries/highlights.scm"));
  const captured = (source: string) => {
    const tree = parser.parse(source);
    if (!tree) throw new Error("no tree");
    return { tree, captures: query.captures(tree.rootNode).map(({ name, node }) => [node.text, name] as const) };
  };

  it("captures each kind of line and argument", () => {
    const { captures } = captured(KINDS);
    const capture = (text: string) => captures.find(([written]) => written === text)?.[1];
    expect(capture("# a comment")).toBe("comment");
    expect(capture("window")).toBe("tag");
    expect(capture('"Settings \\"A\\""')).toBe("string");
    expect(capture("30%")).toBe("number");
    expect(capture("value")).toBe("attribute");
    expect(capture("0-100")).toBe("number");
    expect(capture("password")).toBe("string.special");
    expect(capture("active")).toBe("constant");
  });

  it("reads every example without an error, each part's name a tag", () => {
    for (const example of EXAMPLES) {
      const { tree, captures } = captured(example);
      expect(tree.rootNode.hasError, example).toBe(false);
      const tags = captures.filter(([, name]) => name === "tag").length;
      const parts = example.split("\n").filter((line) => line.trim() !== "" && !line.trim().startsWith("#")).length;
      expect(tags, example).toBe(parts);
    }
  });
});
