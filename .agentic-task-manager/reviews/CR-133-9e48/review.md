+++
id = "01a21140-7998-75b9-b1c6-f7d16a7d9e48"
number = 133
title = "A tree-sitter grammar"
status = "approved"
tasks = ["CMD-20"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T05:49:27Z
updated = 2026-11-25T05:55:19Z
+++

CompMD's tree-sitter grammar, as `docs/editor-support.md` decisions 2, 3 and 10 say, in `comp-markdown/compmd-grammars` (de9d584, the submodule `grammars/compmd-grammars/`; not pushed yet). The files here are those I wrote; each grammar's generated `src/parser.c`, `grammar.json` and `node-types.json` are left out.

**What's in it**
- `syntax/`: the shared pieces (`patterns.js`), the token names with each grammar's capture, scope and semantic type (`tokens.json`), and the injection table (`injections.json`), from which `tree-sitter/scripts/injections.js` writes both grammars' `injections.scm`.
- `tree-sitter/`: three grammars. `compmd` extends tree-sitter-markdown's block grammar: component lines, a container as a block on the scanner's stack (it ends at its closer or where its list item or quote ends, so a closer inside a list item it holds is a stray closer, F032), component definitions split into signature, `---` and body, signature fences as a signature alone, the frontmatter's `md` key (YAML and TOML). `compmd_inline` extends the inline grammar: inline components (after white space or punctuation only, rule 4), interpolation, wiki links, math by Pandoc's rule. `cel` is CEL, injected into expressions.
- Queries: `highlights.scm` with `tokens.json`'s captures, generated `injections.scm`, `folds.scm`, `textobjects.scm`.
- Bindings for npm and crates.io, for all three grammars; tree-sitter-markdown's MIT notice in `THIRD-PARTY-NOTICES.md`.
- `tests/`: the shared test set (`cases/`, spans and their tokens), checked on the tree-sitter grammar by highlighting as an editor does (`tests/tree-sitter/highlighter.js`, with the table's injections); and `parse.js`, every spec example and conformance input of a compmd checkout.
- CI: generated files committed, the corpora, the bindings, the shared set, and the parse check against compmd at `tests/compmd-version` (v0.11.0).

**Where it goes past the design's text** (decision 3 is corrected in `docs/editor-support.md`)
- Both scanners are copied, not only the block one: the inline grammar needs look-ahead tokens of its own (`:` of an inline component, `{{`, math's `$`, a param list's `{`).
- A param list that doesn't read is `invalid_params` to its line's end (inline: its `{` stays text), as spec §5 says a broken quote damages only its line. The check is `tree-sitter/common/params.h`, shared by both scanners.
- No C binding: `tree-sitter init`'s assumes one grammar, and the design publishes to npm and crates.io.

**Checked**: the corpora (14 block, 9 inline, 3 CEL trees), the Node binding's and the Rust crate's tests, the shared set (121 of 121 spans), and all 274 documents (the spec's examples and the conformance set's inputs) parse with no error node. `cargo package --list` holds what the build needs.

**Here** (ddacd81, not in this review's files): `Cargo.toml` excludes `grammars` from the workspace, and the design's decision 3 says both scanners are extended; b95f501 moves the submodule to de9d584.

**Limits** (in `tree-sitter/README.md`): a closer closes the innermost container whatever its name; a leaf's fallback ends at a `]` in a code span; CEL's triple-quoted strings are read as ordinary strings; a `{{` that isn't an interpolation in a quoted param on a component line is an error on its line.
