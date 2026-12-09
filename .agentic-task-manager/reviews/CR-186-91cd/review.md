+++
id = "01a21bfc-543e-7474-a3cc-123e5fd991cd"
number = 186
title = "compmd.nvim draws documents from the plan"
status = "approved"
tasks = ["CMD-444"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T07:50:51Z
updated = 2026-11-27T09:33:38Z
+++

The renderer, round 2: the three comments (answered in their chains) and what was settled in the conversation on 2026-11-27.

## What to look at

- **Tables (c1):** on-type formatting turned on in `lsp/compmd.lua`, so typing `|` aligns the table.
- **Insert mode (c2):** drawn in normal, insert, command and terminal mode by default, the cursor's line giving way.
- **The frontmatter (c3):** its fences as rules, drawn over their lines (`overlay`), its lines greyed out until the cursor is in it.
- **Headings:** `H1` to `H6` in `compmd.heading.marker`, greyed out, instead of bullets. Each level has a colour: the scheme's Markdown heading, or else a colour every scheme has (Neovim's default scheme draws headings white).
- **Code blocks:** `code.language: inline` is the default: the block stays where it is written, its fences greyed out, its language coloured, its code left to Neovim's own highlighting. The code background (`compmd.code`) is gone in every mode.
- **Containers:** a gutter, `│`, in the status column beside the lines inside, so a wrapped line keeps it on every row and the text never moves. No top, bottom or right border, which broke on long or wrapped lines. The opener (with its `::: +` lines), slots and closer stay as written, styled. `box_border.rs` and the styles `compmd.container.top`, `divider` and `bottom` are gone. The server no longer puts a prefix's text into the `line` marks on its lines.
- **Colours over tree-sitter:** the drawing's styles at priority 200.
- **Settings:** every part on or off, all of it with `render.enabled` and each element with its switch. New this round: `heading.marker`, `code.fence`, `container.gutter`, `frontmatter.rules` and `frontmatter.dim`. With no gutter to draw, the plugin leaves `'statuscolumn'` alone.
- **Docs:** `docs/editor-rendering.md` (decisions 2, 5, 6 and 11), the server's README, compmd.nvim's README.

## Checks

- `cargo make neovim-check`: 40 checks, among them tables, typing `|`, the frontmatter, code fences, heading colours, the gutter in the status column and a `::: +` container.
- The gutter on wrapped rows was also tried on a real screen grid, in an embedded Neovim with a UI attached (numbers off and on).
- The server's drawing tests, the new options among them.
- `cargo make ci`: see the round's note.

## Open

c1: should a table that isn't aligned yet be drawn without borders until it is?
