# Emacs, 2026-12-24

The editor test of the released compmd-ts-mode, for CMD-850 ([the run](README.md)).

## Linux

| | Version |
|---|---|
| Emacs | 30.1 |
| compmd-ts-mode | 1.0.3 (9be82bf), with `package-vc-install` from `comp-markdown/compmd-ts-mode`: MELPA doesn't list it yet (CMD-481) |
| markdown-mode | 2.8 |
| The grammars | `compmd`, `compmd-inline` and `cel`, from the mode's `test/install-grammars.el` |
| `compmd-lsp` | 1.5.0, downloaded by the mode (checked on the running process) |

The mode, markdown-mode and the grammars were installed in a batch Emacs, with the commands the README gives.

**Outcome:** every step passes, and the fix of CMD-844 holds. One known problem was seen again: the end of a file just
typed is drawn late (CMD-847).

- **The server:** none was on the `PATH`. `M-x eglot` offered to download the latest release; after *yes*, 1.5.0 was put
  in `~/.emacs.d/compmd-lsp/` and Eglot connected.

  ![The offer](emacs/00-eglot-offer.png)
  ![Connected](emacs/01-eglot-started.png)
- **A table with values in its cells:** with hints on, the rows' right border is a few pixels short, from the hints'
  smaller text, as the README says; off, it is exact; [on again](emacs/04-hints-on-again.png), as at first; and with the
  value edited from 8 to 800, the table followed. The saved file differs from the document only in the padded header and
  delimiter rows.

  ![Typed, hints on](emacs/02-notes-typed-hints-on.png)
  ![Hints off](emacs/03-hints-off.png)
  ![The value edited](emacs/05-value-edited.png)
- **Diagnostics:** `::: box {colour=red}` has F008, only `colour` underlined. `notes.md` has none.

  ![The unknown param](emacs/06-unknown-param.png)
- **No npm question:** `chart.comp.md` typed in a folder with no configuration: nothing asked, and the saved file is
  identical to the document. The import has its [warning](emacs/09-import-warning.png);
  [`M-x eglot-code-actions`](emacs/10-quick-fix-offered.png) wrote `compmd.config.json`, and the warning went.

  ![Typed, no question](emacs/08-chart-typed-no-question.png)
  ![The quick fix applied](emacs/11-quick-fix-applied.png)
- **A file opened after the quick fix** (CMD-844): `notes.md` has the server the two other files have, one process for
  all three, and is drawn.

  ![notes.md served and drawn](emacs/15-markdown-served.png)
- **The rest:** [completion](emacs/07-completion.png) after `{{md.doc.`, [hover](emacs/16-hover.png) on `box`, and the
  preview, which followed Beans from 42 to 60, unsaved:

  ![Beans at 42](emacs/13a-chart-at-42.png)
  ![Beans at 60, unsaved](emacs/13-chart-edited.png)

**The late drawing** (CMD-847): 2 seconds after `notes.md` was typed and the list of diagnostics opened, the table's last
row and the alert weren't drawn yet. They were when the file was next looked at, above.

![The end of notes.md not drawn yet](emacs/14-markdown-alert.png)

## Windows

| | Version |
|---|---|
| Windows | 11 Pro 25H2, build 26200 |
| Emacs | 31.1 |
| compmd-ts-mode | 1.0.3 (9be82bf), with `package-vc-install`, in place of the 1.0.1 of the run of 2026-12-16 |
| markdown-mode and the grammars | 2.8, and the grammars of the earlier runs |
| `compmd-lsp` | 1.5.0, `npm i -g @compmd/lsp` (checked on the running process) |

**Outcome:** every step passes, and the fix of CMD-844 holds. The two known problems of Eglot's on Windows, skipped by the
maintainer, were seen again (CMD-793, CMD-796).

- **A table with values in its cells:** as on Linux: exact with hints off, the rows about 10 pixels short with hints on
  ([on again](windows/emacs-04-hints-on-again.png)). The saved file has CRLF line endings, and differs from the document
  only in the two padded rows.

  ![Typed, hints on](windows/emacs-02-notes-typed-hints-on.png)
  ![Hints off](windows/emacs-03-hints-off.png)
  ![The value edited](windows/emacs-05-value-edited.png)
- **Diagnostics:** F008 with only `colour` underlined; none for `notes.md`.

  ![The unknown param](windows/emacs-06-unknown-param.png)
- **No npm question:** nothing asked, and the saved file is the document. The code action wrote `compmd.config.json`
  ([offered](windows/emacs-10-quick-fix-offered.png), [applied](windows/emacs-11-quick-fix-applied.png)). The import's
  warning isn't shown after the first save ([09](windows/emacs-09-import-warning.png)): CMD-796.

  ![Typed, no question](windows/emacs-08-chart-typed-no-question.png)
- **A file opened after the quick fix** (CMD-844): `notes.md` has the server of the other two files, one process for all
  three, and is drawn.

  ![notes.md served and drawn](windows/emacs-14-markdown-alert.png)
- **The rest:** [completion](windows/emacs-07-completion.png), [hover](windows/emacs-16-hover.png), and
  [the preview](windows/emacs-12-chart-preview.png), which followed Beans from 42 to 60, unsaved:

  ![Beans at 60, unsaved](windows/emacs-13-chart-edited.png)

*File listing failed: FIND: Parameter format not correct* shows when Eglot connects
([01](windows/emacs-01-eglot-started.png)): CMD-793.

The test's own time limit stopped the steps while `notes.md` was being typed. In the same Emacs, the text typed so far was
removed and the steps went on from there.
