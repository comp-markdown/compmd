# Linux and Windows, 2026-12-23

The changes waiting for CompMD 1.5.0, tested in every supported editor before the release, for CMD-841, with the kit in
`tools/editor-tests/`. Everything of CompMD's is built from `main` at c9a34b46.

| Editor | Linux | Windows |
|---|---|---|
| [VS Code](vscode.md) | pass | pass |
| [Zed](zed.md) | pass | pass |
| [Emacs](emacs.md) | pass, its one new problem (1) fixed and tested again | the same |
| [Neovim](neovim.md) | pass, its one problem (2) fixed and tested again | the same |
| [Helix](helix.md) | pass | pass |

## What was tested

| | Result |
|---|---|
| **The npm question is gone** (CMD-759): `chart.comp.md` typed in a folder with no configuration | In every editor nothing is asked and no key is lost. The import has its warning, and its quick fix writes `compmd.config.json`. |
| **A table with values in its cells** (CMD-760), with inlay hints on, off and on again, and a value edited | Lines up as far as each README says: exact in Neovim, a few pixels short in Emacs and about half a character in VS Code while hints are on, exact in all three while they are off, but for problem 2. Zed and Helix don't draw tables, and haven't changed. |
| **An unknown param** (CMD-753) | The mark is under the whole of `colour` in every editor. |
| **`[!NOTE]` in a `.md`** (CMD-754) | No broken-link warning in any editor, with CRLF line endings too (CMD-797). |
| **The rest** | Highlighting, drawing, completion, hover, formatting, the preview, and a chart edited beside it, unsaved: all work. |
| **The editors' own checks**, on Linux | Emacs's `check.el` and `lint.el`, VS Code's and Neovim's checks pass. |

## Problems

1. **Emacs: a file opened after the quick fix has no server.** The quick fix creates `compmd.config.json`, which changes
   the folder's project for Emacs, so Eglot doesn't find the server it already runs. `M-x eglot` again starts one. On both
   systems. **Fixed by CMD-844.** ([emacs.md](emacs.md))
2. **Neovim: a table keeps the hints' layout after they are switched off,** until the cursor moves. Neovim has no event
   for the switch; the plugin's code says so, its README doesn't. On both systems. **Fixed by CMD-845.**
   ([neovim.md](neovim.md))

### After the fixes

The steps of Emacs and Neovim were run again on both systems the same day, with `editors/` at 5b2c1fe and the same
`compmd-lsp`, in new folders with no configuration. Both problems are gone. The files saved and the configurations
written are as in the first run. Of the other steps' screenshots only some were looked at, and none shows a new problem
but the late drawing below.

- **Emacs:** `notes.md`, opened after the quick fix, has the server the other two files have, one process for all three,
  and is drawn.
- **Neovim:** the table's box is exact right after the switch to off, with the cursor still.

Two things of this second run:

- **In Emacs on Linux the drawing was late once:** 2 seconds after `notes.md` was typed and the list of diagnostics
  opened, the table's last row and the alert weren't drawn yet. After the next command they were. The cause isn't known.
- **The live edit beside the preview was seen in two of the four.** In Neovim on Linux the chart followed Beans to 60,
  unsaved. In Emacs on Windows the jump to the line was lost just after the window was snapped, so *60* was typed at the
  document's end, where the preview showed it, unsaved. In Emacs on Linux and Neovim on Windows the browser wasn't on
  the screen. The first run saw it in all four.

Seen again on Windows, and skipped by the maintainer: CMD-793 and CMD-796, both Eglot's. The late diagnostics of
CMD-796 last longer than its text says: until the first edit after the save, not until the save.

## The machines

- **Linux:** Debian 13, one container for each editor (`tools/editor-tests/`).
- **Windows:** 11 Pro 25H2 (build 26200.8037) in `dockur/windows`, the machine of the
  [last run](../2026-12-16/windows/README.md) with the editors it had. The run's server, mode, plugin and extension were
  put beside what was installed, and first on the `PATH` for the editor under test only. Files in new folders under
  `C:\Users\writer\My Notes\841\`. The previews open in Edge 159, whose *Restore pages* notice, from being closed by the
  test between editors, covers a corner of the page. The run's own files are left in `C:\Users\writer\run-841\`,
  the second run's in `C:\Users\writer\My Notes\rerun\`.

One container ran at a time, with at most 4 CPUs and 8 GB. All are stopped.

`compmd-lsp` is built from c9a34b46 on Linux; on Windows it is the one the release dry run built from the same commit
(run 51278588841). Both still say 1.4.0.

VSCodium wasn't part of this run.
