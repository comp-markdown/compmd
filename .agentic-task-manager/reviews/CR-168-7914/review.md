+++
id = "01a216be-18ca-7244-8bae-78bae4367914"
number = 168
title = "Neovim support: the upstream entries drafted and checked headless"
status = "approved"
tasks = ["CMD-26"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-26T07:24:46Z
updated = 2026-11-26T08:32:02Z
+++

Neovim's entries upstream, drafted and checked here (editor-support.md decisions 6 and 9), as you chose. Each upstream pull request comes after the first release of `compmd-lsp` and `tree-sitter-compmd`, with your go, so the task stays open until then.

## The drafts (`editors/neovim/`)

| File | Upstream | What it adds |
|---|---|---|
| `filetype.lua` | Neovim, `runtime/lua/vim/filetype.lua` | `.comp.md` files are `compmd` (Neovim names them `markdown` today) |
| `parsers.lua` | nvim-treesitter's `parsers.lua` | `compmd`, `compmd_inline` and `cel` from `comp-markdown/compmd-grammars`, each from its folder |
| `lsp/compmd.lua` | nvim-lspconfig's `lsp/compmd.lua` | `compmd-lsp --stdio`, root markers, the `compmd` settings, and `:LspCompmdPreview` (`compmd.preview` through `client:exec_cmd`) |
| `mason/package.yaml` | mason-registry's `packages/compmd-lsp/package.yaml` | `:MasonInstall compmd-lsp`, from `@compmd/lsp` on npm |

- nvim-treesitter's queries are the grammar repository's own (`queries/`), whose captures are already nvim-treesitter's names. They're copied in with the pull request, not kept twice here.
- `parsers.lua` leaves `revision` and `maintainers` to be filled in when the pull request is opened. I didn't guess your GitHub handle.

## Check

- `cargo make neovim-check` builds `compmd-lsp` and the three parsers (`tree-sitter build`), then runs `editors/neovim/test/check.lua` in a headless Neovim 0.12. All ten checks hold:
  - the file type;
  - a container's name `@tag`, an interpolation `@variable` (`compmd_inline` injected), an expression's number `@number` (`cel` injected);
  - a container's fold;
  - the server attaching through `lsp/compmd.lua`, with F002 for an unknown component;
  - *Open preview* among the code actions, and `:LspCompmdPreview` on the buffer;
  - `compmd.preview` serving the page, with `true` as the browser.
- The check isn't part of `cargo make ci`: it needs `nvim` and the tree-sitter CLI.
- `cargo make ci` is green in 279 s (packages 222 s, coverage 45 s at 99.02%, doctest 6 s, the rest under 2 s each).
- The root README lists `editors/`.
