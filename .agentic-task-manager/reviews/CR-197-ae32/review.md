+++
id = "01a21eda-24c9-7597-9283-850cfae8ae32"
number = 197
title = "Tables and container lines laid out for the window; the gutter out of the status column"
status = "approved"
tasks = ["CMD-462"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T21:12:22Z
updated = 2026-11-27T23:19:56Z
+++

Tables and container lines wider than the window, laid out to fit it, and the container gutter out of Neovim's status column.

## Design

`docs/editor-rendering.md`: decision 15 (new), and decisions 2, 3, 4, 7, 10 and 11 updated.

- A seventh primitive, `block {lines, rows}`: whole lines hidden, rows of segments in their place.
- `compmd/drawing` carries `window: { width, wrap }` from a renderer that draws `block`.
- Neovim no longer declares `prefix`. The gutter is the existing `insert` fallback, so only a box's own lines move.

## Server (`crates/lsp/src/features/drawing/`)

- `drawn_line.rs`: a line with its marks applied, each character with its style, its source column and where it comes from.
- `word_wrap.rs`: wrapping at spaces, with a word wider than the width broken.
- `wide_table.rs`: column widths narrowed (widest first, down to the longest word), cells wrapped and aligned, borders at the new widths.
- `wide_line.rs`: a container line wrapped with its gutters on each row.
- `fit.rs`: the planner's last step, which turns what is wider than the window into a `block` in place of the marks on its lines.
- `window.rs` and `viewport.rs`: the request's window, and the lines and window asked for.

## Neovim (`editors/neovim/lua/compmd/drawing.lua`)

- The renderer declares `block` instead of `prefix`, and the status column code is gone.
- Blocks are drawn as `conceal_lines` plus `virt_lines` on the next line shown. Consecutive blocks share that line, in order.
- The plan is asked for again on `WinResized` and on a change to `wrap`.
- In a `nowrap` window, `line` marks scroll with the text.

## To check

- Do the laid-out rows read right? `cargo make neovim-check` prints the drawn lines of a wide table and a wide box line.
- Is the reveal rule right? A table's block gives way on the whole table, a line's on its line. Both give way even with `reveal: off`, as their text is hidden.
- Two windows on one buffer share the plan of the one that asked last (noted in decision 15).
