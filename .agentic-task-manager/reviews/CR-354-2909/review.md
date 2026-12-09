+++
id = "01a24cbb-1f06-7538-9f5b-8d265bc92909"
number = 354
title = "Functions in expressions: the guides and the grammars"
status = "approved"
tasks = ["CMD-599"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T19:01:01Z
updated = 2026-12-06T19:43:24Z
+++

The guides and the editors' grammars for functions in expressions (spec §7.9, docs/expression-functions.md task 5).

**The Author's Guide**
- Chapter 4, *Functions of your own*: a function fence, what its header and body may hold, calling the document's own by name, and importing a file's after its namespace, with `as` and `"*"`. The example is `examples/functions/`: a newsletter that imports `garden-functions.comp.md` and defines `yearly`. Writing it showed the checker requires a formatting function in a body to take its language last (`md.currency(fee, "USD", "en-US")`), so the chapter says so.
- Chapter 8: "There is no matching by patterns" was wrong once `regex.*` joined the profile. It now has `matches` and the three `regex.` functions, each pattern a string literal in RE2.
- Chapter 24: a table of CEL's extensions, the function fence, `functions`, `as` and `export.functions` in imports, and the names a function can't take.

**The Developer's Guide**, chapter 20: what `hint_at`, `signature_at` and `definition_at` give for defined functions, and core's `md.` signature fences.

**compmd-grammars** (8b4e62d, not pushed):
- tree-sitter: a `function=` fence starts a `function_definition` (a new scanner token, `_function_start`), whose body is `function_body`, injected as CEL. The function's name is `@function`.
- `syntax/tokens.json`: a `function-name` token.
- TextMate: a `function-definition` rule sharing the signature part with `definition`, with a CEL body.
- lezer: `FunctionDefinition`, `FunctionName`, and `FunctionBody` parsed as CEL.
- Tests: two corpus cases, two shared cases (the body's CEL strings included), three lezer tests. The shared set, the tree-sitter tests, lezer's and the parse over this checkout's 317 documents pass.

The editor packages pin grammar v0.4.1, which has no `function_body`, so their query copies wait for a grammar release: CMD-603.

To check: the scanner's `info_word_starts`, and whether the guide's wording on namespaces and on a body seeing only its params reads right.
