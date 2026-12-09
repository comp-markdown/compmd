+++
id = "01a245ad-e6f0-7605-882c-c477e02185f7"
number = 331
title = "Author’s Guide: Writing in VS Code"
status = "approved"
tasks = ["CMD-565"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-05T10:09:14Z
updated = 2026-12-05T20:35:39Z
+++

Chapter 23 of the Author's Guide, *Writing in VS Code*, in Part VII beside Neovim's, Emacs's and Helix's, in their shape: quick setup, how to use, configuration.

## What to check

- **Installing**: the Extensions view, or `code --install-extension comp-markdown.compmd`; VSCodium, Cursor and the others from Open VSX; the language server comes in the extension.
- **What you get**: the drawing in place (as Neovim's chapter describes it, with VS Code's differences: a code block's language on its fence), a pack's block coloured by its grammar, diagnostics and fixes with VS Code's keys (`F8`, `Ctrl+.`), completion with each component's documentation, *templates* at the start of a line, hover, values as inlay hints, refactorings and formatting (a section of its own, *Changing a document's shape*, which the other chapters don't have), tables, links and headings, the preview, Markdown files.
- **Configuration**: the extension's six settings in a table, the undocumented hiding and its off switch, theme colours, inlay hints, and the overlap with VS Code's own Markdown support (from the extension's README).
- **Its example** is `Written by {{md.doc.author}}.`, not a title in a heading (your rule); it is tested with the book's other examples.
- **Numbering**: the appendices are now 24 and 25 (files renamed, every link in both guides followed, chapter 1's "Chapter 25", the README's contents). The task said 25 and 26, counting CMD-566's Zed chapter too; I numbered without a gap, and CMD-566 moves them once more.
- Chapter 19's "three chapters" is now four; chapter 22's *Next* leads here, and this chapter's to the appendices.

## Checks

The guides' tests pass (298); `cargo make site` to come with this round's check.
