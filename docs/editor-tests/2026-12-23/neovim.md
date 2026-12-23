# Neovim, 2026-12-23

The editor test of compmd.nvim, for CMD-841 ([the run](README.md)).

## Linux

| | Version |
|---|---|
| Neovim | 0.13.0, in an xterm under tmux |
| compmd.nvim | `editors/neovim` at c9a34b46, on the packpath |
| nvim-treesitter | its `main` branch, with `vim.pack` |
| The grammars | `compmd`, `compmd_inline` and `cel`, from nvim-treesitter's `install` |
| `compmd-lsp` | built from c9a34b46 (it says 1.4.0), on the `PATH` |

**Outcome:** pass, with one problem: after inlay hints are switched off, a table with values in its cells stays laid
out for them until the cursor moves.

### A table with values in its cells (CMD-760): pass, but for the switch to off

`notes.comp.md` typed into a new file. Neovim's hints are off by default: the table's box lines up.

![Typed, hints off](neovim/01-notes-typed-hints-off.png)

`:lua vim.lsp.inlay_hint.enable()`: the values show, and the box lines up around them.

![Hints on](neovim/02-hints-on.png)

`:lua vim.lsp.inlay_hint.enable(false)`: the values go, and the box keeps the width it had with them, so the rows'
right border stands inside it.

![Hints off again, the box not laid out again](neovim/03-hints-off-again.png)

Tried again in a new container: the same after 5 seconds with the cursor still, and right after one `k`. Neovim has no
event for hints switched off, so the plugin asks for a new layout at the next move of the cursor
(`editors/neovim/lua/compmd/drawing.lua`, a comment says so; the README doesn't).

![5 seconds after the switch](neovim/15-hints-off-before-a-move.png)
![After one move of the cursor](neovim/16-hints-off-after-a-move.png)

**Fixed by CMD-845,** and tested again with `editors/neovim` at 5b2c1fe: the box is laid out again right after the
command, with the cursor still.

![Hints off, the cursor still, after the fix](neovim/17-hints-off-after-the-fix.png)

With hints on, the value edited from 8 to 800: the box followed.

![The value edited](neovim/04-value-edited.png)

### Diagnostics (CMD-753, CMD-754): pass

`::: box {colour=red}` has F008. In the screenshot the search for `colour=` is highlighted over the mark; the mark
itself is under `colour`, without the `=`. The typed `notes.md` has a server attached and no diagnostic (`1 {}`).

![The unknown param](neovim/05-unknown-param.png)
![notes.md, no diagnostic](neovim/13-markdown-alert.png)

### The npm question (CMD-759): pass

`chart.comp.md` typed in a folder with no config: no question, and the saved file is the document's, with one empty
line more at its end, from the test's way of typing. The import has its warning; `gra` offers *Add npm for
`@comp-markdown` to compmd.config.json*; taken, it wrote the file and the warning went.

![Typed, no question](neovim/07-chart-typed-no-question.png)
![The import's warning](neovim/08-import-warning.png)
![The quick fix](neovim/09-quick-fix-offered.png)
![Applied](neovim/10-quick-fix-applied.png)

### The rest: pass

- **Completion** after `{{md.doc.`: `issue`, `plots`, `title` and CEL's functions ([06](neovim/06-completion.png)).
- **Hover** on `box`: where it comes from, what it does, its params ([14](neovim/14-hover.png)).
- **The preview** (`:LspCompmdPreview`) drew the chart ([11](neovim/11-chart-preview.png)), and followed Beans from 42
  to 60, unsaved:

  ![Beans at 60, unsaved](neovim/12-chart-edited.png)
- **Its own check** (`cargo make neovim-check`'s command, in the container): all hold. It covers the switch to off, but
  sends `CursorMoved` first, so it can't show the problem above. Since CMD-845 it types the command into a Neovim of
  its own and sends nothing else.

## Windows

| | Version |
|---|---|
| Windows | 11 Pro 25H2, build 26200.8037 |
| Neovim | 0.13.0, in Windows Terminal |
| compmd.nvim | `editors/neovim` at c9a34b46, first on the runtime path |
| nvim-treesitter and the grammars | 194492a, from the last run |
| `compmd-lsp` | the release dry run's of c9a34b46 (it says 1.4.0), first on the `PATH` (checked on the running process) |

**Outcome:** pass, with the same problem as on Linux.

- **The table** (CMD-760): exact with hints off and on, and it followed the value from 8 to 800. Switched off, the box
  keeps the hints' width until the cursor moves, as on Linux
  ([hints off at first](windows/neovim-01-notes-typed-hints-off.png), [on](windows/neovim-02-hints-on.png)).

  ![Hints off, before a move](windows/neovim-03-hints-off-before-a-move.png)
  ![Hints off, after one move](windows/neovim-04-hints-off-after-a-move.png)

  After CMD-845's fix, the box is exact before a move:

  ![Hints off, the cursor still, after the fix](windows/neovim-16-hints-off-after-the-fix.png)

  ![The value edited](windows/neovim-05-value-edited.png)

  The saved file has CRLF line endings, and differs from the document in the two padded rows and an empty line at its
  end, from the test's way of typing.
- **Diagnostics** (CMD-753, CMD-754): F008 on `colour`, the search's highlight over the mark in the first screenshot
  and the underline clear in [hover's](windows/neovim-14-hover.png). `notes.md` has a server, CRLF line endings and no
  diagnostic (`1 dos {}`), where the last run had the broken-link warning (CMD-797).

  ![The unknown param](windows/neovim-06-unknown-param.png)
  ![notes.md, no diagnostic](windows/neovim-15-markdown-alert.png)
- **The npm question** (CMD-759): none asked, where the last run's took the keys typed; the saved file is the
  document's, but for the empty line at its end. The quick fix wrote `compmd.config.json` and the warning went
  ([the warning](windows/neovim-09-import-warning.png), [the quick fix](windows/neovim-10-quick-fix-offered.png),
  [applied](windows/neovim-11-quick-fix-applied.png)).

  ![Typed, no question](windows/neovim-08-chart-typed-no-question.png)
- **The rest:** [completion](windows/neovim-07-completion.png), [hover](windows/neovim-14-hover.png), and
  [the preview](windows/neovim-12-chart-preview.png), which followed Beans from 42 to 60, unsaved:

  ![Beans at 60, unsaved](windows/neovim-13-chart-edited.png)
