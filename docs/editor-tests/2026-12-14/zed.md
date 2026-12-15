# Zed, 2026-12-14

The editor test (`tools/editor-tests/README.md`) of the Zed extension, in the container `compmd-editor-test-zed`
(Debian 13, 4 CPUs, 8 GB).

| | Version |
|---|---|
| Zed | 1.32.0 (53049128), the release for Linux from GitHub, on Mesa's software Vulkan (lavapipe) |
| The extension | `comp-markdown/zed-compmd` at v1.0.0 (09bd26a), installed as a dev extension, with Rust 1.99.0 |
| `compmd-lsp` | the release the extension downloads for linux-x64 |
| The browser | Debian's Chromium 156 |

**Outcome:** every step passes. The two problems VS Code showed are in Zed too: the param's diagnostic marks one
character ([CMD-753](vscode.md#problems)), and `> [!NOTE]` is a broken link ([CMD-754](vscode.md#problems)). Nothing new.

Two harness changes were made during the run, then put in `tools/editor-tests/`, and copied into the running container
before typing began:

- `zed/settings.json`: no auto-closing, auto-indent, list continuation or completions while typing, as VS Code's
  settings do (README, decision 7). The first `notes.md` was typed with Zed's Markdown list continuation on, which
  added a second `- [ ] ` and dropped a blank line. That was the test's fault, not the extension's, and the file was
  typed again.
- `base/type-file`: Zed ignores the newline `xdotool type` sends (it takes the Return key), so files are typed a line
  at a time.

The extension isn't in Zed's registry yet (CMD-750), so it was installed as a dev extension, as its README says.

## 1. Installation: pass

Zed opened `~/notes` in Restricted Mode, behind a warning about the software GPU: *Skip*, then *Trust and Continue*. Both
are Zed's, for any project on a machine without a GPU.

![Zed's first start](zed/01-zed-open.png)

*zed: install dev extension* on the clone `~/zed-compmd`. Zed built the Rust extension and both grammars (`compmd`,
`compmd_inline`) in 18 s. The ZBus notice comes from Zed: the container has no D-Bus session, so Zed fell back to its
own path prompt.

![The command](zed/02-dev-extension-command.png)
![The folder](zed/03-folder-picker.png)
![The build](zed/04-extension-building.png)

A new `notes.comp.md` opened as the language *CompMD* (the status bar), and Zed downloaded `compmd-lsp`.

![Zed on a new, empty notes.comp.md](zed/06-empty-file.png)

## 2. Basic functionality, from scratch: pass

`documents/notes.comp.md` typed into the empty file. The tree-sitter grammar coloured it as it was typed: the
frontmatter, headings, interpolations, the table, and the box with its params. The breadcrumbs show the outline:
`# {{md.doc.title}} › ## Plots for next year › box`. Zed doesn't draw a document in place, so there is no drawing, as
the README says.

![The document as typed](zed/07-notes-typed.png)

- **Formatting** (format on save, Zed's default): the table's header and delimiter rows padded to its columns. The rest
  stayed as typed (checked by diffing the saved file against `documents/notes.comp.md`).
- **Completion** (Ctrl+Space, since completion while typing is off): after `{{md.doc.`, the document's own keys
  (`issue`, `plots map(string, dyn)`, `title string`), and CEL's macros and functions with their documentation.
  ![Completion after md.doc.](zed/08-completion-path.png)
- **Diagnostics:** `::: box {colour=red}` is an error, F008: *`box` has no param `colour`, so it is ignored; did you
  mean `color`?* The squiggle is under one character (CMD-753).
  ![The error's squiggle](zed/09-diagnostic.png)
  ![The diagnostics panel](zed/10-diagnostics-panel.png)
- **A plain `notes.md`** (`documents/notes.md`): the server attaches to Zed's *Markdown* as well. The saved file is
  identical to the one typed. The alert `> [!NOTE]` has the broken-link warning (CMD-754).
  ![The Markdown file and its warning](zed/11-markdown.png)

## 3. Preview: pass

`editor: toggle code actions` lists the frontmatter's actions and *Open preview*. *Open preview* opened the page in the
browser. It shows the document as written: the title and issue from the frontmatter, the list, the table with its
numbers right-aligned, and the box with its accent background.

![The code actions](zed/12-code-actions.png)
![The editor and the preview side by side](zed/13-preview.png)

## 4. Live editing beside the preview: pass

**The chart** (`documents/chart.comp.md`, `@comp-markdown/chart@1`): typed into a new file and previewed, unsaved,
from its code actions. The bar chart shows the three crops. The server offered to add npm to `compmd.config.json`, as
in VS Code ("Not now"). Each change, unsaved, showed in the preview at once: Beans from 42 to 60 (the axis rescaled to
60), and a new row, Onions 30 (a fourth bar).

![The chart](zed/14-chart.png)
![Beans at 60, unsaved](zed/15-chart-edited.png)
![A row added](zed/16-chart-row-added.png)

**The music sheet** (`documents/music.comp.md`, `@comp-markdown/music-abc@1`): the staff, its title and a Play button.
The tune's first note changed from `C` to `G`, unsaved, and the staff's first note moved up at once.

![The music sheet](zed/17-music.png)
![Its first note changed](zed/18-music-edited.png)

## Problems

None new. CMD-753 and CMD-754 ([the VS Code report](vscode.md#problems)) show in Zed the same way. Both are in the
server, which every editor shares.
