+++
id = "01a2408a-8d03-733f-bed0-90d915d759a9"
number = 315
title = "Grammars clang 19 compiles to WebAssembly within Zed’s runner"
status = "approved"
tasks = ["CMD-546"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-04T10:12:31Z
updated = 2026-12-04T10:13:32Z
+++

The tree-sitter grammars, compiled to WebAssembly by clang 19 within Zed's runner.

Zed's extension registry builds grammars with wasi-sdk 24's clang 19 on a runner of 8 GB, and clang was killed compiling `compmd`'s parser: it needed 9 to 10 GB for each of the two large grammars. Their lexer, `ts_lex`, was about 31,000 lines: a string param's `string_content` read on through `&`, and tree-sitter merged its lexer states with tree-sitter-markdown's HTML entity names (`&amp;`).

In `comp-markdown/compmd-grammars` (submodule, 84ab5ee..3ce3194, released as v0.4.1):
- `tree-sitter/common/params.js`: a string's `&` is a `string_content` of its own, and `string_content` stops at it. `ts_lex` is 8,943 lines in `compmd` and 10,313 in `compmd-inline`; clang 19 needs 1.0 and 1.25 GB on CI's Linux runner.
- A corpus case: `&amp;` and `&` in a string are its text.
- `tree-sitter/scripts/wasm-budget.js` and a CI step: each grammar compiled as Zed's builder does, with wasi-sdk 24 (its archive's SHA-256 checked), within 3 GB. It fails on v0.4.0's parsers (9.0 and 10.1 GB) and passes on these.
- The tree-sitter README, *The lexer's size*.

Here: the Zed extension, and the held Helix and Neovim upstream entries, at v0.4.1; the submodule at v0.4.1. `zed-compmd` is at b4873ad, and the Zed submission's submodule moved to it.

Checked: the corpus, the bindings, the shared test set, the 300 spec and conformance documents, `cargo make zed-check` and `cargo make neovim-check`; grammars CI passed.
