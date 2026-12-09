+++
id = "01a21a86-a3d3-71dd-94e3-6acc8f387f21"
number = 173
title = "CodeMirror’s grammar in compmd-grammars, on the shared syntax and tests"
status = "approved"
tasks = ["CMD-437"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T01:02:41Z
updated = 2026-11-27T01:10:19Z
+++

`@compmd/lezer` moved into `compmd-grammars` as `lezer/` (option (a)), on the shared syntax, tokens and tests. Most of the change is in the submodule, so its files are here whole; its commits, not pushed:

- `72af835` the move, by `git subtree add` from a checkout in `grammars/lezer-compmd`, so its three commits are kept;
- `9f11aac` the integration (`git -C grammars/compmd-grammars show 9f11aac` for the diff).

## What to look at

- **`syntax/tokens.json`:** a `lezer` tag per token, the `@lezer/highlight` tag for its tree-sitter capture (`param-bare` is `special(string)`, `math` stays `monospace`, as Lezer has no math tag).
- **`lezer/generate.js` and `src/syntax.ts`:** the package is published on its own, so it carries a generated copy of `tokens.json`'s tags and `patterns.js`; `pnpm test` fails when it is out of date, as tree-sitter's committed parsers are checked.
- **`src/highlighting.ts`:** `NODE_TOKENS`, each node's token; its tag comes from the table. Nodes with no token keep the grammar's own tags.
- **What the shared test set found**, and the grammar now reads as tree-sitter does (it was 96 of 121 spans, now 121):
  - the `=` and a breakpoint's `:` are `ParamOperator`; a string's escapes `ParamEscape`; an expression's parentheses `ParamExpressionMark`; a shorthand's `.`/`#` and name are spans of their own;
  - an interpolation's path excludes the white space around it, and tabs are allowed (the shared pattern);
  - frontmatter in TOML (`+++`) as well, and its `md` key, `FrontmatterKey`;
  - a param list that isn't closed is `ParamInvalid` to the line's end, the line keeping its form (spec §5), not malformed;
  - **component definitions and signature fences** (`src/definition.ts`): the info string in the param syntax, the component's name as a name, the signature, the `---` line, and the body parsed again as CompMD (`cx.elt(tree, at)`); not inside a list item or a quote (README's limits).
- **`syntax/patterns.js` reused** for a name, the line forms, a bare value, an escape, an inline component's start, an interpolation and the frontmatter's key.
- **`tests/lezer.js`**, the shared cases on Lezer; **`tests/parse.js`** also checks that both grammars mark the same lines malformed: 274 of 274 documents.
- **CI** runs the Lezer grammar's lint and tests and builds it before the shared tests.
- READMEs: compmd's and compmd-grammars' name it in `lezer/`; `lezer/README.md` says what it shares and its development from the root; `editor-support.md` decision 10.

## Checks

`pnpm test` in compmd-grammars: tree-sitter's corpus and bindings, the Lezer grammar's 63 tests, the shared set on both grammars (121 of 121 each); `pnpm --dir lezer lint`; `parse.js` on this checkout. compmd's `cargo make ci` isn't affected (two docs files).

## Left for your go

Pushing compmd-grammars (`de9d584` onward), then the submodule pointer here; archiving `comp-markdown/lezer-compmd` and deleting the checkout `grammars/lezer-compmd/` (untracked).
