# VS Code, 2026-12-23

The editor test of the VS Code extension, for CMD-841 ([the run](README.md)).

## Linux

| | Version |
|---|---|
| VS Code | 1.150.0 |
| The extension | `editors/vscode` at c9a34b46, packaged as a `.vsix` (it says 1.0.4) with the server in it |
| `compmd-lsp` | built from c9a34b46 (it says 1.4.0) |

VS Code ran with `--disable-workspace-trust`: a folder not trusted yet is another test's (CMD-770).

**Outcome:** every step passes.

### A table with values in its cells (CMD-760): pass

`notes.comp.md` typed into an empty file; the saved file is identical to the document. VS Code's hints are on by
default: the table is laid out around the values, its rows ending about half a character short of the header, as the
README says. Off (`editor.inlayHints.enabled`), the borders line up exactly; on again, as at first; and with the value
edited from 8 to 800, the table followed.

![Typed, hints on](vscode/01-notes-typed-hints-on.png)
![Hints off](vscode/02-hints-off.png)
![Hints on again](vscode/03-hints-on-again.png)
![The value edited](vscode/04-value-edited.png)

### Diagnostics (CMD-753, CMD-754): pass

`::: box {colour=red}` has F008, the squiggle under the whole of `colour` (seen in [06](vscode/06-completion.png)). The
typed `notes.md` has no problem in the list: the two there are of `notes.comp.md`.

![The unknown param](vscode/05-unknown-param.png)
![notes.md, no problem](vscode/14-markdown-alert.png)

### The npm question (CMD-759): pass

`chart.comp.md` typed in a folder with no config: no question, and the saved file is identical to the document. The
import has its warning; the quick fix wrote `compmd.config.json`, said so in a notification, and the warning went.

![Typed, no question](vscode/08-chart-typed-no-question.png)
![The import's warning](vscode/09-import-warning.png)
![The quick fix](vscode/10-quick-fix-offered.png)
![Applied](vscode/11-quick-fix-applied.png)

### The rest: pass

- **Completion** after `{{md.doc.` ([06](vscode/06-completion.png)) and **hover** on `box` ([07](vscode/07-hover.png)).
- **The preview** drew the chart ([12](vscode/12-chart-preview.png)), and followed Beans from 42 to 60, unsaved:

  ![Beans at 60, unsaved](vscode/13-chart-edited.png)
- **Its own check** (`cargo make vscode-check`'s last step, in the container's VS Code): passes.

## Windows

| | Version |
|---|---|
| Windows | 11 Pro 25H2, build 26200.8037 |
| VS Code | 1.149.1, with a profile and extensions folder of the test's own |
| The extension | `editors/vscode` at c9a34b46, packaged as a `win32-x64` `.vsix` (it says 1.0.4) |
| `compmd-lsp` | the release dry run's of c9a34b46 (it says 1.4.0), in the `.vsix` |

**Outcome:** every step passes. VS Code's own notice *Updates Disabled* (it ran as an administrator) covers a corner of
some screenshots.

- **The table** (CMD-760): as on Linux. With hints on its rows end about half a character short, off they are exact,
  and it followed the value from 8 to 800 ([off](windows/vscode-02-hints-off.png),
  [on again](windows/vscode-03-hints-on-again.png)). The saved file is the document, with CRLF line endings.

  ![Typed, hints on](windows/vscode-01-notes-typed-hints-on.png)
  ![The value edited](windows/vscode-04-value-edited.png)
- **Diagnostics** (CMD-753, CMD-754): F008 with the squiggle under the whole of `colour`; no problem for `notes.md`,
  whose lines end with CRLF, where the last run had the broken-link warning (CMD-797).

  ![The unknown param](windows/vscode-05-unknown-param.png)
  ![notes.md, no problem](windows/vscode-14-markdown-alert.png)
- **The npm question** (CMD-759): none asked, and the saved file is the document. The quick fix wrote
  `compmd.config.json` and the warning went ([the warning](windows/vscode-09-import-warning.png),
  [the quick fix](windows/vscode-10-quick-fix-offered.png), [applied](windows/vscode-11-quick-fix-applied.png)).

  ![Typed, no question](windows/vscode-08-chart-typed-no-question.png)
- **The rest:** [completion](windows/vscode-06-completion.png), [hover](windows/vscode-07-hover.png), and
  [the preview](windows/vscode-12-chart-preview.png), which followed Beans from 42 to 60, unsaved:

  ![Beans at 60, unsaved](windows/vscode-13-chart-edited.png)
