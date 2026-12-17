# Neovim on Windows, 2026-12-17

The editor test of compmd.nvim on Windows ([the machine](README.md)), with Neovim in Windows Terminal.

| | Version |
|---|---|
| Windows | 11 Pro 25H2, build 26200.8037 |
| Neovim | 0.13.0, from winget |
| compmd.nvim | `comp-markdown/compmd.nvim` at 1bf96bf, with `vim.pack`, as its README says |
| nvim-treesitter | 194492a, with `vim.pack` |
| The grammars | `compmd`, `compmd_inline` and `cel`, from `:TSInstall`, with the tree-sitter CLI 0.27.3 from npm and WinLibs' gcc 16.2.0 |
| `compmd-lsp` | 1.2.1, from npm, on the `PATH` |
| The browser | Edge 159 |

**Outcome:** every step passes. The server's npm question takes typing, as on Linux (CMD-759): it was fixed by hand.
The plain `notes.md` shows CMD-797 (an alert in a CRLF file).

## 1. Installation: pass

`vim.pack` installed compmd.nvim and nvim-treesitter ([74](74-nvim-start.png), [75](75-nvim-installed.png)), and
`:TSInstall compmd compmd_inline cel` built the three grammars (*Installed 3/3 languages*,
[76](76-nvim-tsinstall.png)). `notes.comp.md` was highlighted and drawn ([77](77-nvim-highlighted.png)), and the server attached ([78](78-nvim-check.png)). `:CompmdPreview` opened Edge,
the document as written ([79](79-nvim-preview.png)).

## 2. Basic functionality, from scratch: pass

`:e` on a new `My Notes\neovim\notes.comp.md`, then `notes.comp.md` typed into it: highlighted and drawn (`H1` and
`H2`, bullets, the table as a box, the box's gutter, the frontmatter set off by lines). Neovim shows no values after
the interpolations: its inlay hints are off unless the writer turns them on, as on Linux.

![Typed and drawn](99-nvim-typed.png)

- **Completion** (`Ctrl-x Ctrl-o`): on `::: box`, the components as snippets ([103](103-nvim-completion.png)), and
  after `{{md.doc.`, `issue`, `plots`, `title` and CEL's macros ([104](104-nvim-completion-path.png)). The first tries
  ([100](100-nvim-completion.png) to [102](102-nvim-completion.png)) were the test's: keys sent through the VM that
  left `Ctrl-x` mode or went in as text (`::: boxcc`), undone each time.
- **Diagnostics:** `::: box {colour=red}`, unsaved: F004 (*`::: box` isn't closed*, with *closed here*) and F008
  (*did you mean `color`?*), `E:2` in the status line ([105](105-nvim-diagnostics.png)).
- **Hover** (`K` on `box`): where it comes from, what it does, its params ([106](106-nvim-hover.png),
  [107](107-nvim-formatted.png)).
- **Formatting** (`vim.lsp.buf.format()`), then `:w`: the table padded, and after the save `nomodified` and
  `fileformat=dos`, the file still CRLF ([107](107-nvim-formatted.png)).
- **A plain `notes.md`**: drawn (checkboxes, the table, the quote's bar), with a `W` sign on `[!NOTE]` and the alert
  drawn as a plain quote: the buffer is CRLF (`fileformat=dos`), which Neovim sends as it is (CMD-797)
  ([119](119-nvim-notes-md-open.png), [120](120-nvim-markdown.png)).

## 3. Preview: pass

`:CompmdPreview`, in step 1 ([79](79-nvim-preview.png)) and here ([108](108-nvim-preview.png)).

## 4. Live editing beside the preview: pass, with CMD-759

**The chart**, typed in a new file. When the import was typed, the server's npm question came as Neovim's *Type
number and Enter* prompt, which took the keys typed next: a `-` of the frontmatter's closing `---` went to the end of
the file, and a Return was lost ([109](109-nvim-chart-typed.png)). Fixed by hand ([110](110-nvim-chart-fixed.png)),
and checked line by line ([111](111-nvim-chart-lines.png)). CMD-759.

The preview drew the bar chart ([112](112-nvim-chart-preview.png)). Beans from 42 to 60, unsaved, and it followed
([113](113-nvim-chart-edited.png)).

**The music sheet**, typed in full with no question, as the answer was already given
([114](114-nvim-music-open.png), [115](115-nvim-music-typed.png)). The first note from `C` to `G`, unsaved, and the
staff's first note moved up ([116](116-nvim-music-edited.png)).

## Notes on the run

- An `:e` with `My\ Notes` in the path, sent through the VM's keyboard, failed, and the keys after it typed
  `notes.md` into the music buffer ([117](117-nvim-markdown.png)); undone with `u`
  ([118](118-nvim-music-undone.png)), and the command typed from a file after that. The test's mistake.
- The VM's clock jumped from 01:56 on the 17th to 18:03 on the 16th during the run; the screenshots' clocks follow it.

## Problems

1. **The server's npm question takes typing** (CMD-759, in the backlog), as on Linux.
2. **An alert in a CRLF file isn't an alert** (CMD-797, new).
