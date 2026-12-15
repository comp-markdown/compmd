# VS Code and VSCodium, 2026-12-14

The editor test (`tools/editor-tests/README.md`) of the VS Code extension, in the container `compmd-editor-test-vscode`
(Debian 13, 4 CPUs, 8 GB).

| | Version |
|---|---|
| VS Code | 1.150.0 (c1c08d4), from Microsoft's apt repository |
| VSCodium | 1.143.17232 (c072cf6), from VSCodium's apt repository |
| The extension | `comp-markdown.compmd` 1.0.0, from the Marketplace in VS Code and from Open VSX in VSCodium |
| `compmd-lsp` | the one the extension ships for linux-x64 |
| The browser | Debian's Chromium 156 |

**Outcome:** every step passes. Three problems found, each a task: [CMD-753](#problems), [CMD-754](#problems) and
[CMD-755](#problems).

The run was started three times for harness problems, fixed in `tools/editor-tests/` before going on (Electron's
sandbox, the container's init, and `xdg-open`'s default browser): none was the extension's. The screenshots of the
preview and the live editing are from the third container; those before it from the second, with the same images but
the default browser.

## 1. Installation: pass

`code --install-extension comp-markdown.compmd` and `codium --install-extension comp-markdown.compmd` each said
*Extension 'comp-markdown.compmd' v1.0.0 was successfully installed*. A new `notes.comp.md` opened as the language
*CompMD* (the status bar).

![VS Code on a new, empty notes.comp.md](vscode/02-empty-file.png)

## 2. Basic functionality, from scratch: pass

`documents/notes.comp.md` typed into the empty file. As it was typed, the TextMate grammar coloured it (frontmatter,
headings, interpolations, the table, the box and its params), with no problem.

![The document as typed, coloured by the grammar](vscode/03-notes-typed.png)

Once the server was up, a few seconds later, the drawing: `H1` and `H2` for the headings' `#`s, bullets as glyphs, the
table as a box with its right-aligned column, the box's gutter, the frontmatter set back, and each interpolation's
value after it (`= Elm Street Garden`, `= 12`).

![The document drawn](vscode/04-notes-after-wait.png)

- **Completion:** after `{{md.doc.`, the document's own keys (`issue`, `plots`, `title`) and CEL's macros.
  ![Completion after md.doc.](vscode/05-completion-path.png)
- **Diagnostics:** `::: box {colour=red}` is an error, F008: *`box` has no param `colour`, so it is ignored; did you
  mean `color`?*, with the link to its catalog entry. Its squiggle is under one character: problem 1.
  ![The error's squiggle](vscode/06-diagnostic.png)
  ![The Problems panel](vscode/07-problems.png)
- **Formatting** (*Format Document*): the table's header and delimiter rows padded to its columns, the rest as typed.
- **A plain `notes.md`** (`documents/notes.md`), language *Markdown*: drawn too (the heading, the checkboxes as glyphs,
  the table, the code block's fence and language), with the server's Markdown features. The alert `> [!NOTE]` gets a
  broken-link warning: problem 2.
  ![The Markdown file](vscode/09-markdown.png)
  ![The Markdown file drawn, and its warning](vscode/10-markdown-problems.png)

## 3. Preview: pass

*CompMD: Open Preview in the Browser* from the command palette opened the page in the browser, which shows the document
as written: the title and issue from the frontmatter, the list, the table with its numbers right-aligned, the box with
its accent background.

![The command](vscode/12-palette.png)
![The editor and the preview side by side](vscode/13-preview.png)

## 4. Live editing beside the preview: pass

**The chart** (`documents/chart.comp.md`, `@comp-markdown/chart@1`), typed in a new file and previewed: a bar chart of
the three crops. Each change, unsaved, was in the preview at once: Beans from 42 to 60 (the axis rescaled to 60), and
a new row, Onions 30 (a fourth bar).

![The chart](vscode/14-chart.png)
![Beans at 60, unsaved](vscode/15-chart-edited.png)
![A row added](vscode/16-chart-row-added.png)

While the new row was typed, the drawing in the editor was a line off until the server's next plan came: problem 3.

![The drawing a moment later](vscode/17-chart-drawing-later.png)

**The music sheet** (`documents/music.comp.md`, `@comp-markdown/music-abc@1`): the staff, its title and a Play button.
The tune's first note changed from `C` to `G`, unsaved, and the staff's first note moved up at once.

![The music sheet](vscode/18-music.png)
![Its first note changed](vscode/19-music-edited.png)

Each pack's import has a warning, *your site can't load `@comp-markdown/chart`*, and VS Code offered to add npm to
`compmd.config.json`: the folder has none, so a site built from it wouldn't fetch packs. As designed: the preview fetches
them, the warning is for the site.

![The packs' warnings](vscode/20-pack-warnings.png)

## VSCodium: pass

The extension from Open VSX, in a new folder: `notes.comp.md` typed, drawn, and previewed beside it, as in VS Code.

![VSCodium and the preview](vscode/21-codium.png)

## Problems

1. **A param's diagnostic marks one character** (CMD-753). The processor reports it at the param's start, a point
   (`param_at` in `crates/processor/src/validate/params.rs`), so the server's range is empty and VS Code draws its
   shortest squiggle, under the `c` of `colour`.
2. **A GFM alert's marker is a broken link** (CMD-754). In `notes.md`, `> [!NOTE]` gets *no definition defines the
   label `!NOTE`* (`broken-link`, 13:4).
3. **The drawing lags an edit by a line** (CMD-755). Typing a new line in the frontmatter, the `H1` marker sat on the
   empty line above the heading and the heading's `#` and the frontmatter's closing fence showed raw, until the
   server's next plan came.
