# Helix, 2026-12-23

The editor test of the Helix drafts (`editors/helix`), for CMD-841 ([the run](README.md)).

## Linux

| | Version |
|---|---|
| Helix | 25.07.1, in an xterm under tmux |
| The drafts | `editors/helix`, unchanged since the last run |
| The grammars | `compmd` and `compmd_inline` at 298adbb, from `hx --grammar fetch` and `hx --grammar build` |
| `compmd-lsp` | built from c9a34b46 (it says 1.4.0), on the `PATH` |

**Outcome:** every step passes. `gotmpl`, one of Helix's own grammars, can't be fetched, as in the earlier runs.

### A table with values in its cells (CMD-760): no change, as expected

Helix doesn't draw a document, so nothing is laid out around the values. With `:set lsp.display-inlay-hints true` they
show in the text, and followed the value edited from 8 to 800. The saved file differs from the document in that value,
in the two rows `:format` pads, and in an empty line at its end, from the test's way of typing.

![Typed, hints off](helix/01-notes-typed-hints-off.png)
![The value edited, hints on](helix/03-value-edited.png)

### Diagnostics (CMD-753, CMD-754): pass

`::: box {colour=red}` has F008, the whole of `colour` underlined. The picker lists nothing for the typed `notes.md`.

![The unknown param](helix/06-diagnostics-picker.png)
![notes.md, no diagnostic](helix/16-markdown-alert.png)

### The npm question (CMD-759): pass

`chart.comp.md` typed in a folder with no config: no question, and the saved file is the document's, but for the empty
line at its end. The import has its warning; the code action wrote `compmd.config.json`, and the warning went.

![Typed, no question](helix/09-chart-typed-no-question.png)
![The import's warning](helix/10-import-warning.png)
![The quick fix](helix/11-quick-fix-offered.png)
![Applied](helix/12-quick-fix-applied.png)

### The rest: pass

- **Completion** after `{{md.doc.` ([08](helix/08-completion.png)) and **hover** on `box` ([07](helix/07-hover.png)).
- **The preview** (the code action *Open preview*) drew the chart ([14](helix/14-chart-preview.png)), and followed Beans
  from 42 to 60, unsaved:

  ![Beans at 60, unsaved](helix/15-chart-edited.png)

## Windows

| | Version |
|---|---|
| Windows | 11 Pro 25H2, build 26200.8037 |
| Helix | 25.07.1 (a05c151b), in Windows Terminal |
| The drafts and grammars | from the last run |
| `compmd-lsp` | the release dry run's of c9a34b46 (it says 1.4.0), first on the `PATH` (checked on the running process) |

**Outcome:** every step passes.

- **The table** (CMD-760): no change, as expected. The values show in the text with hints on and followed the one edited
  from 8 to 800. The saved file has CRLF line endings, and differs from the document as on Linux
  ([hints off](windows/helix-01-notes-typed-hints-off.png), [formatted](windows/helix-04-formatted-hints-off.png)).

  ![Hints on](windows/helix-02-hints-on.png)
  ![The value edited](windows/helix-03-value-edited.png)
- **Diagnostics** (CMD-753, CMD-754): the whole of `colour` is underlined
  ([the picker](windows/helix-06-diagnostics-picker.png)), and the picker lists nothing for `notes.md`.

  ![The unknown param](windows/helix-05-unknown-param.png)
  ![notes.md, no diagnostic](windows/helix-16-markdown-alert.png)
- **The npm question** (CMD-759): none asked; the saved file is the document's, but for the empty line at its end. The
  code action wrote `compmd.config.json` and the warning went ([the warning](windows/helix-10-import-warning.png),
  [the quick fix](windows/helix-11-quick-fix-offered.png), [applied](windows/helix-12-quick-fix-applied.png)).

  ![Typed, no question](windows/helix-09-chart-typed-no-question.png)
- **The rest:** [completion](windows/helix-08-completion.png), [hover](windows/helix-07-hover.png), and
  [the preview](windows/helix-14-chart-preview.png), which followed Beans from 42 to 60, unsaved:

  ![Beans at 60, unsaved](windows/helix-15-chart-edited.png)

The first try at this run was thrown away: the test's Neovim steps were still typing when Helix opened, and their keys
went into its file. It was run again from an empty file.
