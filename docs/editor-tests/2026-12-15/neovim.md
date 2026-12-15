# Neovim, 2026-12-15

The editor test (`tools/editor-tests/README.md`) of `compmd.nvim`, in the container `compmd-editor-test-neovim`
(Debian 13, 4 CPUs, 8 GB), Neovim in an xterm with tmux. A second run, after the fixes for the
[first run](../2026-12-14/neovim.md)'s problems.

| | Version |
|---|---|
| Neovim | v0.13.0, the release's Linux build |
| The tree-sitter CLI | v0.27.3, the release's Linux build |
| `compmd.nvim` | `comp-markdown/compmd.nvim` `main`, 1bf96bf (release v1.0.1), from `vim.pack.add` |
| nvim-treesitter | `main`, 194492a, from `vim.pack.add` |
| The grammars | `compmd`, `compmd_inline` and `cel` from `comp-markdown/compmd-grammars`, from `:TSInstall compmd` |
| `compmd-lsp` | 1.1.0, from `npm i -g @compmd/lsp` |
| The browser | Debian's Chromium 156 |

**Outcome:** every step passes. Both of the first run's Neovim problems are fixed: the buffer is highlighted in the
session that ran `:TSInstall` (CMD-761), and a Markdown file's code fences show (CMD-762). CMD-759 shows again, and
so does CMD-754; both are in the backlog. No new problem.

`vim.pack` clones the plugin without its tags, so the commit stands for the release: 1bf96bf is v1.0.1's.

## 1. Installation: pass

`npm i -g @compmd/lsp` installed the server: `compmd-lsp --version` gives 1.1.0.

![The server installed](neovim/01-install-server.png)

`~/.config/nvim/init.lua` holds the README's line,
`vim.pack.add({ 'https://github.com/nvim-treesitter/nvim-treesitter', 'https://github.com/comp-markdown/compmd.nvim' })`.
Neovim's first start listed the two plugins and asked to proceed. After "y", it installed both.

![vim.pack asks](neovim/02-vim-pack-add.png)

`:TSInstall compmd` downloaded, compiled and installed `compmd`, `compmd_inline` and `cel`: *Installed 3/3
languages*.

![The grammars installed](neovim/03-tsinstall.png)

## 2. Basic functionality, from scratch: pass

`:e notes.comp.md` in the same session, and `documents/notes.comp.md` typed into it. The drawing is all there: the
frontmatter between rules, `H1` and `H2` for the headings' `#`s, bullets as `●`, the table as a box, the box's gutter.

![Typed and drawn](neovim/04-notes-typed.png)

And the grammar highlights it in that same session: `vim.bo.filetype` is `compmd` and the buffer has a tree-sitter
highlighter (`compmd true`). In the first run this needed a restart (CMD-761, fixed).

![Highlighted in the session that installed the parsers](neovim/05-highlighted-same-session.png)

- **Completion** (`Ctrl-X Ctrl-O`): on an empty line, the components as snippets (`::: box`, `:: value`,
  `::: foldable`, …). After `{{md.doc.`, the fields `issue`, `plots` and `title`, with CEL's functions, and the
  selected one's documentation beside the list.
  ![Components](neovim/06-completion-component.png)
  ![After md.doc.](neovim/07-completion-path.png)
- **Diagnostics:** `::: box {colour=red}` gets an `E` in the sign column. `Ctrl-W d` shows F008: *`box` has no param
  `colour`, so it is ignored; did you mean `color`?*, and F004, since this box isn't closed.
  ![The diagnostics](neovim/08-diagnostic.png)
- **Hover** (`K` on `box`): where it comes from (`@compmd/core@1.0.0`), what it does, and its params.
  ![Hover](neovim/09-hover.png)
- **Formatting:** the table was aligned as it was typed. The saved file differs from `documents/notes.comp.md` in the
  table's header and delimiter rows, padded as in the other editors, and in two blank lines at its end left by the
  test's edits. `vim.lsp.buf.format()` changes nothing more (`nomodified`).
- **A plain `notes.md`:** Neovim's `markdown` parser highlights it, and the drawing serves it as in the first run: a
  checkbox glyph for each task, the table as a box, the quote's bar. The code block's fences and its `js` now show
  (CMD-762, fixed). `> [!NOTE]` has a `W` sign for the broken link (CMD-754, in the backlog).
  ![The Markdown file](neovim/11-markdown.png)

## 3. Preview: pass

`:LspCompmdPreview` opened the page in the browser: the title and issue from the frontmatter, the list, the table with
its numbers right-aligned, and the box with its accent background.

![The editor and the preview side by side](neovim/10-preview.png)

## 4. Live editing beside the preview: pass

**The chart** (`documents/chart.comp.md`, `@comp-markdown/chart@1`), typed into a new buffer. Once the import was
typed, the server asked whether to add npm to `compmd.config.json`, in a *Type number and <Enter>* prompt that took
the rest of the line being typed: the buffer held `:: chart[Beans`, and the line's final Enter cancelled the
question (CMD-759, in the backlog). The line was typed again. The screenshot is from the same question after
`:lsp restart`, which opens the document again; it was cancelled with Enter.

![The question takes the typing](neovim/12-offer-takes-typing.png)

`:LspCompmdPreview` showed the bar chart. Each change, unsaved, showed in the preview: Beans from 42 to 60 (the axis
rescaled to 60), and a new row, Onions 30 (a fourth bar).

![The chart](neovim/13-chart.png)
![Beans at 60, unsaved](neovim/14-chart-edited.png)
![A row added](neovim/15-chart-row-added.png)

**The music sheet** (`documents/music.comp.md`, `@comp-markdown/music-abc@1`), typed in whole; the server didn't ask
about npm this time. In the editor the fence and `music-abc` show. The preview shows the staff, its title and a Play
button. The tune's first note changed from `C` to `G`, unsaved, and the staff's first note moved up.

![Typed](neovim/16-music-typed.png)
![The music sheet](neovim/17-music.png)
![Its first note changed](neovim/18-music-edited.png)

## Notes on the run

- The first xterm started before Openbox and was never mapped, so it was closed and a new one attached to the same
  tmux session.
- Each `:LspCompmdPreview` opens a new browser tab, which takes the keyboard focus. The first Onions row went to the
  browser for that reason, not to Neovim; it was undone and typed again once the terminal had the focus.

## Problems

None new. Seen again, both in the backlog:

1. **The server's npm question takes over typing** (CMD-759).
2. **A broken-link warning on `> [!NOTE]`** in a plain Markdown file (CMD-754).
