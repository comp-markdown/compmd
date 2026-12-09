+++
id = "01a21708-5c58-77d0-ac69-1028f63f79bd"
number = 169
title = "Helix support: the languages.toml entry and queries, checked in a real Helix"
status = "approved"
tasks = ["CMD-27"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-26T08:45:53Z
updated = 2026-11-26T16:50:27Z
+++

Helix's entry drafted and checked in a real Helix (editor-support.md decisions 6 and 9), as you chose: the pull request to Helix is CMD-433, after the first release.

## The drafts (`editors/helix/`)

| File | Upstream | What it adds |
|---|---|---|
| `languages.toml` | `languages.toml` | the languages `compmd` (`*.comp.md`) and `compmd-inline`, the server `compmd-lsp --stdio`, the two grammars from `comp-markdown/compmd-grammars` (`rev` filled in at the release) |
| `queries/compmd/` | `runtime/queries/compmd/` | highlights (on Helix's Markdown ones, `; inherits: markdown`), injections, text objects |
| `queries/compmd-inline/` | `runtime/queries/compmd-inline/` | the same for the inline grammar |

Points worth a look:

- **CEL is Helix's own `cel`.** Helix already ships a `cel` language with another grammar, and a grammar is loaded by its name's symbol (`tree_sitter_cel`), so ours can't sit beside it. Helix's parses CEL, so expressions highlight with its queries (numbers, strings, operators, calls); what ours adds (`md` as a builtin, the macros) isn't there. Renaming our grammar (`compmd_cel`) would give it to Helix, and to Neovim the same way: a change in `compmd-grammars`, if you want it.
- **The inline highlights spell out Helix's Markdown inline captures.** Helix's `; inherits:` reads `markdown.inline` as `markdown` (the block grammar), which fails to compile, silently: `hx --health` only checks the files exist. The check reads Helix's log for that.
- Helix's names: `constant.character.escape`, `markup.bold`, `markup.link.text`, the injection properties `injection.include-unnamed-children` (no `#offset!`, no priorities). No folds (Helix has none). Text objects: a component is a type (`mat`, `]t`), a param a parameter (`maa`, `]a`).
- The preview: the code action *Open preview* (`space a`), as Helix has no plugins.

## Check

- `cargo make helix-check` builds `compmd-lsp` (the preview's page fresh) and the two parsers, and runs `editors/helix/test/check.ts`: Helix 25.07 in a tmux session of its own, the drafts as its config and runtime in a temporary folder, read from its screen (`:tree-sitter-highlight-name`). All 19 checks hold: the languages, parsers and queries, every query compiled; a container's name `tag`, a param `attribute`, an interpolation `variable` and an inline component `tag` (compmd-inline injected), an expression's number `constant.numeric` (cel injected), a definition's name `tag`; the F002 diagnostic; *Open preview* among the code actions, the browser opened at the page and the page served.
- `cargo make helix-interactive [file]` opens Helix with the drafts in place of your config (a copy of the containers example without a file).
- Their tasks (`helix-check`, `helix-interactive`, `helix-build`) went into `Makefile.toml` with CMD-26's commits (504e800, 3189f96), outside this range.
- `cargo make ci` is green in 241 s (packages 187 s, coverage 42 s at 99.01%, doctest 6 s, clippy 2 s).
- Neither is part of `cargo make ci`: they need `hx`, `tmux` and the tree-sitter CLI. `editors/helix/README.md` says how to use the entry until it is upstream.
