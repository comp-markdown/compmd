# Emacs on Windows, 2026-12-17

The editor test of compmd-ts-mode on Windows ([the machine](README.md)).

| | Version |
|---|---|
| Windows | 11 Pro 25H2, build 26200.8037 |
| Emacs | 31.1 (x86_64-w64-mingw32), from winget |
| compmd-ts-mode | 1.0.1 (5ffdb2c), with `package-vc-install`, as its README says |
| The grammars | `compmd`, `compmd-inline` and `cel`, built by `treesit-install-language-grammar` with WinLibs' gcc 16.2.0 |
| `compmd-lsp` | 1.2.1 from npm, on the `PATH` (steps 2 to 4); the mode's own download fetched 1.1.0 (CMD-792) |
| markdown-mode | with `package-install`, as the README says |
| The browser | Edge 159 |

The test's settings (`tools/editor-tests/emacs/init.el`, in `%APPDATA%\.emacs.d\`) turn off `electric-indent-mode`,
which would change the typed text, and the startup screen.

**Outcome:** every step passes, with five problems of Emacs on Windows: the mode's download is a server that needs
the Visual C++ runtime (CMD-792), Eglot's file watching fails with Windows' `find` (CMD-793), the values go after
`eglot-reconnect` (CMD-794), the README doesn't say where to get a C compiler (CMD-795), and a new file shows no
diagnostics until it is saved (CMD-796). Seen again: CMD-760, CMD-768, CMD-769.

## 1. Installation: pass, once a C compiler is there

`package-vc-install` installed compmd-ts-mode 1.0.1 from its repository ([60](60-emacs-vc-prompt.png),
[61](61-emacs-vc-installed.png)). The grammars: `treesit-install-language-grammar` on the clean Windows fails with
*Searching for program: No such file or directory, cc*: Windows has no C compiler, and Emacs doesn't use Visual
Studio's. With WinLibs' gcc on the `PATH` all three built and loaded (CMD-795: the README should say where to get one).

After a restart, `notes.comp.md` opened as *CompMD*, highlighted ([62](62-emacs-after-restart.png)). `M-x eglot`
started the server, and drew the document ([65](65-emacs-drawing.png)), with an error each time Eglot connects:
*Error running timer: (error "File listing failed: FIND: Parameter format not correct")*
([63](63-emacs-eglot.png), [64](64-emacs-backtrace.png)). The server registers file watching, Eglot lists the
project's files with `find`, and on Windows that is `find.exe`, not GNU find. With `find-program` set to Git's GNU
find (by its short path) the error is gone ([68](68-emacs-gnu-find.png), [69](69-emacs-gnu-find-short.png)). Without
it, the server isn't told of changes to files that aren't open (`compmd.config.json`, data files). CMD-793.

After `M-x eglot-reconnect` the drawing came back without the interpolations' values, and neither scrolling nor an
edit brought them back ([66](66-emacs-reconnected.png), [67](67-emacs-scrolled.png), [70](70-emacs-after-edit.png)); a
fresh Emacs draws them ([71](71-emacs-fresh.png)). CMD-794.

`M-x compmd-ts-lsp-install` downloaded `compmd-lsp` 1.1.0 into `.emacs.d\compmd-lsp\` ([72](72-emacs-lsp-install.png)):
the mode pins 1.1.0, whose Windows binary imports `VCRUNTIME140.dll` (`dumpbin /dependents`), so on a Windows without
the runtime it doesn't start (CMD-792). It ran here because Build Tools had brought the runtime back. *Open preview*
opened Edge, the document as written ([73](73-emacs-preview.png)).

## 2. Basic functionality, from scratch: pass

A new `My Notes\emacs\notes.comp.md` ([121](121-emacs-new.png)). The desktop Emacs had no grammars in
`.emacs.d\tree-sitter\` (the first install had built them elsewhere): the mode warned that the `compmd` grammar
failed to load. `M-x treesit-install-language-grammar` for each of the three, and gcc built them
([124](124-emacs-grammar-prompt.png), [125](125-emacs-grammar-compmd.png), [126](126-emacs-ready.png)).

`notes.comp.md` typed into it: highlighted and drawn (`H1` and `H2`, bullets, the table as a box, the box's gutter,
each value after its interpolation). The values in the table push its right border out (CMD-760).

![Typed and drawn](127-emacs-typed.png)

- **Completion** after `{{md.doc.` (`completion-at-point`): `issue`, `plots`, `title`, and CEL's macros
  ([130](130-emacs-completion-path.png)).
- **Diagnostics:** `::: box {colour=red}` in the new, unsaved file: Flymake counts 0
  ([131](131-emacs-diagnostics.png), [132](132-emacs-diagnostics-wait.png)), though the events buffer shows the server
  sent F004 and F008 for it ([133](133-emacs-events.png), [134](134-emacs-events-diagnostics.png)). Saved, Flymake
  shows both ([135](135-emacs-diagnostics-saved.png), [138](138-emacs-diagnostics-list.png)). The cause, shown:
  `eglot-uri-to-path` gives `""` for a file not yet on disk and the path for one that is
  ([136](136-emacs-uri-to-path.png), [137](137-emacs-uri-to-path-existing.png)), because it passes the path through
  `w32-long-file-name`, which returns nil for a missing file; Eglot then finds no buffer for the diagnostics. On Linux
  the diagnostics show unsaved. CMD-796.
- **Hover** (ElDoc on `box`): where it comes from, what it does, its params ([139](139-emacs-hover.png)).
- **Formatting** (`eglot-format-buffer`), then saved: 556 bytes, 30 CRLF line endings and no bare LF, the table
  padded ([140](140-emacs-formatted.png)). After the edit the frontmatter shows in the grammar's red, not the
  drawing's grey (CMD-769).
- **A plain `notes.md`**: markdown-mode installed with `package-install` ([141](141-emacs-markdown-mode-install.png),
  [142](142-emacs-markdown-mode-installed.png)), then a new `notes.md` typed ([143](143-emacs-markdown-open.png)):
  drawn (checkboxes, the table, the quote), with the code action *Read as CompMD*
  ([144](144-emacs-markdown-typed.png), [145](145-emacs-markdown-saved.png)). No warning on `[!NOTE]`
  ([146](146-emacs-markdown-diagnostics.png)): Emacs sends the text with LF, and the server published an empty list
  for it ([147](147-emacs-markdown-events.png)). The other editors, which send CRLF, show CMD-797.

## 3. Preview: pass

*Open preview* (`C-c C-p`), in step 1 ([73](73-emacs-preview.png)) and for the chart below.

## 4. Live editing beside the preview: pass

**The chart.** The new `chart.comp.md` opened in *Markdown*, as markdown-mode had just been installed (CMD-768,
[148](148-emacs-chart-file.png)); after a restart, *CompMD* ([149](149-emacs-chart-restarted.png),
[150](150-emacs-chart-eglot.png)). Typed with no question in the minibuffer and no key lost
([151](151-emacs-chart-typed.png)). Saved, the import has the warning and the code action *Add npm for
`@comp-markdown` to compmd.config.json* ([152](152-emacs-chart-saved.png), [153](153-emacs-chart-offer.png)), which
was taken. The preview drew the bar chart ([154](154-emacs-chart-preview.png)); Beans from 42 to 60, unsaved, and it
followed ([155](155-emacs-chart-edited.png)).

**The music sheet** ([156](156-emacs-music-typed.png)): the first note from `C` to `G`, unsaved, and the staff's first
note moved up ([157](157-emacs-music-edited.png)).

## Notes on the run

- The VM's `~\.emacs`, written by the first install (its `custom-set-variables`), shadows `.emacs.d\init.el`, so
  Emacs loaded only `.emacs` (`user-init-file`). A line loading `init.el` was added to it for the test's settings
  ([122](122-emacs-init.png), [123](123-emacs-restarted.png)). A writer with both files meets the same, which is
  Emacs's own rule.
- `M-:` with a long expression typed through the VM's keyboard lost its end; shorter ones were used.
- The find error showed again with each connection (126, 150) until `find-program` was set.

## Problems

1. **The mode downloads `compmd-lsp` 1.1.0, which needs the Visual C++ runtime on Windows** (CMD-792, new).
2. **Eglot's file watching fails with Windows' `find.exe`** (CMD-793, new).
3. **The values are gone after `eglot-reconnect`** (CMD-794, new; not yet known whether only on Windows).
4. **The README doesn't say where to get a C compiler on Windows** (CMD-795, new).
5. **A new file shows no diagnostics until it is saved** (CMD-796, new): Eglot's `eglot-uri-to-path` on Windows.

Seen again, in the backlog:

6. **A value in a table cell pushes its border out** (CMD-760).
7. **After installing markdown-mode, `.comp.md` files open in Markdown until a restart** (CMD-768).
8. **An edit drops the frontmatter's grey** (CMD-769).
