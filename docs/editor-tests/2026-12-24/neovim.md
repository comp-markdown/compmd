# Neovim, 2026-12-24

The editor test of the released compmd.nvim, for CMD-850 ([the run](README.md)).

## Linux

| | Version |
|---|---|
| Neovim | 0.13.0, in an xterm under tmux |
| compmd.nvim | v1.0.2 (3f8395d), with the README's `vim.pack.add` |
| nvim-treesitter | its `main` branch, with `vim.pack` |
| The grammars | `compmd`, `compmd_inline` and `cel`, from nvim-treesitter's `install` |
| `compmd-lsp` | 1.5.0, `npm i -g @compmd/lsp` (checked on the running process) |

**Outcome:** every step passes, and the fix of CMD-845 holds. One small new thing about the frontmatter's rules
([below](#the-frontmatters-rules-end-short)).

- **A table with values in its cells:** hints are off by default. Off, on, and off again, the box is exact, the last right
  after the command, with the cursor still (CMD-845). With hints on, it followed the value from 8 to 800. The saved file
  differs from the document in the two padded rows, and in an empty line at its end, from the test's way of typing.

  ![Typed, hints off](neovim/01-notes-typed-hints-off.png)
  ![Hints on](neovim/02-hints-on.png)
  ![Hints off again, the cursor still](neovim/03-hints-off-again.png)
  ![The value edited](neovim/04-value-edited.png)
- **Diagnostics:** `::: box {colour=red}` has F008 ([the message](neovim/05-unknown-param.png), under the search's
  highlight); the underline is under the whole of `colour`, clear in hover's screenshot. `notes.md` has a server and no
  diagnostic (`1 {}`).

  ![Hover, and the underline](neovim/14-hover.png)
  ![notes.md, no diagnostic](neovim/13-markdown-alert.png)
- **No npm question:** `chart.comp.md` typed in a folder with no configuration: nothing asked, and the saved file is the
  document's, but for the empty line at its end. The import has its [warning](neovim/08-import-warning.png);
  [`gra`](neovim/09-quick-fix-offered.png) wrote `compmd.config.json`, and the warning went.

  ![Typed, no question](neovim/07-chart-typed-no-question.png)
- **The rest:** [completion](neovim/06-completion.png) after `{{md.doc.`, hover on `box` (above), and
  [the preview](neovim/11-chart-preview.png), which followed Beans from 42 to 60, unsaved:

  ![Beans at 60, unsaved](neovim/12-chart-edited.png)

### The frontmatter's rules end short

When the last diagnostic goes, Neovim takes its sign column away and the text gets two columns wider. The rules drawn for
the frontmatter's fences keep their old width, two columns short of the edge. Once the window was resized, they were right
again. It is on both systems, and the screenshots of 2026-12-23 show it too; that report doesn't mention it.

![The rules, two columns short](neovim/10-quick-fix-applied.png)

### In LazyVim

Added after the run, which had no other plugin that draws Markdown: the LazyVim starter with its Markdown extra, which
has render-markdown.nvim, and the same released compmd.nvim and `compmd-lsp`.

**Outcome:** fail. A `.md` file is drawn by both plugins, so a table has two sets of borders and doubled column lines
(CMD-851). With either plugin's drawing off, the table is right. A `.comp.md` file is drawn once, by compmd.nvim.

![A table in a .md file, drawn twice](neovim/15-lazyvim-table-twice.png)

## Windows

| | Version |
|---|---|
| Windows | 11 Pro 25H2, build 26200 |
| Neovim | 0.13.0, in Windows Terminal |
| compmd.nvim | v1.0.2, updated with `vim.pack.update` |
| nvim-treesitter and the grammars | 194492a, from the earlier runs |
| `compmd-lsp` | 1.5.0, `npm i -g @compmd/lsp`, the one on the `PATH` |

**Outcome:** every step passes, and the fix of CMD-845 holds.

- **A table with values in its cells:** exact with hints off, on, and off again with the cursor still (CMD-845), and it
  followed the value from 8 to 800. The saved file has CRLF line endings, and differs from the document as on Linux.

  ![Typed, hints off](windows/neovim-01-notes-typed-hints-off.png)
  ![Hints on](windows/neovim-02-hints-on.png)
  ![Hints off again, the cursor still](windows/neovim-03-hints-off-before-a-move.png)
  ![The value edited](windows/neovim-05-value-edited.png)
- **Diagnostics:** F008 on `colour` ([the message](windows/neovim-06-unknown-param.png)), the underline under the search's
  highlight in [hover's screenshot](windows/neovim-14-hover.png). `notes.md` has a server, CRLF line endings and no
  diagnostic (`1 dos {}`).

  ![notes.md, no diagnostic](windows/neovim-15-markdown-alert.png)
- **No npm question:** nothing asked, and the saved file is the document's, but for the empty line at its end. The quick
  fix wrote `compmd.config.json` and the warning went ([the warning](windows/neovim-09-import-warning.png),
  [the quick fix](windows/neovim-10-quick-fix-offered.png), [applied](windows/neovim-11-quick-fix-applied.png), where the
  frontmatter's rules end short, as on Linux).

  ![Typed, no question](windows/neovim-08-chart-typed-no-question.png)
- **The rest:** [completion](windows/neovim-07-completion.png), [hover](windows/neovim-14-hover.png), and
  [the preview](windows/neovim-12-chart-preview.png), which followed Beans from 42 to 60, unsaved:

  ![Beans at 60, unsaved](windows/neovim-13-chart-edited.png)
