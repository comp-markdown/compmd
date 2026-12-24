# Helix, 2026-12-24

The editor test of the Helix drafts (`editors/helix`) with the released server, for CMD-850 ([the run](README.md)).

## Linux

| | Version |
|---|---|
| Helix | 25.07.1, in an xterm under tmux |
| The drafts | `editors/helix`, unchanged since the last run |
| The grammars | `compmd` and `compmd_inline`, from `hx --grammar fetch` and `hx --grammar build` |
| `compmd-lsp` | 1.5.0, `npm i -g @compmd/lsp`, the one `hx --health compmd` finds |

**Outcome:** every step passes. `gotmpl`, one of Helix's own grammars, can't be fetched, as in the earlier runs.

- **A table with values in its cells:** no change, as expected: Helix doesn't draw a document. With
  `:set lsp.display-inlay-hints true` the values show in the text, and followed the one edited from 8 to 800. The saved
  file differs from the document in that value, in the two rows `:format` pads, and in an empty line at its end, from the
  test's way of typing.

  ![Typed, hints off](helix/01-notes-typed-hints-off.png)
  ![Hints on](helix/02-hints-on.png)
  ![The value edited](helix/03-value-edited.png)
- **Diagnostics:** `::: box {colour=red}` has F008, the whole of `colour` underlined. The picker lists nothing for the
  typed `notes.md`.

  ![The unknown param](helix/06-diagnostics-picker.png)
  ![notes.md, no diagnostic](helix/16-markdown-alert.png)
- **No npm question:** `chart.comp.md` typed in a folder with no configuration: nothing asked, and the saved file is the
  document's, but for the empty line at its end. The import has its [warning](helix/10-import-warning.png); the
  [code action](helix/11-quick-fix-offered.png) wrote `compmd.config.json`, and the warning went.

  ![Typed, no question](helix/09-chart-typed-no-question.png)
  ![The quick fix applied](helix/12-quick-fix-applied.png)
- **The rest:** [completion](helix/08-completion.png) after `{{md.doc.`, [hover](helix/07-hover.png) on `box`, and
  [the preview](helix/14-chart-preview.png), which followed Beans from 42 to 60, unsaved:

  ![Beans at 60, unsaved](helix/15-chart-edited.png)

## Windows

| | Version |
|---|---|
| Windows | 11 Pro 25H2, build 26200 |
| Helix | 25.07.1 (a05c151b), in Windows Terminal |
| The drafts and grammars | from the earlier runs |
| `compmd-lsp` | 1.5.0, `npm i -g @compmd/lsp` (checked on the running process) |

**Outcome:** every step passes.

- **A table with values in its cells:** no change, as expected. The values followed the one edited from 8 to 800. The
  saved file has CRLF line endings, and differs from the document as on Linux
  ([hints off](windows/helix-01-notes-typed-hints-off.png), [formatted](windows/helix-04-formatted-hints-off.png)).

  ![Hints on](windows/helix-02-hints-on.png)
  ![The value edited](windows/helix-03-value-edited.png)
- **Diagnostics:** the whole of `colour` is underlined ([the picker](windows/helix-06-diagnostics-picker.png)), and the
  picker lists nothing for `notes.md`.

  ![The unknown param](windows/helix-05-unknown-param.png)
  ![notes.md, no diagnostic](windows/helix-16-markdown-alert.png)
- **No npm question:** nothing asked; the saved file is the document's, but for the empty line at its end. The code action
  wrote `compmd.config.json` and the warning went ([the warning](windows/helix-10-import-warning.png),
  [the quick fix](windows/helix-11-quick-fix-offered.png), [applied](windows/helix-12-quick-fix-applied.png)).

  ![Typed, no question](windows/helix-09-chart-typed-no-question.png)
- **The rest:** [completion](windows/helix-08-completion.png), [hover](windows/helix-07-hover.png), and
  [the preview](windows/helix-14-chart-preview.png), which followed Beans from 42 to 60, unsaved:

  ![Beans at 60, unsaved](windows/helix-15-chart-edited.png)
