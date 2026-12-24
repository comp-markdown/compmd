# VS Code, 2026-12-24

The editor test of the released VS Code extension, for CMD-850 ([the run](README.md)).

## Linux

| | Version |
|---|---|
| VS Code | 1.150.0 |
| The extension | 1.0.5, from the Marketplace: `code --install-extension comp-markdown.compmd` |
| `compmd-lsp` | 1.5.0, the one in the extension (checked on the running process) |

VS Code ran with `--disable-workspace-trust`, as in the last run.

**Outcome:** every step passes.

- **A table with values in its cells:** `notes.comp.md` typed into an empty file; the saved file is identical to the
  document. With hints on, the rows end about half a character short of the header, as the README says; off, the borders
  line up exactly; on again, as at first; and with the value edited from 8 to 800, the table followed
  ([on again](vscode/03-hints-on-again.png)).

  ![Typed, hints on](vscode/01-notes-typed-hints-on.png)
  ![Hints off](vscode/02-hints-off.png)
  ![The value edited](vscode/04-value-edited.png)
- **Diagnostics:** `::: box {colour=red}` has F008 ([the list](vscode/05-unknown-param.png)), the squiggle under the whole
  of `colour`. The typed `notes.md` has no problem in the list: the two there are of `notes.comp.md`.

  ![The squiggle, and completion](vscode/06-completion.png)
  ![notes.md, no problem](vscode/14-markdown-alert.png)
- **No npm question:** `chart.comp.md` typed in a folder with no configuration: nothing asked, and the saved file is
  identical to the document. The import has its [warning](vscode/09-import-warning.png); the
  [quick fix](vscode/10-quick-fix-offered.png) wrote `compmd.config.json`, said so, and the warning went.

  ![Typed, no question](vscode/08-chart-typed-no-question.png)
  ![The quick fix applied](vscode/11-quick-fix-applied.png)
- **The rest:** completion after `{{md.doc.` (above), [hover](vscode/07-hover.png) on `box`, and
  [the preview](vscode/12-chart-preview.png), which followed Beans from 42 to 60, unsaved:

  ![Beans at 60, unsaved](vscode/13-chart-edited.png)

## Windows

| | Version |
|---|---|
| Windows | 11 Pro 25H2, build 26200 |
| VS Code | 1.149.1, with a profile and extensions folder of the test's own |
| The extension | 1.0.5 for `win32-x64`, from the Marketplace |
| `compmd-lsp` | 1.5.0, the one in the extension |

**Outcome:** every step passes. VS Code's own notice *Updates Disabled* (it ran as an administrator) covers a corner of
the screenshots, and in two of them so does one of Windows' own, for OneDrive.

- **A table with values in its cells:** as on Linux ([on again](windows/vscode-03-hints-on-again.png)). The saved file is
  the document, with CRLF line endings.

  ![Typed, hints on](windows/vscode-01-notes-typed-hints-on.png)
  ![Hints off](windows/vscode-02-hints-off.png)
  ![The value edited](windows/vscode-04-value-edited.png)
- **Diagnostics:** F008 ([the list](windows/vscode-05-unknown-param.png)), the squiggle under the whole of `colour`
  ([06](windows/vscode-06-completion.png)). No problem for `notes.md`, whose lines end with CRLF.

  ![notes.md, no problem](windows/vscode-14-markdown-alert.png)
- **No npm question:** nothing asked, and the saved file is the document. The quick fix wrote `compmd.config.json` and the
  warning went ([the warning](windows/vscode-09-import-warning.png),
  [the quick fix](windows/vscode-10-quick-fix-offered.png), [applied](windows/vscode-11-quick-fix-applied.png)).

  ![Typed, no question](windows/vscode-08-chart-typed-no-question.png)
- **The rest:** [completion](windows/vscode-06-completion.png), [hover](windows/vscode-07-hover.png), and
  [the preview](windows/vscode-12-chart-preview.png), which followed Beans from 42 to 60, unsaved:

  ![Beans at 60, unsaved](windows/vscode-13-chart-edited.png)
