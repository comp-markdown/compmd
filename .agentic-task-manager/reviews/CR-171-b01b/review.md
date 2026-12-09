+++
id = "01a219f9-6d55-74d4-a077-42335852b01b"
number = 171
title = "Design: a document drawn in the editor, in every editor"
status = "approved"
tasks = ["CMD-436"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-26T22:28:26Z
updated = 2026-11-27T00:53:02Z
+++

The design for drawing a document in the editor, as render-markdown.nvim draws Markdown, in every editor as far as it allows: [docs/editor-rendering.md](docs/editor-rendering.md). Proposed, for your review; no code yet.

## What to look at

- **Decisions 1 to 4, the shape:** the language server makes a drawing plan of six primitives (`hide`, `replace`, `insert`, `line`, `prefix`, `style`); each editor declares the primitives it draws and only applies them; the plan is a request by visible range, `compmd/drawing`, with a refresh notification.
- **Decision 7, tables:** aligned in the text by the formatter and on-type formatting, as markdown-mode and org-mode do, then drawn over; render-markdown's on-screen padding is kept out.
- **Decision 8, VS Code:** hiding text only through CSS in `textDecoration`, as Markless and Markdown Inline Editor do; behind a setting.
- **Decisions 9 and 10, the levels:** full in Neovim and Emacs, most in VS Code, plain LSP in Zed and Helix (semantic tokens, inlay hints for values, formatting, code actions, folding).
- **Decision 11, the first version's elements**, CompMD's containers as titled boxes among them.
- **Q1 to Q3**, open: VS Code's hiding, inlay hints for values on or opt-in, revealing by line or by element.

## The research

The last section, from each editor's own docs and source: Neovim 0.12.6's runtime docs, render-markdown's README and source, Emacs 31.1's manual and `eglot.el`, Helix 25.07.1's docs and source, `vscode.d.ts` (VS Code 1.148) and Zed 1.30's docs and settings.

## Also in this commit

`editor-support.md`: the link to this design, and decision 6's change for CMD-431 that you agreed today (Neovim has a plugin, `comp-markdown/compmd.nvim`, until its entries are upstream).
