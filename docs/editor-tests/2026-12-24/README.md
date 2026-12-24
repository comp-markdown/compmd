# Linux and Windows, 2026-12-24: the released CompMD 1.5.0

CompMD 1.5.0 and the editors' releases on it, tested in every supported editor after the release, for CMD-850, with the
kit in `tools/editor-tests/`. The steps are the [last run](../2026-12-23/README.md)'s, which tested builds of `main`. Here
everything of CompMD's is what was published, installed as each README tells a writer to.

| Editor | Linux | Windows |
|---|---|---|
| [VS Code](vscode.md), extension 1.0.5 | pass | pass |
| [Zed](zed.md), extension 1.0.0 | pass | pass |
| [Emacs](emacs.md), compmd-ts-mode 1.0.3 | pass, one known problem seen again (CMD-847) | pass, two known problems of Eglot's (CMD-793, CMD-796) |
| [Neovim](neovim.md), compmd.nvim 1.0.2, no other plugin that draws Markdown | pass, with small problem 2 below | the same |
| [Neovim in LazyVim](neovim.md#in-lazyvim), its Markdown extra on | **fail**: a `.md` file's tables are drawn twice (CMD-851) | not tested |
| [Helix](helix.md), the drafts | pass | pass |

## What was tested

| | Result |
|---|---|
| **Installation** | The released versions installed in every editor, and the server is 1.5.0 in all: from the extension in VS Code, downloaded by Zed's extension and by compmd-ts-mode on Linux, from npm elsewhere. |
| **A table with values in its cells**, with inlay hints on and off, and a value edited | Lines up as far as each README says: exact in Neovim, a few pixels short in Emacs and about half a character in VS Code while hints are on, exact in all three while they are off. Zed and Helix don't draw tables. |
| **The fix of CMD-844** (Emacs) | A file opened after the quick fix has created `compmd.config.json` has the server of the folder's other files, on both systems. |
| **The fix of CMD-845** (Neovim) | The table is laid out again right after hints are switched off, with the cursor still, on both systems. |
| **An unknown param** | The mark is under the whole of `colour` in every editor. |
| **`[!NOTE]` in a `.md`** | No broken-link warning in any editor, with CRLF line endings too. |
| **`chart.comp.md` typed in a folder with no configuration** | In every editor nothing is asked and no key is lost. The import's quick fix writes `compmd.config.json`. |
| **The rest** | Highlighting, drawing, completion, hover, formatting, the preview, and a chart edited beside it, unsaved: all work, in all ten. |

## Problems

**Missed by this run, and found by the maintainer after it: CMD-851.** In LazyVim with its Markdown extra, a `.md` file's
tables are drawn twice, by compmd.nvim and by render-markdown.nvim. The run had a bare Neovim, with no other plugin that
draws Markdown. The LazyVim row above was added after it, on Linux only; the kit now has LazyVim as a step.

New, both small, both also in the screenshots of 2026-12-23, whose report doesn't mention them. Neither has a task yet:

1. **The warning on `{{` that isn't followed by a path (W106) marks a point, not the braces.** The processor gives it only
   the place where `{{` starts, so each editor widens it its own way: VS Code puts the squiggle around the first brace,
   Emacs under the space before it ([VS Code](vscode/06-completion.png), [Emacs](emacs/07-completion.png), the last line
   typed). An unknown param had the same before CMD-753.
2. **Neovim: the frontmatter's rules end two columns short** after the last diagnostic goes, since the sign column goes with
   it and the rules keep their old width. ([neovim.md](neovim.md#the-frontmatters-rules-end-short))

Seen again:

- **CMD-847, Emacs:** the end of a file just typed is drawn late, on Linux.
- **CMD-793 and CMD-796, Emacs on Windows:** both Eglot's, skipped by the maintainer.

## The machines

- **Linux:** Debian 13, a new container for each editor (`tools/editor-tests/`).
- **Windows:** 11 Pro 25H2 (build 26200) in `dockur/windows`, the machine of the
  [earlier runs](../2026-12-16/windows/README.md) with the editors it had. CompMD's parts were updated to the released ones;
  the Zed extension, the Helix drafts and the grammars are the earlier runs'. Files in new folders under
  `C:\Users\writer\My Notes\850\`. The previews open in Edge, whose *Restore pages* notice, from being closed by the test
  between editors, covers a corner of the page. The run's launchers and VS Code's profile are left in
  `C:\Users\writer\run-850\`.

One container ran at a time, with at most 4 CPUs and 8 GB. All are stopped.

Not part of this run: VSCodium, and the editors' own checks (`check.el`, `lint.el`, VS Code's and Neovim's).
