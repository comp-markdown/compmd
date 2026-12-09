+++
id = "01a2286b-a311-739a-b980-38f0f622ce0a"
number = 220
title = "compmd-ts-mode published, and its CI on Emacs 30 and 31"
status = "approved"
tasks = ["CMD-451"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-29T17:47:52Z
updated = 2026-11-29T17:52:01Z
+++

Publishing `editors/emacs/` as `comp-markdown/compmd-ts-mode`, and the fixes its own CI asked for. CI is green there on Emacs 30.1 and 31.1 (run 46291134024).

- **fd6444b**: the package's CI and README for its own repository; checkdoc's wording.
- **63200f3**: the docstrings Emacs 30's checkdoc refused (a third-person verb in a first line); `trusted-content` set to `:all` in the check, so Emacs 31 runs Flymake on the check's own documents.
- **7a6ae9d**: Emacs 30.1, tried in its own container:
  - the plan's version is read with `eglot--VersionedTextDocumentIdentifier`, which both Eglots have, not `eglot--docver`, which 30.1's hasn't;
  - Imenu builds its index from the CompMD tree (`compmd-ts--imenu-index`): 30.1's `treesit-simple-imenu` reads the buffer's first parser, the embedded `compmd-inline` one once the buffer is fontified;
  - `treesit-language-at-point-function` is CompMD's, so outlines find the headings and containers in 30.1 as in 31.1;
  - the check covers outlines now.

To check: that the Imenu index keeps its nesting (a container inside a container is a submenu), and that reading CompMD's tree at every position suits the other tree-sitter commands too.
