+++
id = "01a22a21-c1cc-758d-83cb-fa3b483d70e4"
number = 230
title = "CEL in the Lezer grammar"
status = "approved"
tasks = ["CMD-487"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-30T01:46:25Z
updated = 2026-11-30T01:47:06Z
+++

CEL in `@compmd/lezer`, in compmd-grammars `ceaea10` (pointed to by `5bb44a4` here; nothing pushed). The Lezer tests pass (101), and the shared set: 121 of 121 spans with their tokens' tags, 289 of 289 documents parsed with both grammars agreeing.

- **Ported**: the CEL parser written for `lezer-compmd` and never pushed there (`cel-tokens.ts`, `cel-parser.ts`, `cel-parse.ts` and their tests, the nodes, the README), applied three-way onto the grammar as it is now.
- **Merged by hand**: `component-parts.ts`: an expression param keeps its parentheses as its own `ParamExpressionMark`s (the shared `expression-paren` token) and holds the CEL nodes of the text between them, so the parentheses aren't CEL's too; `highlighting.ts`: the CEL nodes' tags among the grammar's own, as the tree-sitter `cel` grammar captures them (CEL has no shared tokens: `tokens.json` calls it its own language); `index.ts`: both sides' exports.
- **The README's limit gone**: an expression param's end is found past CEL's literals in every form (triple-quoted, raw, bytes) with the tokenizer's own `literalAt`, so a `)` in one no longer ends it; a test for each form.
- The parser's test of an expression param now expects the param's own parentheses; a test that no `CelParen` is there.

Nothing else of `lezer-compmd` was left: every file of its `main` is in `lezer/`.

To check: whether CEL's `?` and `:` should be tagged as the conditional's keyword (tree-sitter's `@keyword.conditional.ternary`) rather than punctuation, and `md` as a built-in variable (its `@variable.builtin`); left as the parser had them.
