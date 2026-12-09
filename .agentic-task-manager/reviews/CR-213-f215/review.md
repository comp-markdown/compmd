+++
id = "01a224d8-ced5-77eb-8c64-b974a83cf215"
number = 213
title = "compmd-ts-mode: the renderer"
status = "approved"
tasks = ["CMD-445"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-29T01:08:38Z
updated = 2026-11-29T15:15:33Z
+++

T8 of [a document drawn in the editor](docs/editor-rendering.md): compmd-ts-mode draws the server's plan with overlays.

- `editors/emacs/compmd-ts-drawing.el`, a file of its own: `compmd-ts-server`, an Eglot server class that declares the primitives (all but `block`) and `refreshSupport` in `experimental.compmd.drawing`, and handles `compmd/drawing/refresh`. `compmd-ts-drawing-mode` asks for `compmd/drawing` (the window's lines with 100 around them; deferred until Eglot has sent the changes; a plan older than the buffer's version dropped) after a change, on a scroll beyond what it asked for, and on a refresh. Each primitive as decision 2's Emacs column says: `invisible`, `display`, `before-string`, a string with a newline, `line-prefix` and `wrap-prefix` (nested containers' gutters joined on each line), a face (`:extend` for a whole line). A `line` above a line hidden whole is drawn over that line, as Emacs shows no string where it hides.
- Revealing: a `cursor-sensor-functions` overlay on each span of reveal lines, a function of its own each, so cursor-sensor tells one span from the next; entering or leaving draws the plan again without the marks the cursor's line reveals.
- Faces: `compmd-ts-heading-1` to `-6` (inheriting `outline-N`, larger in a graphical frame) and one per style, inheriting Emacs's own. The design said `compmd-heading-2`; the package's prefix is `compmd-ts-`, as package-lint asks, and decision 6 now says so.
- Markdown buffers (decision 13): `compmd-ts-lsp-modes`, `compmd-ts-mode`, `markdown-mode` and `markdown-ts-mode`, share one entry in `eglot-server-programs`; the README's Markdown section says how to keep Marksman instead, and how to turn Markdown files or their drawing off.
- `compmd-ts-lsp-version` is 0.12.0, the first release whose server plans the drawing.
- Checks: `test/check.el` (batch) checks the declared primitives, a heading's `H1`, a container's gutter and its opener as written, the faces, the sensors, revealing, and a `markdown-mode` buffer drawn (a stand-in `markdown-mode` when none is installed). `test/terminal.ts` (`cargo make emacs-terminal-check`, tmux) reads a terminal Emacs's screen. `test/lint.el` runs MELPA's checks on both files.

Checked: `cargo make emacs-check` (31 checks), `cargo make emacs-terminal-check` (5) and `test/lint.el` all pass, in Emacs 31.1.

To check: the use of two of Eglot's internals, `eglot--VersionedTextDocumentIdentifier` and `eglot--docver` (Eglot has no public way to name the buffer's version); and that a graphical frame looks right, which no check sees.
