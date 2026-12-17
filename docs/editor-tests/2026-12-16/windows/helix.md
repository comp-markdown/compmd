# Helix on Windows, 2026-12-17

The editor test of the Helix drafts (`editors/helix`) on Windows ([the machine](README.md)), with Helix in Windows
Terminal.

| | Version |
|---|---|
| Windows | 11 Pro 25H2, build 26200.8037 |
| Helix | 25.07.1 (a05c151b), from winget |
| The drafts | `editors/helix`: `languages.toml` in `%APPDATA%\helix\`, the queries in `%APPDATA%\helix\runtime\queries\`, as the README's *Until then* says |
| The grammars | `compmd` and `compmd_inline` from `hx --grammar fetch` and `hx --grammar build`; `cel` is Helix's own |
| `compmd-lsp` | 1.2.1, from npm, on the `PATH` |
| The browser | Edge 159 |

**Outcome:** every step passes, as on Linux. The plain `notes.md` shows CMD-797 (an alert in a CRLF file).

## 1. Installation: pass

The drafts copied in, the grammars fetched and built, and the server from npm: `notes.comp.md` opened as CompMD,
highlighted, with the server attached ([80](80-helix-notes.png)). Helix doesn't draw a document in place of its text
(README: *Helix can't draw a document*).

## 2. Basic functionality, from scratch: pass

`hx "C:\Users\writer\My Notes\helix\notes.comp.md"`, then `notes.comp.md` typed into the new buffer: highlighted from
the first line, no key lost ([81](81-helix-typed.png)).

- **Completion** (`Ctrl-x`): on an empty line, the components as snippets ([82](82-helix-completion.png),
  [83](83-helix-after-esc.png)); after `{{md.doc.`, `issue`, `plots`, `title` and CEL's functions
  ([84](84-helix-completion-path.png)).
- **Diagnostics:** `::: box {colour=red}`, unsaved: the picker (`space d`) lists F004 and F008
  ([85](85-helix-diagnostics.png)).
- **Hover** (`space k` on `box`): where it comes from, what it does, its params ([86](86-helix-hover.png)).
- **Code actions** (`space a` on `box`): *Turn into a leaf*, *Organize the frontmatter*, *Open preview*
  ([87](87-helix-code-actions.png)).
- **Formatting** (`:format`, then `:w`): the table's header and delimiter rows padded, the rest as typed; written with
  CRLF line endings, 32 lines, 558 bytes ([88](88-helix-formatted.png)).
- **A plain `notes.md`**: highlighted by Helix's Markdown, served by `compmd-lsp`, with the code actions *Read as
  CompMD* and *Open preview*. `[!NOTE]` has the broken-link warning: Helix keeps the file's CRLF and sends it
  (CMD-797) ([98](98-helix-markdown.png)).

## 3. Preview: pass

*Open preview* opened Edge: the title and issue from the frontmatter, the list, the table with its numbers
right-aligned, the box with its accent background ([89](89-helix-preview.png), [90](90-helix-snap.png)).

## 4. Live editing beside the preview: pass

**The chart**, typed into a new buffer ([91](91-helix-chart-open.png)). No question came up while typing: the offer
is the code action *Add npm for `@comp-markdown` to compmd.config.json*, which takes no typing
([92](92-helix-chart-typed.png)). The preview drew the bar chart ([93](93-helix-chart-preview.png)); Beans from 42 to
60, unsaved, and it followed ([94](94-helix-chart-edited.png)).

**The music sheet** ([95](95-helix-music-typed.png), [96](96-helix-music-preview.png)): the staff and its Play button.
The first note from `C` to `G`, unsaved, and the staff's first note moved up ([97](97-helix-music-edited.png)).

## Problems

1. **An alert in a CRLF file isn't an alert** (CMD-797, new).
