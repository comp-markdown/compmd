+++
id = "01a23af5-b94e-71aa-9a86-c7c6355671c6"
number = 307
title = "Hover and completion for CEL’s operators and literals, from a syntax catalog"
status = "approved"
tasks = ["CMD-486"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T08:11:52Z
updated = 2026-12-03T09:17:46Z
+++

Done as part of this task: 8a51f9b here, plus compmd-grammars cfec1d5, which still needs pushing before this repo's push.

**Shared in `syntax/`**
- `patterns.js` gets `cel` (number, string, bytes, operator). TextMate's CEL rules, tree-sitter's `cel` grammar and Lezer's tokenizer all read it now, instead of each writing its own regexes.
- `celString`, the pattern a param's expression end skips over, now takes triple-quoted strings too.
- Lezer still scans quoted literals itself, so a string missing its closing quote while it is typed is still a string. The shared test below checks it against the same forms.
- `tokens.json` gets `cel-number`, `cel-string`, `cel-bytes`, `cel-bool` and `cel-null`, with each grammar's names for them (`semantic: null`, so the language server's legend doesn't change).
- TextMate's scopes and Lezer's tags for these now come from `tokens.json`.

**Gaps the shared test found, now fixed**
- TextMate didn't colour `.5`, triple-quoted, raw or bytes strings.
- Neither tree-sitter's `cel` grammar nor Lezer's parser read the optional syntax the spec has (§8.2): `a.?b`, `a[?i]`, `[?x]`, `{?"k": v}`. Both read it now, with tests.
- The tree-sitter runner of the shared set never parsed CEL at all. It does now, so the spec's examples and the conformance set are parsed into their expressions.
- That surfaced one conformance case: `||` inside a table cell is written `\|\|`. All three grammars now read it as `||`, since the processor un-escapes the cell's pipes before reading CEL.

**The test from the catalog**
- `tests/cases/cel-catalog.json` in compmd-grammars is written from `compmd::syntax`. Each literal form must be one token of its kind in every grammar, and each example must parse.
- `crates/processor/tests/grammar_cases.rs` fails when the file is no longer the catalog's. `cargo test -p compmd --test grammar_cases -- --ignored` writes it again.
- An unknown literal kind panics until it is given a token.

**Checked**
- tree-sitter's, Lezer's and TextMate's own tests.
- The shared set: 135/135 spans in tree-sitter and Lezer, 139/139 in TextMate.
- `parse` over the spec and conformance set: 300/300 documents.
- This repo's semantic token tests, the grammar case test, and clippy.

**Left for the next grammars release:** Zed's and Helix's copies of the CEL query pin the released grammar. They get the `.?` and `[?` tokens when they move to the next release; a query naming them now wouldn't load.
