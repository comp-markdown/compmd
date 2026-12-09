+++
id = "01a23b6f-b60f-741a-8923-93bd6b006156"
number = 311
title = "VS Code: the renderer, the server’s plan drawn by decorations"
status = "approved"
tasks = ["CMD-447"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T10:25:06Z
updated = 2026-12-03T10:38:41Z
+++

T10 of the editor-rendering design: the VS Code renderer. `cargo make vscode-check` passes on your machine, the drawing included.

**The renderer (`editors/vscode/src/drawing/`)**
- `capability.ts`: declares the drawing in `initialize`, as `experimental.compmd.drawing`. It sends `insert`, `prefix` and `style`, plus `hide` and `replace` when `compmd.render.vscodeHiding` is on (decision 8); refreshes are on. The setting is read each time the client starts, and changing it restarts the client.
- `decorations.ts`: turns the plan's marks into decorations, as data, with tests.
  - `hide` hides a range by CSS (`none; display: none`).
  - `replace` hides its range and draws its text before it.
  - `insert` draws text before a place; `prefix` does so on each of its lines.
  - `style` styles its range.
  - A mark gives way while the cursor is on one of its reveal lines.
  - `line` and `block` are never declared.
- `colors.ts`: maps each style to a theme colour the extension contributes (`compmd.heading2`, …; every quote depth is `compmd.quote`). Headings are bold. A test checks that every style the server names has a colour and that the manifest lists the same set.
- `renderer.ts`: asks for `compmd/drawing` for the visible lines, 100 lines either side. It asks again:
  - on open, edit and scroll (debounced 150 ms);
  - on `compmd/drawing/refresh`.

  A plan for an older version is dropped. When the cursor moves to another line, the editor is redrawn.

**The extension**
- Markdown files: the client now serves them (`documentSelector`, activation on `markdown`), and the preview's button and command take them too.
- Settings in the manifest: `render.enabled`, `render.vscodeHiding`, `markdown.enabled`, `render.markdownFiles`, `links.enabled`.
- 31 theme colours, each defaulting to a VS Code colour.
- The README covers the drawing, Markdown files, and a table of which of VS Code's own Markdown features ours repeat and how to keep one of each.
- From the registries' rules (CMD-543's check):
  - a `.vsix` keeps no executable bit, so the shipped `compmd-lsp` is made executable before it runs (with a test);
  - the README no longer names another editor's extension (Marketplace policy §3(b)).
- The check (`in-vscode.cjs`) now also asserts the drawing:
  - the heading's `#`s are hidden and its marker drawn, in `compmd.heading.1`;
  - the bullet's glyph;
  - the container's gutter at column 0.

**Checked**
- `pnpm --dir editors/vscode test` (19 tests) and `lint`.
- `cargo make vscode-check`.

**Limits, from VS Code's API**
- The gutter is on a wrapped line's first row only.
- There are no lines of the drawing's own, so a code block's language goes on its fence.
