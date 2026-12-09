+++
id = "01a224e7-4ad0-73ed-860a-b014394ca8f3"
number = 215
title = "Guides: a chapter on editors in each"
status = "approved"
tasks = ["CMD-475"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-29T01:24:27Z
updated = 2026-11-29T15:10:52Z
+++

A chapter in each guide on configuring and using an editor for CompMD, asked by the user (2026-11-29).

- **The Author's Guide, chapter 20, *Writing in an editor***, in a new Part VII, *Your editor*: what Neovim, Emacs and Helix each give; installing the language server; setting up each editor (compmd.nvim with `:TSInstall compmd`, compmd-ts-mode with its grammars and `eglot-ensure`, Helix's entries copied until upstream); what writing looks like (mistakes and their fixes, completion, hover, values as inlay hints and how each editor shows them, links and headings, tables aligned as typed, the preview); the drawing and the raw text on the cursor's line, with one setting as an example; Markdown files, and turning one of two drawings off.
- **The Developer's Guide, chapter 21, *Editors and the language server***, in a new Part VI, *Editors*: the server and its install routes; a document's root and the project it reads, as the language server's decision 3 says; its settings, each group in a table, set in Neovim, Emacs and Helix; the packages, their repositories and checks; the drawing protocol in five steps (declare, ask, draw, reveal, refresh), pointing at the server's README for the JSON; `compmd/blocks`, `compmd.preview`, `compmd.addRegistry`.
- The appendices renumbered: the Author's Guide's 21 and 22, the Developer's Guide's 22 to 24; every link to them by file or number updated (the chapters, the contents, the glossary's chapter numbers, `guides/test/part-5.test.ts`). The website reads the contents, so its navigation follows.

Checked: `pnpm --dir guides test` (277 tests, the contents' numbering among them) and `cargo make site` pass.

To check: that the chapters describe the editors as they are once compmd.nvim and compmd-ts-mode are published (CMD-450, CMD-451), which both chapters link to; and the claims on default key bindings (Neovim's `gra` and `Ctrl-]`, Emacs's `M-.`, Helix's `gd` and `space a`).
