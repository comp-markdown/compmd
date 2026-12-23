# Emacs, 2026-12-23

The editor test of compmd-ts-mode, for CMD-841 ([the run](README.md)).

## Linux

| | Version |
|---|---|
| Emacs | 30.1 |
| compmd-ts-mode | `editors/emacs` at c9a34b46 (it says 1.0.2) |
| markdown-mode | 2.8 |
| The grammars | `compmd`, `compmd-inline` and `cel`, from `test/install-grammars.el` |
| `compmd-lsp` | built from c9a34b46 (it says 1.4.0), on the `PATH` |

**Outcome:** the changes pass, with one new problem: after the quick fix creates `compmd.config.json`, a file opened
later in the folder has no server until `M-x eglot` is run again.

### A table with values in its cells (CMD-760): pass

`notes.comp.md` typed into a new file. Eglot's hints are on by default: the table is laid out around the values, its
rows' right border a few pixels short, from the hints' smaller text, as the README says. Off
(`M-x eglot-inlay-hints-mode`), the border is exact; on again, as at first; and the value edited from 8 to 800, the
table followed. The saved file differs from the document only in the padded header and delimiter rows.

![Typed, hints on](emacs/02-notes-typed-hints-on.png)
![Hints off](emacs/03-hints-off.png)
![Hints on again](emacs/04-hints-on-again.png)
![The value edited](emacs/05-value-edited.png)

### Diagnostics (CMD-753, CMD-754): pass

`::: box {colour=red}` has F008, only `colour` underlined. `notes.md`, once it had a server (below), has no diagnostic
on `[!NOTE]`.

![The unknown param](emacs/06-unknown-param.png)
![notes.md, no diagnostic](emacs/15-markdown-alert-eglot-again.png)

### The npm question (CMD-759): pass

`chart.comp.md` typed in a folder with no config: no question, and the saved file is identical to the document. The
import has its warning; `M-x eglot-code-actions` wrote `compmd.config.json`, and the warning went.

![Typed, no question](emacs/08-chart-typed-no-question.png)
![The import's warning](emacs/09-import-warning.png)
![The quick fix](emacs/10-quick-fix-offered.png)
![Applied](emacs/11-quick-fix-applied.png)

**New: a file opened after the quick fix has no server.** `notes.md`, opened next in the same folder, wasn't managed by
Eglot. Before the config exists, Emacs's project for the folder is `(transient . "/home/writer/notes/")`; after, it is
`(vc nil "~/notes/")`. Eglot looks its server up by the project, so it doesn't find the one running. `M-x eglot` again
starts one.

![notes.md without a server](emacs/14-markdown-alert.png)

**Fixed by CMD-844,** and tested again with `editors/emacs` at 5b2c1fe: `notes.md` has the server the folder already had.

![notes.md served and drawn, after the fix](emacs/17-markdown-served-after-the-fix.png)

### The rest: pass

- **Completion** after `{{md.doc.` ([07](emacs/07-completion.png)) and **hover** on `box`, in ElDoc's buffer
  ([16](emacs/16-hover.png)).
- **The preview** drew the chart ([12](emacs/12-chart-preview.png)), and followed Beans from 42 to 60, unsaved:

  ![Beans at 60, unsaved](emacs/13-chart-edited.png)
- **Its own checks:** `test/lint.el` (package-lint, checkdoc, byte-compile) finds nothing but its three accepted
  warnings, and `test/check.el` holds, the checks of a table with hints on and off among them. As it exits, Eglot logs
  that the server's sentinel hasn't run and that the server ended with status 9; no check fails.

## Windows

| | Version |
|---|---|
| Windows | 11 Pro 25H2, build 26200.8037 |
| Emacs | 31.1 |
| compmd-ts-mode | `editors/emacs` at c9a34b46 (it says 1.0.2) |
| markdown-mode and the grammars | 2.8, and the grammars of the last run |
| `compmd-lsp` | the release dry run's of c9a34b46 (it says 1.4.0), first on the `PATH` (checked on the running process) |

**Outcome:** the changes pass, with the same new problem as on Linux, and two known ones the maintainer has skipped
(CMD-793, CMD-796).

- **The table** (CMD-760): as on Linux. Off, its border is exact; on, its rows end about 10 pixels short, from the hints'
  smaller text; and it followed the value from 8 to 800 ([off](windows/emacs-03-hints-off.png),
  [on again](windows/emacs-04-hints-on-again.png)). The saved file has CRLF line endings, and differs from the document
  only in the two padded rows.

  ![Typed, hints on](windows/emacs-02-notes-typed-hints-on.png)
  ![The value edited](windows/emacs-05-value-edited.png)
- **Diagnostics** (CMD-753, CMD-754): F008 with only `colour` underlined; no diagnostic for `notes.md`, once it had a
  server.

  ![The unknown param](windows/emacs-06-unknown-param.png)
  ![notes.md, no diagnostic](windows/emacs-15-markdown-alert-eglot-again.png)
- **The npm question** (CMD-759): none asked, and the saved file is the document. The code action wrote
  `compmd.config.json` ([offered](windows/emacs-10-quick-fix-offered.png),
  [applied](windows/emacs-11-quick-fix-applied.png)).

  ![Typed, no question](windows/emacs-08-chart-typed-no-question.png)
- **The rest:** [completion](windows/emacs-07-completion.png), [hover](windows/emacs-16-hover.png), and
  [the preview](windows/emacs-12-chart-preview.png), which followed Beans from 42 to 60, unsaved:

  ![Beans at 60, unsaved](windows/emacs-13-chart-edited.png)

**A file opened after the quick fix has no server**, as on Linux: `notes.md` had none, and all three files' project had
become `(vc nil "c:/Users/writer/My Notes/841/emacs/")`. `M-x eglot` again started one.

![notes.md without a server](windows/emacs-14-markdown-alert.png)

After CMD-844's fix it has the server of the other two files:

![notes.md served and drawn, after the fix](windows/emacs-20-markdown-served-after-the-fix.png)

**The import's warning came late**, which is CMD-796: on Windows, Eglot drops the diagnostics of a file not on disk yet.
Its quick fix was offered all along. In a new folder, the warning wasn't there 10 seconds after the first save, and
came with the next edit. CMD-796's own text says a save is enough; here it wasn't.

![10 seconds after the first save: no warning](windows/emacs-18-warning-10-seconds-after-save.png)
![After an edit: one warning](windows/emacs-19-warning-after-an-edit.png)

*File listing failed: FIND: Parameter format not correct* shows when Eglot connects
([01](windows/emacs-01-eglot-started.png)): CMD-793.
