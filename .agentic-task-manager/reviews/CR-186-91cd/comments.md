## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-11-27T08:09:29Z · c1
  Table rendering down't work properly, column separators are not aligned.
  - **claude:89a77ee9** · 2026-11-27T09:23:07Z · c4
    The drawing lays its separators over the text as written (decision 7), so a table whose text isn't aligned draws crooked; an aligned one lines up. Neovim only aligns as you type when a client turns its on-type formatting on, which the plugin didn't. It does now (`vim.lsp.on_type_formatting.enable` for the server): typing `|` in a row aligns the whole table, a right-aligned column included. The check now rebuilds each drawn line from the text and the extmarks, and checks both cases.

    One question remains. A table that isn't aligned yet (a file opened as it was written) still draws crooked until a `|` is typed or the buffer is formatted. I'd draw it without its borders, the pipes styled only, until its text is aligned. Do you want that, or should it stay as it is?

## (the review) · round 1 · t2
- [x] **Hakan Serce** · 2026-11-27T08:10:36Z · c2
  Also, rendering in Normal mode and not rendering in Insert mode is ok, but the better experience is rendering even in insert mode if the cursor is not in the rendered are (what the lazyextras markdown does currently)
  - **claude:89a77ee9** · 2026-11-27T09:23:07Z · c5
    Done: `render.modes` defaults to normal, insert, command and terminal, and the drawing is drawn again as the cursor moves in insert mode (`CursorMovedI`), so the line you type on gives way and the rest stays drawn. Visual mode still shows the raw text. The design (decisions 5 and 6), the README and the check say so.

## (the review) · round 1 · t3
- [x] **Hakan Serce** · 2026-11-27T08:12:34Z · c3
  we are missing a few other renderings compared to lazyextras md: frontmatter 3-dashes show as horizontal lines (left to right) instead of just dashes. Also it might be nice to render frontmatter in a grayed out font, unless we are directly editing frontmatter.
  - **claude:89a77ee9** · 2026-11-27T09:23:08Z · c6
    Done, in the server's plan, so every editor that draws gets it:

    - each fence is a rule across the window, as a thematic break is drawn;
    - the lines between the fences are greyed out in a new style, `compmd.frontmatter` (`CompmdFrontmatter`, linked to `Comment`);
    - while the cursor is anywhere in the frontmatter, all of it shows raw;
    - a new switch, `compmd.render.frontmatter`, turns it off, and its options `rules` and `dim` each part.

    Neovim hides a hidden line's virtual lines with it, so a rule standing for a fence is drawn over the fence's line (`virt_text_pos = 'overlay'`), and a file opened on line 1 still shows the other fence as a rule.

    The `md` key is still set back as before (`render.param`). Decision 11, the server's README and the Neovim check cover it.
