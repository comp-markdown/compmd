# VS Code and VSCodium, 2026-12-15

The editor test (`tools/editor-tests/README.md`) of the VS Code extension, in the container `compmd-editor-test-vscode`
(Debian 13, 4 CPUs, 8 GB). A second run, after the fixes for the [first run](../2026-12-14/vscode.md)'s problems.

| | Version |
|---|---|
| VS Code | 1.150.0 (c1c08d4), from Microsoft's apt repository |
| VSCodium | 1.143.17232, from VSCodium's apt repository |
| The extension | `comp-markdown.compmd` 1.0.1, from the Marketplace in VS Code and from Open VSX in VSCodium |
| `compmd-lsp` | the one the extension ships for linux-x64 |
| The browser | Debian's Chromium 156 |

**Outcome:** every step passes once the folder is trusted. CMD-755 is fixed: the drawing kept up with a new line in
the frontmatter. CMD-753 and CMD-754 show again; both are in the backlog. One new problem: in a folder VS Code
doesn't trust yet, the extension is off (CMD-770).

The image was rebuilt before this run: it had been built on a base image older than the `type-file` helper. VS Code
and VSCodium are the same versions as in the first run.

## 1. Installation: pass, once the folder is trusted

`code --install-extension comp-markdown.compmd` and `codium --install-extension comp-markdown.compmd` each said
*Extension 'comp-markdown.compmd' v1.0.1 was successfully installed*.

The folder with a new, empty `notes.comp.md` opened in Restricted Mode, with VS Code's banner, and the file as
*Markdown*. VS Code opens every folder it hasn't been told to trust this way, and an extension that doesn't declare
what it supports in an untrusted workspace (`capabilities.untrustedWorkspaces` in `package.json`; the extension
declares nothing) is disabled there ([VS Code's guide](https://code.visualstudio.com/api/extension-guides/workspace-trust)).
So until the writer trusts the folder, they get plain Markdown, and nothing from the extension says why (CMD-770).

![Restricted Mode: the file opens as Markdown](vscode/01-restricted-mode.png)

*Manage* in the banner, then *Trust*: the status bar says *CompMD*.

![The folder trusted](vscode/02-trusted.png)

## 2. Basic functionality, from scratch: pass

`documents/notes.comp.md` typed into the empty file: coloured by the grammar as it was typed, and drawn by the server
(`H1` and `H2`, bullets as glyphs, the table as a box, the box's gutter, the frontmatter set back, each
interpolation's value after it).

![Typed and drawn](vscode/03-notes-typed.png)

- **Completion** (`Ctrl+Space`): after `{{md.doc.`, the document's own keys (`issue`, `plots`, `title`) and CEL's
  macros.
  ![Completion after md.doc.](vscode/04-completion-path.png)
- **Diagnostics:** `::: box {colour=red}` is an error, F008: *`box` has no param `colour`, so it is ignored; did you
  mean `color`?*, and F004, since the box isn't closed. The squiggle is still one character wide (CMD-753, in the
  backlog).
  ![The diagnostics](vscode/05-diagnostic.png)
- **Hover** (*Show Hover* on `box`): where it comes from (`@compmd/core@1.0.0`), what it does, and its params.
  ![Hover](vscode/06-hover.png)
- **Formatting** (*Format Document*): the table's header and delimiter rows padded to its columns, the rest as typed.
  The saved file also lacks its final newline, from the test deleting its last line.
- **A plain `notes.md`**, language *Markdown*: drawn as in the first run (the checkboxes, the table, the code block's
  fence and language). The alert `> [!NOTE]` still gets a broken-link warning (CMD-754, in the backlog).
  ![The Markdown file](vscode/09-markdown.png)

## 3. Preview: pass

*CompMD: Open Preview in the Browser* from the command palette opened the page: the title and issue from the
frontmatter, the list, the table with its numbers right-aligned, the box with its accent background.

![The command](vscode/07-palette.png)
![The editor and the preview side by side](vscode/08-preview.png)

## 4. Live editing beside the preview: pass

**The chart** (`documents/chart.comp.md`, `@comp-markdown/chart@1`), typed in a new file. VS Code asked the server's
npm question as a notification, which doesn't take the typing; it was answered *Not now*.

![Typed, and the npm question](vscode/10-chart-typed.png)

The preview showed the bar chart. Each change, unsaved, was in the preview: Beans from 42 to 60 (the axis rescaled to
60), and a new row, Onions 30 (a fourth bar).

![The chart](vscode/11-chart.png)
![Beans at 60, unsaved](vscode/12-chart-edited.png)
![A row added](vscode/14-chart-row-added.png)

While the cursor is in the frontmatter, the drawing shows it with its YAML colours; once the cursor leaves, it's set
back again (13). After the new row, the drawing was right at once: `H1` on the heading and the frontmatter's closing
fence drawn. In the first run it was a line off until the server's next plan (CMD-755, fixed).

![The cursor out of the frontmatter: set back again](vscode/13-frontmatter-after-edit.png)

**The music sheet** (`documents/music.comp.md`, `@comp-markdown/music-abc@1`): the staff, its title and a Play button.
The tune's first note changed from `C` to `G`, unsaved, and the staff's first note moved up.

![The music sheet](vscode/15-music.png)
![Its first note changed](vscode/16-music-edited.png)

## VSCodium: pass, once the folder is trusted

The extension from Open VSX, in a new folder. It opened in Restricted Mode too, the file as Markdown. Once trusted,
`notes.comp.md` was typed, drawn, and previewed beside it, as in VS Code.

![VSCodium in Restricted Mode](vscode/17-codium-restricted.png)
![VSCodium and the preview](vscode/18-codium.png)

## Notes on the run

- VSCodium's window class is `com.visualstudio.CodeOSS`, so `side-by-side code` places it; `side-by-side codium`
  finds no window. The harness README now says so.

## Problems

1. **In a folder VS Code doesn't trust yet, the extension is off** (CMD-770, new). VS Code opens a new folder in
   Restricted Mode and disables extensions that declare nothing about it, so a `.comp.md` file opens as Markdown with
   no drawing, completion or preview, and nothing says why. Whether to declare limited support in an untrusted
   workspace, or to say in the README that the folder must be trusted, is the maintainer's decision: declaring
   support runs the bundled server on an untrusted folder's files.

Seen again, both in the backlog:

2. **A param's diagnostic marks one character** (CMD-753).
3. **A GFM alert's marker is a broken link** (CMD-754).
