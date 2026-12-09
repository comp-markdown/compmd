+++
id = "01a21920-b234-70c1-854c-dfd7ce0176a1"
number = 170
title = "compmd-ts-mode: the Emacs mode, checked in a batch Emacs"
status = "approved"
tasks = ["CMD-29"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-26T18:31:42Z
updated = 2026-11-26T20:20:08Z
+++

`compmd-ts-mode`, written here first as you chose, and checked in Emacs 31.1 now that Emacs runs here. It moves to `comp-markdown/compmd-ts-mode` and MELPA when you create the repository (a follow-up task, below).

## The mode (`editors/emacs/compmd-ts-mode.el`)

- **Highlighting** on Emacs's tree-sitter, with the three grammars as `treesit-language-source-alist` entries (`M-x treesit-install-language-grammar`): `compmd`, then `compmd-inline` embedded in each block's inlines and `cel` in each expression (`:local` ranges, as Emacs's own `markdown-ts-mode` embeds its inline grammar). The rules are the grammars' `highlights.scm` in Emacs's faces: a component's name `font-lock-type-face`, a param's `font-lock-property-name-face`, an interpolation's path `font-lock-variable-use-face`, CEL's numbers, strings, calls and `md`.
- **Imenu and outlines** (`treesit-simple-imenu-settings`, `treesit-outline-predicate`): headings and containers.
- **Eglot**: `eglot-server-programs` gets `compmd-lsp --stdio`, by a function that, when the server isn't on the path or installed, asks whether to download it (`compmd-lsp-install`: the release `compmd-lsp-version`'s binary for the platform, `compmd-lsp-<version>-<target>`, its SHA-256 checked against the release's `SHA256SUMS`, nothing kept on a mismatch).
- **The preview**: `compmd-preview` (`C-c C-p`) runs the server's `compmd.preview`.
- **The project**: `compmd.config.json` is a project root marker (`project-vc-extra-root-markers`). Without one, a document outside a version-controlled folder had no project, and Eglot then found no buffer for the server's diagnostics: the check caught it.
- It needs **Emacs 30** (`Package-Requires`): `:local` embedded ranges and tree-sitter outlines are 30's. Settled with you; `editor-support.md`'s table says 30 now.

## Check

- `cargo make emacs-check` builds `compmd-lsp` (the preview's page fresh) and the three grammars (`libtree-sitter-*.so` in `target/emacs`), and runs `editors/emacs/test/check.el` in a batch Emacs: all 18 checks hold, the mode and the project, the faces in all three grammars (a definition's name too), Imenu, the server through Eglot with the F002 diagnostic, *Open preview*, `compmd-preview` and the page served, and the release binary's name and sum. The download itself isn't run: there is no release yet.
- `cargo make emacs-interactive [file]` opens `emacs -nw` with the mode in place of your config and Eglot started (a copy of the containers example without a file).
- The mode byte-compiles with warnings as errors.
- `cargo make ci` is green in 235 s (packages 182 s, coverage 42 s at 99.01%, doctest 5 s, clippy 1 s); the check isn't part of it, as Neovim's and Helix's aren't.

## Follow-up

The repository and MELPA: CMD-434, in this sprint, after you create `comp-markdown/compmd-ts-mode`.
