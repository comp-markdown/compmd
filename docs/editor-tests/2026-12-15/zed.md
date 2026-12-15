# Zed, 2026-12-15

The editor test (`tools/editor-tests/README.md`) of the Zed extension, in the container `compmd-editor-test-zed`
(Debian 13, 4 CPUs, 8 GB). This is the second run, after the fixes for the [first run](../2026-12-14/zed.md)'s problems.

| | Version |
|---|---|
| Zed | 1.32.0 (53049128), the release for Linux from GitHub, on Mesa's software Vulkan (lavapipe) |
| The extension | `comp-markdown/zed-compmd` at v1.0.0 (09bd26a), installed as a dev extension, with Rust 1.99.0 |
| `compmd-lsp` | 1.1.0, the release the extension downloads for linux-x64 |
| The browser | Debian's Chromium 156 |

**Outcome:** every step passes. The extension is the same v1.0.0 as in the first run, since no fix this sprint changed
it. CMD-753 and CMD-754 show again, as in every editor; both are in the backlog. No new problem.

The image was rebuilt before this run, on the base image that has the `type-file` helper. Zed and Rust are the same
versions as in the first run.

## 1. Installation: pass

Zed opened `~/notes` in Restricted Mode, behind its warning about the software GPU: *Skip*, then *Trust and Continue*.
Both prompts come from Zed itself and appear for any project on a machine without a GPU.

![Zed's first start](zed/01-zed-open.png)

*zed: install dev extension* on the clone `~/zed-compmd`. The container has no D-Bus session, so Zed showed its
ZBus notice and fell back to its own path prompt. Zed downloaded the WASI SDK, then built the Rust extension and the
three grammars (`cel`, `compmd`, `compmd_inline`) in 17.8 s, according to its log.

![The command](zed/02-dev-extension-command.png)
![The folder](zed/03-folder-picker.png)
![The build](zed/04-extension-building.png)

A new `notes.comp.md` opened as the language *CompMD* (the status bar), and Zed started `compmd-lsp` 1.1.0.

![Zed on a new, empty notes.comp.md](zed/05-empty-file.png)

## 2. Basic functionality, from scratch: pass

`documents/notes.comp.md` was typed into the empty file. The grammar coloured it as it was typed: the frontmatter,
headings, interpolations, the table, and the box with its params. The breadcrumbs show the outline. Zed doesn't draw a
document in place, as the README says.

![The document as typed](zed/06-notes-typed.png)

- **Formatting** (format on save): the table's header and delimiter rows were padded to its columns. The rest stayed
  as typed (checked by diffing the saved file against `documents/notes.comp.md`).
- **Completion** (Ctrl+Space): after `{{md.doc.`, it offered the document's own keys (`issue string`,
  `plots map(string, dyn)`, `title string`) and CEL's macros, with their documentation.
  ![Completion after md.doc.](zed/07-completion-path.png)
- **Diagnostics:** `::: box {colour=red}` gives two errors. F008: *`box` has no param `colour`, so it is ignored; did
  you mean `color`?* F004: the box isn't closed, with *closed here* pointing at the earlier `::: /box`. The squiggles
  are one character wide (CMD-753).
  ![The squiggles](zed/08-diagnostic.png)
  ![The diagnostics panel](zed/09-diagnostics-panel.png)
- **Hover** on `box`: where it comes from (`@compmd/core@1.0.0`), what it does, and its params.
  ![Hover](zed/10-hover.png)
- **A plain `notes.md`** (`documents/notes.md`, Zed's *Markdown*): the server attaches to it as well. The saved file
  is identical to the one typed. The alert `> [!NOTE]` still has the broken-link warning (CMD-754).
  ![The Markdown file and its warning](zed/13-markdown.png)

## 3. Preview: pass

`editor: toggle code actions` (from the command palette) listed the frontmatter's actions and *Open preview*. *Open
preview* opened the page in the browser: the title and issue from the frontmatter, the list, the table with its
numbers right-aligned, and the box with its accent background.

![The code actions](zed/11-code-actions.png)
![The editor and the preview side by side](zed/12-preview.png)

## 4. Live editing beside the preview: pass

**The chart** (`documents/chart.comp.md`, `@comp-markdown/chart@1`): typed into a new file. The server's npm question
came as a notification that doesn't take the typing; it was answered *Not now*.

![Typed, and the npm question](zed/14-chart-typed.png)

Previewed, unsaved, from its code actions: a bar chart of the three crops. Each change, also unsaved, showed in the
preview at once. Beans went from 42 to 60 (the axis rescaled to 60), and a new row, Onions 30, added a fourth bar.

![The chart](zed/15-chart.png)
![Beans at 60, unsaved](zed/16-chart-edited.png)
![A row added](zed/17-chart-row-added.png)

The row was first typed onto the end of the Kale line. That was the test's mistake: a BackSpace deleted the new line.
For that moment the frontmatter was invalid YAML, and the server said so (*the frontmatter isn't YAML 1.2 core*). Once
the line was broken in the right place, the error cleared and the chart redrew. The status bar still showed the
message, left over from the cursor's earlier position, in 17.

**The music sheet** (`documents/music.comp.md`, `@comp-markdown/music-abc@1`): the staff, its title and a Play button.
The tune's first note changed from `C` to `G`, unsaved, and the staff's first note moved up at once.

![The music sheet](zed/18-music.png)
![Its first note changed](zed/19-music-edited.png)

## Notes on the run

- `editor: toggle code actions` didn't open from `Ctrl+.` here, so it was run from the command palette, as in the
  first run.
- The first *install dev extension* failed with *No extension manifest found for extension notes*. That was the
  test's fault: the command that should have typed the clone's path was refused before it ran, so Zed got `~/notes`.
  The second attempt, with the path typed, worked.

## Problems

None new. CMD-753 and CMD-754 ([the VS Code report](vscode.md#problems)) show in Zed the same way. Both come from the
server, which every editor shares.
