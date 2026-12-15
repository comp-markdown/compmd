# Neovim, 2026-12-14

The editor test (`tools/editor-tests/README.md`) of `compmd.nvim`, in the container `compmd-editor-test-neovim`
(Debian 13, 4 CPUs, 8 GB), Neovim in an xterm with tmux.

| | Version |
|---|---|
| Neovim | v0.13.0, the release's Linux build |
| The tree-sitter CLI | v0.27.3, the release's Linux build |
| `compmd.nvim` | `comp-markdown/compmd.nvim` `main`, 9797c77, from `vim.pack.add` |
| nvim-treesitter | `main`, 194492a, from `vim.pack.add` |
| The grammars | `compmd`, `compmd_inline` and `cel` from `comp-markdown/compmd-grammars`, from `:TSInstall compmd` |
| `compmd-lsp` | 1.1.0, from `npm i -g @compmd/lsp` |
| The browser | Debian's Chromium 156 |

**Outcome:** every step passes, with two new problems: highlighting needs a restart after the first `:TSInstall`
(CMD-761), and a Markdown file's code fences are hidden (CMD-762). CMD-759 from the Emacs report shows here too,
and so does CMD-754.

The harness changed before this run, in `tools/editor-tests/`:

- `neovim/editor-test.lua`: no auto-indent and no comment leaders on a new line (README, decision 7).
- `base/Dockerfile`: a UTF-8 locale. In Debian's default, POSIX, tmux showed every character outside ASCII as `_`,
  the drawing's bullets and box corners among them.
- `base/tmux.conf`: a plain shell, since Debian's `/etc/profile` drops the writer's npm folder from PATH in a login
  shell, so `compmd-lsp` wasn't found. And 24-bit colour, as most writers' terminals have: without it Neovim takes the
  terminal for one of 16 colours, and the drawing's greys come out as bold black.
- `start.sh` returns once the display is up.
- `neovim/Dockerfile`: the tree-sitter CLI's SHA-256 was the one GitHub gives for `tree-sitter-linux-arm64.gz`, so the
  build refused the download. It's now the digest GitHub gives for `tree-sitter-linux-x64.gz`.

The run was started again from a new container after each of these changes. The screenshots are from the last run.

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

`:e notes.comp.md` in the same session, and `documents/notes.comp.md` typed into it. The drawing is all there:

- the frontmatter between rules, greyed out;
- `H1` and `H2` for the headings' `#`s, the headings in colour;
- bullets as `●`;
- the table as a box;
- the box's gutter, its params set back.

But nothing is highlighted by the grammar: `vim.b.ts_highlight` is unset, and `vim.treesitter.start()` says *No
parser for language "compmd"*. The parser is on disk (`~/.local/share/nvim/site/parser/compmd.so`) and `site` is on
`runtimepath`, but `nvim_get_runtime_file('parser/compmd.so', true)` finds nothing in that session (CMD-761).

![Typed, drawn, not highlighted](neovim/04-notes-typed.png)
![No parser for compmd](neovim/05-no-parser-until-restart.png)

After `:wq` and `nvim notes.comp.md`, the buffer is highlighted (`compmd true`).

![Highlighted after a restart](neovim/06-notes-highlighted.png)

- **Completion** (`Ctrl-X Ctrl-O`, the server's omnifunc): on an empty line, the components as snippets (`::: box`,
  `:: value`, `::: foldable`, …). After `{{md.doc.`, the fields `issue`, `plots` and `title`, with CEL's functions, and
  the selected one's documentation beside the list.
  ![Components](neovim/07-completion-component.png)
  ![After md.doc.](neovim/08-completion-path.png)
- **Diagnostics:** `::: box {colour=red}` gets an `E` in the sign column. `Ctrl-W d` shows F008: *`box` has no param
  `colour`, so it is ignored; did you mean `color`?* Neovim underlines the `{`, where the server's empty range starts
  (CMD-753).
  ![The diagnostic](neovim/09-diagnostic.png)
- **Hover** (`K` on `box`): where it comes from (`@compmd/core@1.0.0`), what it does, and its params.
  ![Hover](neovim/10-hover.png)
- **Formatting:** the table was aligned as it was typed. The saved file differs from `documents/notes.comp.md` in its
  header and delimiter rows, padded as in the other editors. `vim.lsp.buf.format()` changes nothing more.
- **A plain `notes.md`:** Neovim's `markdown` parser highlights it, and the drawing serves it: the heading, a bullet
  and a checkbox glyph for each task (as in Emacs), the table as a box, the quote's bars. `> [!NOTE]` has a `W` sign
  for the broken link (CMD-754). It's drawn as a plain quote, its brackets hidden by Neovim's link conceal, so it
  shows as an underlined `!NOTE`. The code block's fences and its `js` aren't shown at all, on the cursor's line too.
  The drawing turns on concealing in all modes, and Neovim's own Markdown query hides the fence lines (CMD-762). In a
  `.comp.md` file the fences show, as step 4's music sheet does.
  ![The Markdown file](neovim/12-markdown.png)

## 3. Preview: pass

`:LspCompmdPreview` opened the page in the browser: the title and issue from the frontmatter, the list, the table with
its numbers right-aligned, and the box with its accent background.

![The editor and the preview side by side](neovim/11-preview.png)

## 4. Live editing beside the preview: pass

**The chart** (`documents/chart.comp.md`, `@comp-markdown/chart@1`), typed into a new buffer. Once the import was
typed, the server asked whether to add npm to `compmd.config.json`. Neovim asks it at once in a *Type number and
<Enter>* prompt, which took the rest of the line being typed, as Eglot's did (CMD-759). The screenshot is from the same
question when the saved file was opened again. It was answered with Enter (*cancels*), and the line was typed again.

![The question takes the typing](neovim/13-offer-takes-typing.png)

`:LspCompmdPreview` showed the bar chart. Each change, unsaved, showed in the preview: Beans from 42 to 60 (the axis
rescaled to 60), and a new row, Onions 30 (a fourth bar).

![The chart](neovim/14-chart.png)
![Beans at 60, unsaved](neovim/15-chart-edited.png)
![A row added](neovim/16-chart-row-added.png)

**The music sheet** (`documents/music.comp.md`, `@comp-markdown/music-abc@1`): the staff, its title and a Play button.
In the editor the fence is set back and `music-abc` coloured. The tune's first note changed from `C` to `G`, unsaved,
and the staff's first note moved up.

![The music sheet](neovim/17-music.png)
![Its first note changed](neovim/18-music-edited.png)

## Problems

1. **No highlighting after the first `:TSInstall` until Neovim restarts** (CMD-761). The parser is installed, but the
   session that installed it doesn't find it.
2. **A Markdown file's code fences are hidden, on the cursor's line too** (CMD-762). The drawing's `conceallevel=2` and
   `concealcursor=nvic` let Neovim's Markdown query conceal the fence lines and their language.
3. **The server's npm question takes over typing** (CMD-759, from the Emacs report): Neovim asks it in a prompt that
   takes the keys typed next.
