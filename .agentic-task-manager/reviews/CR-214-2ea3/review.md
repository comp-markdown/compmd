+++
id = "01a224db-b205-7118-a14c-23ad7d242ea3"
number = 214
title = "Publish compmd.nvim: its CI and README"
status = "approved"
tasks = ["CMD-450"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-29T01:11:47Z
updated = 2026-11-29T05:12:02Z
+++

`editors/neovim/` made ready to publish as `comp-markdown/compmd.nvim` (the publishing part of CMD-431).

- `.github/workflows/ci.yml`, the published plugin's CI: `test/check.lua` in Neovim 0.12.0 (the oldest it supports) and the `stable` release, downloaded from Neovim's releases; nvim-treesitter's `main`; the tree-sitter CLI 0.27.2, the grammars' own; and `compmd-lsp` from npm (0.12.0). As the Emacs package's does.
- `test/setup.lua` and `test/check.lua`: `''` for the grammars' folder installs them from `comp-markdown/compmd-grammars`, as the plugin names them, rather than from this checkout.
- `README.md`: where the plugin is developed and published, how a change here reaches it (`git subtree split --prefix=editors/neovim`, then a push to its `main`, with the maintainer's go), its CI, and `In comp-markdown/compmd` before the cargo make commands; the link to editor support absolute, so it works in the published repository too; a License section.
- `LICENSE`: the repository's MIT licence, which the published repository needs.

Checked: `test/check.lua` passes both ways, with this checkout's grammars and with `''` (the grammars cloned from GitHub), 44 checks each. The split branch `compmd-nvim` holds the plugin's 13 files in 8 commits, none mentioning Claude.

Not done yet, waiting for the maintainer's go: the push of `compmd-nvim` to `comp-markdown/compmd.nvim`'s `main`, then its CI's first run.
