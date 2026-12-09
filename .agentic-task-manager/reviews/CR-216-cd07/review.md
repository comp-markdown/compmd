+++
id = "01a22511-19e2-7344-bc34-02e6fe95cd07"
number = 216
title = "Drawing: as render-markdown draws"
status = "approved"
tasks = ["CMD-476"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-29T02:10:07Z
updated = 2026-11-29T04:09:13Z
+++

The drawing as render-markdown.nvim draws (asked by the user, 2026-11-29), its techniques, CR-186's looks kept. Seen broken: an unaligned table in a window that doesn't wrap (LazyVim's default), each row at its own width, its borders from different rows.

- **Tables** (`table.rs`): each cell padded with `insert`ed spaces to its column's widest cell as shown, whether the text is aligned or not, as render-markdown's `cell = 'padded'`: after the text, before it in a column aligned right, around it centred, never at a pipe; the delimiter row and the borders at the columns' widths; a border only on a row as wide as the header once padded (render-markdown's `border_equal`); each row gives way on its own line. Wider than a window that wraps, the `block` layout as before.
- **Markdown files**: a client declares `concealsMarkdown` when it hides Markdown's inline markup in a `.md` file (Neovim's Markdown parser at `conceallevel` 2: emphasis and strikethrough delimiters, code span backticks, a link's brackets and address, an image's `![](…)`, escapes; read from nvim-treesitter's `markdown_inline` highlights), and `shown_width.rs` leaves that markup out of the cells' widths. compmd.nvim declares it; Emacs doesn't (markdown-mode hides markup only on demand). CompMD's grammars conceal nothing.
- **Containers**: a long line is no longer laid out as a `block`; it wraps as the editor wraps it, its gutter an `insert`, as render-markdown leaves a quote's bar on wrapped rows by default. `wide_line.rs` and its part of `fit.rs` go.
- Rules, the frontmatter's fences, headings, code blocks and quotes were drawn over their own lines already, render-markdown's way: unchanged.
- The design (decisions 3, 7, 11, 15 and decision 2's table), the server's README, and the Neovim and Emacs READMEs say so.

Checked: the server's 373 tests (new: padding by alignment, a border only on a matching row, a `.md` table measured with and without concealing), `cargo make neovim-check` (an unaligned table as a box in a window that wraps and one that doesn't; the laid-out table shown as written under the cursor; a container's long line left to wrap), `emacs-check` and `emacs-terminal-check` (the padded box on Emacs's screen), the design document's table drawn in a `nowrap` window, and `cargo make ci`.

To check: the row-by-row reveal (a row as written under the cursor, the others padded) instead of the whole table's, as render-markdown does; and a long container line's wrapped rows without the gutter.
