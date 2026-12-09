+++
id = "01a21ae6-12aa-7153-9adf-7783fd5d55a3"
number = 180
title = "Tables aligned as they are typed"
status = "approved"
tasks = ["CMD-441"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T02:46:55Z
updated = 2026-11-27T06:47:53Z
+++

T4 of the approved design (decisions 7 and 9): tables aligned in the text, by formatting, range formatting and on-type formatting, with the table code actions and `compmd.tables`. The README's new *Tables* section says what each does.

## What to look at

- **Cells from the processor's tree** (decision 9); only the delimiter row is split by hand (only `|`, `-`, `:` and spaces). A line's prefix (a list's indent, a quote's `>`) is kept; tables inside containers and slots are aligned, not inside definitions.
- **GFM's rule, not the brief's:** an unescaped `|` inside backticks splits the cell in GFM (only `\|` doesn't), and markdown-rs reads it so; the formatter follows the tree, so it never changes what a table means.
- **Alignment:** each column as wide as its widest cell (at least 3), wide East Asian characters counted two (`unicode-width`, already in the lock file through other crates, now a workspace dependency); right and centre alignment padded as GFM shows them; the delimiter row rebuilt with its colons; outer pipes as each row writes them. Only spaces change, and the delimiter row's dashes. Missing cells aren't added; a first cell without a pipe is never padded on its left (it could become indented code).
- **Edits:** only changed lines; where only spaces differ, one edit per run of spaces, so text the cursor is in is never touched; CRLF kept.
- **On-type:** `|` aligns the table on that line, a newline the table on the line before or the new one.
- **Code actions** (`refactor.rewrite`): insert a row above or below, delete it; insert a column before or after, delete it, move it left or right; set or remove its alignment. Each gives the table aligned; a column change gives every row its cells first.
- **Settings:** `tables.alignOnFormat` and `tables.alignOnType`, default on; off, the server answers `null`.
- **For CMD-34:** `features/tables.rs`'s `alignment_edits` is what the formatter will call.

## Checks

`cargo make ci` green (231 s), lines 99.06%; 244 unit tests in `compmd-lsp`.
