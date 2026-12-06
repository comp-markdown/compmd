import type { CodeLines } from "@compmd/render";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HighlighterCore } from "@shikijs/core";
import { compilesWebAssembly, engineFor, highlightWith, shikiHighlight } from "./highlight.ts";
import { LANGUAGE_NAMES } from "./languages.ts";

/** The texts of `lines`' tokens. */
const texts = (lines: CodeLines | undefined) => (lines ?? []).flatMap((line) => line.map(({ text }) => text));
/** `lines` as the text they are of. */
const textOf = (lines: CodeLines | undefined) => (lines ?? []).map((line) => line.map(({ text }) => text).join("")).join("\n");

/** Shiki and a grammar load well under a second alone, but take many seconds while every package's tests run at once. */
const TEST = { timeout: 15_000 };

afterEach(() => {
  vi.restoreAllMocks();
});

describe("shikiHighlight", () => {
  it("gives a block's tokens, which are its text, in both themes' colours, loading Shiki once", TEST, async () => {
    const highlight = shikiHighlight();
    const [js, python] = await Promise.all([highlight("const a = 1;", "js"), highlight("print('hi')", "python")]);
    expect(texts(js)).toContain("const");
    expect(texts(python)).toContain("print");
    expect([textOf(js), textOf(python)]).toEqual(["const a = 1;", "print('hi')"]);
    const keyword = js?.[0]?.find(({ text }) => text === "const");
    expect(keyword?.color).toEqual({ light: expect.stringMatching(/^#/) as string, dark: expect.stringMatching(/^#/) as string });
    expect(keyword?.color?.light).not.toBe(keyword?.color?.dark);
  });

  it("gives a line of tokens for each line of the text, a blank line too", TEST, async () => {
    const lines = await shikiHighlight()("const a = 1;\n\nconst b = 2;", "js");
    expect(lines?.map((line) => line.map(({ text }) => text).join(""))).toEqual(["const a = 1;", "", "const b = 2;"]);
  });

  it("shows CompMD's syntax in Markdown, its frontmatter as YAML, and a definition's signature as YAML", TEST, async () => {
    const highlight = shikiHighlight();
    const markdown = '---\nheading: A\n---\n::: card {title="Setup" gap=m}\n- {{md.doc.heading}}\n::: /card';
    const definition = "params:\n  a: string\n---\n::: box {gap=s}\n{{a}}\n::: /box";
    const [md, compmd] = await Promise.all([highlight(markdown, "md"), highlight(definition, "compmd")]);
    expect(texts(md)).toEqual(expect.arrayContaining(["heading", "card", "gap", "{{md.doc.heading}}"]));
    expect(texts(compmd)).toEqual(expect.arrayContaining(["params", "box"]));
    expect([textOf(md), textOf(compmd)]).toEqual([markdown, definition]);
    // An interpolation in GitHub's colour of a constant.
    const interpolation = md?.flat().find(({ text }) => text === "{{md.doc.heading}}");
    expect(interpolation?.color).toEqual({ light: "#005CC5", dark: "#79B8FF" });
  });

  it("shows a function fence's name as a function's, its signature as YAML, and its body as CEL", TEST, async () => {
    const markdown = "```compmd function=depth\nparams:\n  level: number\nreturns: number\n---\nlevel * 2.0\n```";
    const md = await shikiHighlight()(markdown, "md");
    expect(textOf(md)).toBe(markdown);
    expect(texts(md)).toEqual(expect.arrayContaining(["depth", "params", "returns", "2.0"]));
    const tokens = md?.flat() ?? [];
    // In GitHub's colours of a function's name and of a number.
    expect(tokens.find(({ text }) => text === "depth")?.color).toEqual({ light: "#6F42C1", dark: "#B392F0" });
    expect(tokens.find(({ text }) => text === "2.0")?.color).toEqual({ light: "#005CC5", dark: "#79B8FF" });
  });

  it("gives none for a language it doesn't highlight, or for none", () => {
    const highlight = shikiHighlight();
    expect([highlight("DISPLAY 'HI'.", "cobol"), highlight("plain", "")]).toEqual([undefined, undefined]);
  });

  it("loads and gives every language it lists, with the JavaScript engine", { timeout: 30_000 }, async () => {
    const highlight = shikiHighlight();
    const given = await Promise.all(LANGUAGE_NAMES.map(async (name) => [name, await highlight("x = 1\ny", name)] as const));
    expect(given.filter(([, lines]) => textOf(lines) !== "x = 1\ny").map(([name]) => name)).toEqual([]);
  });
});

describe("the engine", () => {
  it("is Oniguruma when the highlighter may use it, the browser isn't Chromium's and the page compiles WebAssembly", async () => {
    const page = (chromium: boolean, compiles: boolean) => ({ chromium, compiles: () => Promise.resolve(compiles) });
    expect(
      await Promise.all([
        engineFor(true, page(false, true)),
        engineFor(true, page(true, true)),
        engineFor(true, page(false, false)),
        engineFor(false, page(false, true)),
      ]),
    ).toEqual(["oniguruma", "javascript", "javascript", "javascript"]);
  });

  it("is asked of the page with an empty module, which a policy without 'wasm-unsafe-eval' refuses", async () => {
    expect(await compilesWebAssembly()).toBe(true);
    vi.spyOn(WebAssembly, "compile").mockRejectedValue(new EvalError("Refused to compile WebAssembly"));
    expect(await compilesWebAssembly()).toBe(false);
  });

  it("gives Oniguruma's tokens as the JavaScript engine's, the same texts and colours", TEST, async () => {
    const code = "export async function load(url: string): Promise<number> {\n  return (await fetch(url)).status; // done\n}";
    const [oniguruma, javascript] = await Promise.all([shikiHighlight({ webAssembly: true })(code, "ts"), shikiHighlight()(code, "ts")]);
    expect(oniguruma).toEqual(javascript);
    expect(texts(oniguruma)).toContain("async");
  });
});

describe("highlightWith", () => {
  it("tokenizes each line whole, with no time limit, so the tokens don't depend on how fast the machine is", TEST, async () => {
    const asked: unknown[] = [];
    const shiki = {
      loadLanguage: () => Promise.resolve(),
      codeToTokensWithThemes: (_code: string, options: unknown) => {
        asked.push(options);
        return [];
      },
    };
    const highlight = highlightWith(() => Promise.resolve(shiki as unknown as HighlighterCore));
    await Promise.all([highlight("const a = 1;", "js"), highlight("Some text.", "md")]);
    expect(asked).toEqual(
      expect.arrayContaining([expect.objectContaining({ lang: "javascript", tokenizeTimeLimit: 0 }), expect.objectContaining({ lang: "compmd", tokenizeTimeLimit: 0 })]),
    );
    expect(asked).toHaveLength(2);
  });

  it("loads the grammar but tokenizes nothing for a block gone meanwhile", async () => {
    let tokenized = 0;
    let loadedGrammar: () => void = () => undefined;
    const grammar = new Promise<void>((resolve) => {
      loadedGrammar = resolve;
    });
    const shiki = {
      loadLanguage: () => grammar,
      codeToTokensWithThemes: () => {
        tokenized += 1;
        return [];
      },
    };
    const highlight = highlightWith(() => Promise.resolve(shiki as unknown as HighlighterCore));
    const gone = new AbortController();
    const asked = highlight("const a = 1;", "js", gone.signal);
    gone.abort();
    loadedGrammar();
    await expect(asked).rejects.toThrow("the block is gone");
    expect(tokenized).toBe(0);
    await highlight("const b = 2;", "js");
    expect(tokenized).toBe(1);
  });

  it("rejects when Shiki doesn't load, so the renderer keeps the block's text", async () => {
    const highlight = highlightWith((): Promise<HighlighterCore> => Promise.reject(new Error("offline")));
    await expect(highlight("const a = 1;", "js")).rejects.toThrow("offline");
  });
});
