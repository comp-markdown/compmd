+++
id = "01a21a90-2d78-74f5-830f-dc329f84fdf7"
number = 174
title = "compmd.nvim: editors/neovim as a plugin"
status = "approved"
tasks = ["CMD-431"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T01:13:06Z
updated = 2026-11-27T01:17:28Z
+++

`editors/neovim/` as a plugin, `comp-markdown/compmd.nvim`, until the upstream entries land (editor support, decision 6, as settled on 2026-11-26).

## What to look at

- **The plugin's layout:** `ftdetect/compmd.lua` (the file type, moved from `filetype.lua`), `plugin/compmd.lua` (the three grammars added to nvim-treesitter's `main` in a `User TSUpdate` autocmd, and `vim.lsp.enable('compmd')`), `ftplugin/compmd.lua` (`vim.treesitter.start`), `lsp/compmd.lua` unchanged. No `setup()`.
- **The upstream drafts** moved to `upstream/` (`parsers.lua`, `mason/package.yaml`), unchanged.
- **The check** (`test/setup.lua`, `test/check.lua`): the plugin on the runtime path, `:TSInstall compmd` through nvim-treesitter from this checkout's grammars into `target/neovim/site`; `site/parser` and `site/queries` made first, as Neovim caches the runtime path's folders. New checks: the three parsers installed with their queries, a buffer highlighted by its parser, the server enabled by the plugin. 12 of 12 hold.
- **`Makefile.toml`:** `neovim-build` clones nvim-treesitter's `main` into `target/neovim/` instead of building the parsers with the tree-sitter CLI; `neovim-check` passes the plugin's paths.
- **The README:** what it needs (Neovim 0.12, nvim-treesitter `main`, `compmd-lsp`), lazy.nvim and `vim.pack`, `:TSInstall compmd`, the files, the server's settings, the upstream drafts, the check. The Markdown files' section comes with its renderer (CMD-444).

## Left

Publishing the folder as `comp-markdown/compmd.nvim` after the first release.
