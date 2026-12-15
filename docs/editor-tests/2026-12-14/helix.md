# Helix, 2026-12-14

The editor test (`tools/editor-tests/README.md`) of the Helix drafts (`editors/helix`), in the container
`compmd-editor-test-helix` (Debian 13, 4 CPUs, 8 GB), Helix in an xterm with tmux.

| | Version |
|---|---|
| Helix | 25.07.1 (a05c151b), the release's Linux build |
| The drafts | `editors/helix` at d24475f6: `languages.toml` in `~/.config/helix/`, the queries in `~/.config/helix/runtime/queries/`, as the README's *Until then* says |
| The grammars | `compmd` and `compmd_inline` from `comp-markdown/compmd-grammars` e3872e4 (v1.0.0), from `hx --grammar fetch` and `hx --grammar build`; `cel` is Helix's own |
| `compmd-lsp` | 1.1.0, from `npm i -g @compmd/lsp` |
| The browser | Debian's Chromium 156 |

**Outcome:** every step passes. No new problem is CompMD's. The npm offer is a code action here, so it doesn't take any
typing (CMD-759). The Markdown alert shows as a plain quote in the preview too (CMD-754).

The harness changed for this run, in `tools/editor-tests/`:

- `helix/config.toml`, copied into the image from the build context `harness` (`build.sh`): no auto-pairs, no
  automatic completion, no comment continuation, and the `simple` indent heuristic (README, decision 7).
- `base/type-file` takes the keys to press after each Return. Helix has no setting that stops a new line taking the
  indentation of the one before it, so Helix's documents are typed with `type-file <file> Home ctrl+k`, which takes
  that indentation away. `ctrl+u` can't be used: at a line's start it joins the line with the one before.
- A key sent with tmux right after `Escape` arrives as Alt and that key, so `Escape` goes in a `send-keys` of its own.
- A preview opening takes the focus to the browser. Once, `notes.md` was typed into the browser's address bar, which
  searched the web for a line of it. The tab was closed, and the xterm is now activated again after each preview
  opens.

## 1. Installation: pass

`npm i -g @compmd/lsp` installed the server (`compmd-lsp --version`: 1.1.0).

`hx --grammar fetch` fetches every grammar named in Helix's `languages.toml` and the user's: 247, `compmd` and
`compmd_inline` among them. One of Helix's own, `gotmpl`, has a repository that's gone, so git asked for a GitHub user
name and password. Return twice went past it, and the fetch ended with *1 grammars failed to fetch* (`gotmpl`). That's
Helix's to fix, but a writer following the README meets it.

![The fetch asks for a GitHub login](helix/01-grammar-fetch-asks-login.png)

`hx --grammar build` built 246 grammars, `compmd` and `compmd_inline` among them (`gotmpl` failed, having no sources).

![The grammars built](helix/02-grammar-build.png)

`hx --health compmd` finds the server, the parser, and the highlight and textobject queries. It shows no indent queries,
as the drafts have none.

![hx --health compmd](helix/03-health.png)

## 2. Basic functionality, from scratch: pass

`hx notes.comp.md`, and `documents/notes.comp.md` typed into it. It was highlighted from the first line, with no
restart: the frontmatter's YAML, `box` and its closing fence, the bold text. `:tree-sitter-highlight-name` on the
heading's interpolation gives `markup.heading, variable`. Helix's default theme draws those near the plain text, so
the screenshot shows less colour than the captures have. Helix draws nothing in place of the text (README: *Helix
can't draw a document*).

![Typed and highlighted](helix/04-notes-typed.png)

- **Completion** (`Ctrl-x`): on an empty line, the components as snippets (`::: box`, `:box[]`, `:: date-input`, …).
  After `{{md.doc.`, the fields `issue`, `plots` and `title`, with CEL's functions.
  ![Components](helix/05-completion-component.png)
  ![After md.doc.](helix/06-completion-path.png)
- **Diagnostics:** `::: box {colour=red}` puts a red dot in the gutter, and the diagnostics picker (`space d`) lists
  F004 (*`::: box` isn't closed*) and F008 (*`box` has no param `colour`*).
  ![The diagnostics](helix/07-diagnostic.png)
- **Hover** (`space k` on `box`): where it comes from (`@compmd/core@1.0.0`), what it does, and its params. Helix
  shows the documentation's line breaks as they are written, so some sentences break in the middle.
  ![Hover](helix/08-hover.png)
- **Formatting** (`:format`): the table's header and delimiter rows are padded, as in the other editors. The saved
  file differs from `documents/notes.comp.md` in those two rows only. A `:w` sent in the same keystrokes as `:format`
  saved the file before the edit came back, so the file was saved again.
- **Code actions** (`space a` on `box`): *Turn into a leaf*, *Organize the frontmatter*, *Open preview*.
  ![The code actions](helix/09-code-actions.png)
- **A plain `notes.md`:** Helix's own Markdown grammar highlights it. `compmd-lsp` serves it (Marksman and
  markdown-oxide, listed before it, aren't installed): a warning on `[!NOTE]` (CMD-754), and the code actions *Read as
  CompMD* and *Open preview*. `:format` aligned its table. The preview shows the task list, the table and the code
  block, but the alert is a plain quote with `[!NOTE]` as text (CMD-754).
  ![The Markdown file and its preview](helix/11-markdown.png)

## 3. Preview: pass

*Open preview* opened the page in the browser: the title and issue from the frontmatter, the list, the table with its
numbers right-aligned, and the box with its accent background.

![The editor and the preview side by side](helix/10-preview.png)

## 4. Live editing beside the preview: pass

**The chart** (`documents/chart.comp.md`, `@comp-markdown/chart@1`), typed into a new buffer, all of it: no question
came up while typing. The import has a warning, *your site can't load `@comp-markdown/chart`: install it, or …*, and
the code actions offer *Add npm for `@comp-markdown` to compmd.config.json*. As in the other editors, it was left
unanswered.

![The offer, a code action](helix/13-pack-warning.png)

*Open preview* showed the bar chart. Each change, unsaved, showed in the preview: Beans from 42 to 60 (the axis
rescaled to 60), and a new row, Onions 30 (a fourth bar).

![The chart](helix/14-chart.png)
![Beans at 60, unsaved](helix/15-chart-edited.png)
![A row added](helix/16-chart-row-added.png)

**The music sheet** (`documents/music.comp.md`, `@comp-markdown/music-abc@1`): the staff, its title and a Play button.
In the editor the tune is highlighted. The tune's first note changed from `C` to `G`, unsaved, and the staff's first
note moved up.

![The music sheet](helix/17-music.png)
![Its first note changed](helix/18-music-edited.png)

## Problems

None new for CompMD:

1. **The npm offer** (CMD-759): Helix shows no question, only the code action, which is what CMD-759's fix could do
   everywhere (a note on CMD-759).
2. **A Markdown alert** (CMD-754): the warning, and the preview shows it as a plain quote (a note on CMD-754).

For Helix itself: `hx --grammar fetch` asks for a GitHub login for `gotmpl`, whose repository is gone.
