# Helix, 2026-12-15

The editor test (`tools/editor-tests/README.md`) of the Helix drafts (`editors/helix`), in the container
`compmd-editor-test-helix` (Debian 13, 4 CPUs, 8 GB), with Helix running in an xterm under tmux. This is the second
run, after the fixes for the [first run](../2026-12-14/helix.md)'s problems.

| | Version |
|---|---|
| Helix | 25.07.1 (a05c151b), the release's Linux build |
| The drafts | `editors/helix` at f00ff213: `languages.toml` in `~/.config/helix/`, the queries in `~/.config/helix/runtime/queries/`, as the README's *Until then* says |
| The grammars | `compmd` and `compmd_inline` from `comp-markdown/compmd-grammars` 298adbb (v1.0.1, the parsers at ABI 14), from `hx --grammar fetch` and `hx --grammar build`. `cel` is Helix's own |
| `compmd-lsp` | 1.1.0, from `npm i -g @compmd/lsp` |
| The browser | Debian's Chromium 156 |

**Outcome:** every step passes, on the grammars' v1.0.1 (CMD-767). CMD-754 shows again; it is in the backlog. No new
problem.

The image was rebuilt before this run, on the base image that has the `type-file` helper and with the drafts at the
grammars' v1.0.1.

## 1. Installation: pass

`npm i -g @compmd/lsp` installed the server (`compmd-lsp --version`: 1.1.0).

`hx --grammar fetch` fetched Helix's 247 grammars. As in the first run, `gotmpl`, one of Helix's own, points at a
repository that no longer exists, so git asked for a GitHub user name and password. Pressing Return twice got past
it, and the fetch ended with *1 grammars failed to fetch* (`gotmpl`). That is Helix's problem to fix, but a writer
following the README runs into it.

![The fetch asks for a GitHub login](helix/01-grammar-fetch-asks-login.png)

`hx --grammar build` built 246 grammars, `compmd` and `compmd_inline` among them. Only `gotmpl` failed, as it had no
sources.

![The grammars built](helix/02-grammar-build.png)

`hx --health compmd` found the server, the parser, and the highlight and textobject queries. It shows no indent
queries, since the drafts have none.

![hx --health compmd](helix/03-health.png)

## 2. Basic functionality, from scratch: pass

`hx notes.comp.md`, then `documents/notes.comp.md` typed into it. It was highlighted from the first line, with no
restart: the frontmatter's YAML, `box` and its closing fence, the bold text. Helix doesn't draw the document in place
of its text (README: *Helix can't draw a document*).

![Typed and highlighted](helix/04-notes-typed.png)

- **Completion** (`Ctrl-x`): on an empty line, the components as snippets (`::: box`, `:box[]`, `:: date-input`, …).
  After `{{md.doc.`, the fields `issue`, `plots` and `title`, with CEL's functions.
  ![Components](helix/05-completion-component.png)
  ![After md.doc.](helix/06-completion-path.png)
- **Diagnostics:** `::: box {colour=red}` puts a red dot in the gutter, and the diagnostics picker (`space d`) lists
  F004 (*`::: box` isn't closed*) and F008 (*`box` has no param `colour`*).
  ![The diagnostics](helix/07-diagnostic.png)
- **Hover** (`space k` on `box`): where it comes from (`@compmd/core@1.0.0`), what it does, and its params. Helix
  keeps the documentation's line breaks as written, so some sentences break in the middle, as in the first run.
  ![Hover](helix/08-hover.png)
- **Formatting** (`:format`, then `:w` in a separate step): only the table's header and delimiter rows changed,
  padded to their columns. The saved file differs from `documents/notes.comp.md` in those two rows only.
- **Code actions** (`space a` on `box`): *Turn into a leaf*, *Organize the frontmatter*, *Open preview*.
  ![The code actions](helix/09-code-actions.png)
- **A plain `notes.md`:** highlighted by Helix's own Markdown grammar and served by `compmd-lsp`. It shows a warning on
  `[!NOTE]` (CMD-754) and the code actions *Read as CompMD* and *Open preview*. The saved file is identical to the one
  typed, after deleting the empty line left by the typing's last Return. The preview shows the task list, the table
  and the code block, but the alert appears as a plain quote with `[!NOTE]` as text (CMD-754).
  ![The Markdown file and its preview](helix/11-markdown.png)

## 3. Preview: pass

*Open preview* opened the page in the browser: the title and issue from the frontmatter, the list, the table with its
numbers right-aligned, and the box with its accent background.

![The editor and the preview side by side](helix/10-preview.png)

## 4. Live editing beside the preview: pass

**The chart** (`documents/chart.comp.md`, `@comp-markdown/chart@1`): typed into a new buffer. No question came up
while typing. The import has a warning, *your site can't load `@comp-markdown/chart`: install it, or …*, and the code
actions offer *Add npm for `@comp-markdown` to compmd.config.json*. As in the other editors, it was left unanswered.

![The offer, a code action](helix/12-pack-warning.png)

*Open preview* showed the chart's fallback text for a moment while the pack loaded, then the bar chart. Each change,
unsaved, showed in the preview: Beans went from 42 to 60 (the axis rescaled to 60), and a new row, Onions 30, added
a fourth bar.

![The chart](helix/13-chart.png)
![Beans at 60, unsaved](helix/14-chart-edited.png)
![A row added](helix/15-chart-row-added.png)

**The music sheet** (`documents/music.comp.md`, `@comp-markdown/music-abc@1`): the staff, its title and a Play button,
once the pack had loaded. The tune is highlighted in the editor. Its first note changed from `C` to `G`, unsaved, and
the staff's first note moved up.

![The music sheet](helix/16-music.png)
![Its first note changed](helix/17-music-edited.png)

## Notes on the run

- The first edit of Beans' 42 replaced the start of the line too. That was the test's mistake: Helix's `f4` selects
  from the cursor to the 4, and `c` changed all of it. It was undone, and the edit was made again after collapsing the
  selection (`;`).

## Problems

None new for CompMD:

1. **A Markdown alert** (CMD-754, in the backlog): the warning, and the preview shows it as a plain quote.

For Helix itself: `hx --grammar fetch` asks for a GitHub login for `gotmpl`, whose repository is gone.
