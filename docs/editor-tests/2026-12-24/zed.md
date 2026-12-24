# Zed, 2026-12-24

The editor test of the Zed extension with the released server, for CMD-850 ([the run](README.md)).

## Linux

| | Version |
|---|---|
| Zed | 1.32.0, on Mesa's software Vulkan |
| The extension | `comp-markdown/zed-compmd` v1.0.0 (09bd26a), as a dev extension |
| `compmd-lsp` | 1.5.0, downloaded by the extension (checked on the running process) |

**Outcome:** every step passes. No `compmd-lsp` was on the `PATH`: the extension downloaded the latest release itself. It
installed as in the earlier runs ([01](zed/01-dev-extension-folder.png), [02](zed/02-extension-installed.png)).

- **A table with values in its cells:** no change, as expected: Zed doesn't draw a document. The hints, off by default,
  show in the text with *editor: toggle inlay hints*, and followed the value edited from 8 to 800. The saved file differs
  from the document in that value and in the two rows formatting pads.

  ![Typed, hints off](zed/03-notes-typed-hints-off.png)
  ![Hints on](zed/04-hints-on.png)
  ![The value edited](zed/05-value-edited.png)
- **Diagnostics:** `::: box {colour=red}` has F008, the squiggle under the whole of `colour`. The typed `notes.md` adds
  nothing to the status bar's count (one error and one warning, both of `notes.comp.md`).

  ![The diagnostics](zed/07-diagnostics-panel.png)
  ![notes.md, nothing new](zed/17-markdown-alert.png)
- **No npm question:** `chart.comp.md` typed in a folder with no configuration: nothing asked, and the saved file is
  identical to the document. The import has its [warning](zed/11-import-warning.png); the
  [code action](zed/12-quick-fix-offered.png) wrote `compmd.config.json`, and the warning went.

  ![Typed, no question](zed/10-chart-typed-no-question.png)
  ![The quick fix applied](zed/13-quick-fix-applied.png)
- **The rest:** [completion](zed/09-completion.png) after `{{md.doc.`, [hover](zed/08-hover.png) on `box`, and
  [the preview](zed/15-chart-preview.png), which followed Beans from 42 to 60, unsaved:

  ![Beans at 60, unsaved](zed/16-chart-edited.png)

## Windows

| | Version |
|---|---|
| Windows | 11 Pro 25H2, build 26200 |
| Zed | 1.33.0 |
| The extension | `comp-markdown/zed-compmd` v1.0.0 (09bd26a), as a dev extension, from the earlier runs |
| `compmd-lsp` | 1.5.0, `npm i -g @compmd/lsp`, found on the `PATH` (checked on the running process) |

**Outcome:** every step passes. The files were made empty first and opened in Zed. Zed also opened the two folders of the
earlier runs again, each with a server of its own.

- **A table with values in its cells:** no change, as expected. The hints followed the value edited from 8 to 800. The
  saved file has CRLF line endings, and differs from the document in that value and the two padded rows
  ([hints off](windows/zed-01-notes-typed-hints-off.png), [saved](windows/zed-04-saved-hints-off.png)).

  ![Hints on](windows/zed-02-hints-on.png)
  ![The value edited](windows/zed-03-value-edited.png)
- **Diagnostics:** the squiggle is under the whole of `colour`. `notes.md`, with CRLF line endings, has no mark on
  `[!NOTE]`; the status bar's error and warning are both of `notes.comp.md`.

  ![The unknown param](windows/zed-05-unknown-param.png)
  ![notes.md, no mark](windows/zed-15-markdown-alert.png)
- **No npm question:** nothing asked, and the saved file is the document. The code action wrote `compmd.config.json` and
  the warning went ([the warning](windows/zed-09-import-warning.png),
  [the quick fix](windows/zed-10-quick-fix-offered.png), [applied](windows/zed-11-quick-fix-applied.png)).

  ![Typed, no question](windows/zed-08-chart-typed-no-question.png)
- **The rest:** [completion](windows/zed-07-completion.png), [hover](windows/zed-06-hover.png), and
  [the preview](windows/zed-13-chart-preview.png), which followed Beans from 42 to 60, unsaved:

  ![Beans at 60, unsaved](windows/zed-14-chart-edited.png)
