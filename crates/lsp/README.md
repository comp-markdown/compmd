# compmd-lsp

The [CompMD](https://compmd.dev/) language server ([its design](https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md)): one binary, `compmd-lsp`, which an editor starts and speaks LSP with over its standard input and output (`compmd-lsp --stdio`).

- Each open document has a worker of its own, which keeps the document's processor and applies the writer's edits to it incrementally; the diagnostics are published after each, with their code, severity, related places and a link to the spec's catalog.
- A document's root, configuration and packs are read as its hosts read them (`compmd-project`), so the editor shows what the site renders; its components are analysed too (W104, `compmd-components`).
- The settings are the editor's, under `compmd` (`workspace/configuration`, or `initializationOptions`): `packs.suggest`, `packs.network`, `packs.index`, `preview.browser`, `trace`, the drawing's `render` (below), values as inlay hints' `render.values`, `markdown.enabled`, the tables' `tables.alignOnType` and `tables.alignOnFormat` (both `true`), and `objectTypes`, below.
- **A host's object types** (spec §8.6): an app whose `host:` sources are objects gives the server its declarations, `{types, sources}`, so the editor checks a document as the app's processing does, and completion and hover on `md.data.book.` list the type's fields with their labels and docs. An app that runs the server sends them as the `objectTypes` setting, and sends them again when its types change; for an editor its user starts, the app writes them to a JSON file that `compmd.config.json`'s `editor.objectTypes` names (`"./object-types.json"`), which the server reads again when it changes. The setting wins. Declarations of the wrong shape, or that the processing refuses, are told once, and documents are checked as with none: a source with no type is `dyn` until it is read.
- A change to the configuration, a package, a lock file or an imported file reloads the open documents.
- An import of one of CompMD's own packs (`@comp-markdown`) that the site can't load is warned about on its line. The server asks once per project whether to add npm as their registry (`window/showMessageRequest`); **Add**, or the import's quick fix, the command `compmd.addRegistry` (the document's URI its argument), writes it into the configuration on the disk, or a new `compmd.config.json`, and says which file it wrote (`window/showMessage`).
- Completion, hover, signature help and go to definition, from the processor's hints (`hint_at`, `signature_at`, `definition_at`): components, params and their values, slots, frontmatter keys, types, `md.` paths, and functions with their documentation from the processor's catalog; a component of the project's folder or installed packs completes with the import that takes it, in the frontmatter's own syntax, and so does a code block's language one of their code renderers renders; on a code block whose language none the document names renders, the quick fix *Import `<pack>` to render this block*.
- Links and headings ([its design](https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md#links-and-headings), decision 15), in CompMD and plain Markdown files alike: go to definition on a link (its file, the heading its `#anchor` names, a passage's first match, a reference's definition), references (on a heading, every link to its anchor and every wiki link to it across the project; on a reference or a definition, its label's uses), a hover on a link (the target's section, its first 12 lines), completion (after `](` and in a reference definition's target, the project's files relative to the document; after `#`, the anchors of the file before it or of the document; after `[text][`, the document's reference labels; after `[[`, in a document that has wiki links, the project's pages by name and, after `#`, their headings by text; `compmd.links.completion`, `true`), a warning on a broken link (a link to a project file that isn't there, a heading anchor its target hasn't, a passage that matches nothing in it, a wiki link to a page or a heading that isn't there, a reference whose label no definition defines; source `compmd`, code `broken-link`, the server's own; a target the index hasn't read, or that isn't Markdown, has its anchors unchecked, and a wiki link's page is checked once the index has read the root; `compmd.links.diagnostics`, `true`), rename (`textDocument/prepareRename` and `rename`: a heading's text, with every link to its anchor across the project given the anchor the processor gives the new text and every wiki link to it the new text; a reference's or a definition's label, with its uses; `workspace/willRenameFiles`: a file or a folder renamed or moved, every link to it given its new path and a moved file's own relative links written from its new folder, a link from the root staying one and a `./` staying, and a wiki link given the file's new name; `compmd.links.rename`, `true`), and workspace symbols (`workspace/symbol`: every file's headings, the query's characters in order, any case). **Wiki links** (`[[Page#Heading|label]]`) are links in a CompMD document that opts in with `md.syntax` and, with `compmd.markdown.wikiLinks` (`false`), in a `.md` file: a page is a project file by its name without `.comp.md` or `.md`, any case, the nearest to the document first, or by the end of its path where it writes folders; a heading is named by its text, any case, or its anchor; `compmd.links.wiki` (`true`) set to `false` leaves them unfollowed. A **passage** link (`#:~:text=[prefix-,]start[,end][,-suffix]`) is matched in its target's source text as written. A heading's anchor is the expanded tree's (spec §12.3). They come from a **project index** per root: its Markdown files' headings and links, read in the background when its first document opens, skipping `node_modules`, hidden folders and what `.gitignore` names, at most 10,000 files of at most 1 MB; an open document's entry follows its edits, and a file changed on the disk is read again. `compmd.links.enabled` (`true`) set to `false` switches them all off.
- **Templates**: completions with snippets at the start of a line, from the signatures the document can name: each component as a container when it takes a body (its required params as tab stops, the value its type takes first or a choice of its enum's members, and its other params in a choice; a line for each named slot), else as a leaf, and inline either way; in a container, a line for each slot its signature declares; a `row` of two boxes; a `compmd` component definition and a signature fence for a host-language component.
- **Refactorings** ([their design](https://github.com/comp-markdown/compmd/blob/main/docs/refactorings.md)), each keeping the document valid; one that can't be done is refused with the reason:
  - **rename a component** (`textDocument/prepareRename` and `rename`, at its name where it is used, closed or defined): every place the document writes it, and its frontmatter entry. An imported component changes only its local name (`as`). A defined one changes its `md.export` entry too, and each project file that imports this one by path is renamed with it, unless the document is published by name (`export.pack`), whose public name stays. A built-in, a name taken with `names: "*"`, and a new name that isn't a name or that the document can already name are refused (`RequestFailed`, with the reason);
  - **inline** (`refactor.inline`) a use of a `compmd` component the document defines or imports from a `.comp.md` file: its body, with the arguments, defaults, slots and fallback written in, headings shifted under the use's, inside `::: box {…}` when the fence or the use has params for its box; offered disabled when the body needs its definition's scope;
  - **a leaf into a container, and back** (`refactor.rewrite`), its fallback becoming the default slot's paragraph;
  - **extract** (`refactor.extract`) a selection (whole blocks, or text in a line) into a new `compmd` component, `myComponent`, in the document or in a file of its own, imported; and a definition into a file of its own. A new file is written by the server (the command `compmd.writeNewFile`, its URI and text, never over a file), since some editors leave a file an edit makes unsaved. In VS Code, the new name's rename starts at once (`compmd.renameAt`, a command of the extension's).
- Document symbols (headings, containers and their slots, leaves, definitions, nested as the document nests them), folding (the frontmatter, containers, definitions, code blocks), and `compmd/blocks`, a request of CompMD's own: each code block a code renderer renders, with its language, its renderer and the range of its text, for an editor package to hand to the writer's server for that language, and the pack's TextMate grammar for it (`textmate`, a path on this machine), for an editor that highlights the block with it.
- Semantic tokens (`textDocument/semanticTokens/full` and `/range`) by the token names every CompMD grammar shares (`compmd-grammars`' `syntax/tokens.json`), from the processor's `tokens()`; a name that stands for no component has the modifier `unknown`. The legend also has `keyword`, `comment`, `number`, `function`, `regexp`, `class` and `enumMember`, which an editor package gives a rendered block's tokens from its pack's own grammar.
- Values as inlay hints (`textDocument/inlayHint`): beside each interpolation and expression param, the value the last render gave it, from the processor's `evaluations()` ([its design](https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md), decision 9); below.
- The drawing plan (`compmd/drawing`, a request of CompMD's own): what an editor draws in place of, or beside, a document's text, for a renderer that knows no Markdown or CompMD ([its design](https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md)); below.
- Tables aligned in the text ([its design](https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md), decision 7), below: by formatting (`textDocument/formatting`, and `rangeFormatting` for the tables a range meets), and as they are typed (`textDocument/onTypeFormatting`, on `|` and a newline); and changed by the code actions on a table (`refactor.rewrite`).
- Markdown files ([its design](https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md), decision 13): a `.md` file is read as the spec reads it (section 2). With an `md` key in its frontmatter it is CompMD, served as a `.comp.md` file is. Without one it is CommonMark and GFM: `:::`, `{…}` and `{{…}}` stay text, and it has Markdown's features only: the drawing, tables aligned and their code actions, folding, symbols, and the preview, which renders it as CommonMark and GFM; no CompMD diagnostic, completion, hover or inlay hint. Its one other code action, *Read as CompMD* (`refactor.rewrite`), adds `md.version: 1` to its frontmatter, or a frontmatter with it. `compmd.markdown.enabled` (`true`) set to `false` switches `.md` files off: no answers and no diagnostics, live; `compmd.render.markdownFiles` (`true`) set to `false` switches off only their drawing.
- Positions are counted in UTF-32 or UTF-8 when the editor offers them, else UTF-16.
- The preview: the command `compmd.preview` (`workspace/executeCommand`, the document's URI its argument) and the code action *Open preview* open the document's page in the browser, the system's or `preview.browser`. The server serves it on `127.0.0.1` under a random token, the frames on a port of their own, and sends it each change; its page is `@compmd/devtools`'s preview, built into `preview/` (`pnpm --dir npm-packages/devtools/preview build`) and embedded by `build.rs`. A build without it says so when the preview is asked for.

## The drawing plan

What an editor's renderer implements to draw a document in place ([a document drawn in the editor](https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md), decisions 1 to 6 and 11). The server makes the plan from the processor's tree; the renderer applies its marks with the editor's own API, and reveals them.

### Capabilities

The client declares the drawing in `initialize`, in its capabilities' `experimental`: the primitives it draws, whether it takes refreshes, and whether it hides Markdown's inline markup in a `.md` file (`concealsMarkdown`: `**`, a code span's backticks, a link's address, as Neovim's Markdown parser does at `conceallevel` 2), so a table's cells are padded to their widths as it shows them. A name that is no primitive is let go.

```json
{ "capabilities": { "experimental": { "compmd": { "drawing": { "primitives": ["hide", "replace", "insert", "line", "prefix", "style"], "refreshSupport": true, "concealsMarkdown": false } } } } }
```

The server then answers `"experimental": { "compmd": { "drawing": {} } }` in its capabilities. A client that declares nothing gets neither, is sent no drawing message, and a plan it asks for anyway has no marks.

### `compmd/drawing`

A request from the client: the document and the range it shows (with some lines around it), asked on scrolling and on editing. A client that draws `block` also sends its `window`: its text's width in display cells and whether it wraps long lines, and asks again when the window is resized.

```json
{ "textDocument": { "uri": "file:///notes/harbour.comp.md", "version": 4 }, "range": { "start": { "line": 0, "character": 0 }, "end": { "line": 60, "character": 0 } }, "window": { "width": 80, "wrap": true } }
```

The answer is the plan of the lines of the range, its marks sorted by where they start, every range and position in the encoding agreed at `initialize`:

```json
{ "version": 4, "marks": [ … ] }
```

The plan is always of the text as the server holds it, which has every change the client sent before the request; `version` says which. A renderer drops a plan whose version is older than its buffer's; the request's own version isn't checked. A document that isn't open is answered with `null`.

### `compmd/drawing/refresh`

A request from the server, with no params and no result, as `workspace/inlayHint/refresh` is: the client asks again for the plans of the documents it draws. It is sent only to a client that declared `refreshSupport`, when the drawing settings change, and after a change that moved marks beyond the lines it edited: the lines of an element that spans lines (a container from its opener to its closer, a fenced code block, a table, a block quote, a setext heading, the frontmatter) aren't where they were moved by the lines the change added or removed, or a table's header's pipes moved (a fence opened, a closer typed, a column widened). It may be sent more often than needed.

### Marks

A mark is one primitive, named by its `kind`. Lines count from 0. `reveal` is the lines the mark gives way on: while the cursor is on one of them, the renderer shows the raw text instead (decision 5). A mark that only decorates (a `style`, a `prefix`, an `insert` of a container's gutter) has no `reveal` and never gives way, but for the frontmatter's `style`, which gives way with its fences.

```json
{ "kind": "hide", "range": { "start": { "line": 4, "character": 0 }, "end": { "line": 4, "character": 7 } }, "reveal": { "first": 4, "last": 4 } }
{ "kind": "replace", "range": { "start": { "line": 0, "character": 0 }, "end": { "line": 0, "character": 2 } }, "text": "H2", "style": "compmd.heading.marker", "reveal": { "first": 0, "last": 0 } }
{ "kind": "insert", "position": { "line": 3, "character": 2 }, "text": "│ ", "style": "compmd.container.border" }
{ "kind": "line", "line": 7, "above": true, "segments": [], "fill": { "text": "─", "style": "compmd.rule" }, "reveal": { "first": 7, "last": 7 } }
{ "kind": "prefix", "lines": { "first": 8, "last": 12 }, "text": "│ ", "style": "compmd.container.border" }
{ "kind": "style", "range": { "start": { "line": 0, "character": 0 }, "end": { "line": 0, "character": 8 } }, "style": "compmd.heading.2", "wholeLine": true }
{ "kind": "block", "lines": { "first": 14, "last": 14 }, "rows": [[{ "text": "│ ", "style": "compmd.container.border" }, { "text": "The harbour wakes", "style": "compmd.text" }], [{ "text": "│ ", "style": "compmd.container.border" }, { "text": "before the boats", "style": "compmd.text" }]], "reveal": { "first": 14, "last": 14 } }
```

- `hide`: the range isn't shown. A range from a line's start to the next line's start hides the whole line.
- `replace`: the range is shown as `text`.
- `insert`: `text` at `position`, shifting what follows.
- `line`: a line of its own above (or below) `line`: its `segments` in turn, then, when there is a `fill`, its text repeated to the window's edge. A `line` above a line that a `hide` hides whole stands in that line's place: a rule, a frontmatter's fence.
- `prefix`: `text` at the start of each of `lines`, on every row of a wrapped line and on the lines of their own drawn on those lines too; the text is never moved under it (Emacs's `line-prefix` and `wrap-prefix`).
- `style`: the range in `style`, to the window's edge when `wholeLine`.
- `block`: the whole `lines` aren't shown, and its `rows` are drawn in their place, each a line of segments no wider than the window. Neovim draws the rows as virtual lines on the next line shown.

Each mark's text is plain characters from the glyph set; a style is a name, never a colour: the renderer maps it to its highlight group, face or theme colour. The styles: `compmd.heading.1` to `compmd.heading.6`, `compmd.heading.marker` (a heading's level, set back), `compmd.code.language`, `compmd.code.fence` (a fence's marks, set back), `compmd.code.inline`, `compmd.rule`, `compmd.bullet.1` to `compmd.bullet.4`, `compmd.checkbox.checked`, `compmd.checkbox.unchecked`, `compmd.quote.1` and deeper, `compmd.callout.note` (`tip`, `important`, `warning`, `caution`), `compmd.table.border`, `compmd.container.border` (a container's gutter and its markers), `compmd.component`, `compmd.slot`, `compmd.param`, `compmd.frontmatter.md` (set back) and `compmd.frontmatter` (the frontmatter, set back while the cursor is outside it), and `compmd.text` (a `block` row's own text).

### What is wider than the window

For a client that draws `block` in a window that wraps, a table wider than the window is laid out to fit it, as render-markdown.nvim wraps one, as a `block` in place of the marks on its lines: each column narrowed, the widest first, down to its longest word, and on down to one cell when those don't fit, a word wider than its column broken at its edge; each cell word-wrapped in its column, aligned as its column is; the borders, the rows and the delimiter row at the new widths. A table whose columns at one cell each don't fit, or whose rows aren't each a pipe, cells and a pipe, is drawn as *What is drawn* says.

The rows show the drawing's own styles (borders, inline code, params); the editor's own highlighting doesn't reach them. A table's block gives way on all its lines. A window that doesn't wrap has nothing laid out: a table's padded rows run on and scroll. Any other line wider than the window, a line in a container among them, wraps as the editor wraps it.

### What is drawn

| Element | With every primitive | Without one |
|---|---|---|
| ATX heading | the `#`s `replace`d by `heading.N` (`H1` to `H6` with `unicode`) in `compmd.heading.marker`, set back; the line `style`d to the edge (`heading.fill`) | no `replace`: the `#`s stay |
| setext heading | `heading.N` `insert`ed before the text; the underline hidden; the lines styled | |
| fenced code block | `code.language: inline` (the default): where it is written, the fences' marks `style`d in `compmd.code.fence`, set back, and the language in `compmd.code.language`; nothing on its lines, which the editor highlights as their language. `above`: the fences hidden, the language on a `line` above, its icon first with `nerd` | `above` with no `line`, or `fence`: the opening fence `replace`d by the language; no `replace` either: the fence's marks hidden, the language left |
| inline code | the span styled | |
| thematic break | hidden whole, a `line` in its place filled with `rule` | no `line`: its text `replace`d by as many `rule` glyphs, the line styled |
| list item | a bullet `replace`d by `bullet.N` by depth (four, then again); a number stays | no `replace`: the bullet styled |
| task item | `[ ]` and `[x]` `replace`d by `checkbox.unchecked` and `checkbox.checked` | no `replace`: styled |
| block quote | each line's `>` `replace`d by `quote`, in `compmd.quote.N` by depth | no `replace`: styled |
| GitHub alert | `[!NOTE]` `replace`d by its icon and title (`ℹ Note`); its `>`s in its callout style | no `replace`: styled |
| table | as render-markdown.nvim draws one, aligned or not: each `\|` `replace`d by `│`, each cell padded with `insert`ed spaces to its column's widest cell as shown (before its text in a column aligned right, around it centred), the delimiter row `replace`d by `├─┼─┤` at the columns' widths, a border `line` above and below (`table.borders`) where it is as wide as its row; each row's marks give way on its line; wider than a window that wraps, a `block` | no `line`: no borders; no `insert`: no padding; no `replace`: the pipes and the delimiter row styled |
| container | a gutter, `│ `, before the lines inside it, its slots' lines too (`prefix` at a line's start, `insert` at its column further in); its opener (with its `::: +` lines), slots and closer as written, their markers in `compmd.container.border`, its name in `compmd.component`, its params set back, a slot's name in `compmd.slot`; no borders | no `prefix`: the gutter `insert`ed on each line, a line wider than the window wrapping as the editor wraps it |
| leaf | its name in `compmd.component`, its params (with their continuation lines) set back | |
| frontmatter | its fences hidden whole, a `line` filled with `rule` in each one's place (`frontmatter`); its lines between them `style`d in `compmd.frontmatter`, set back; its `md` key set back (`param`); a fence gives way while the cursor is on it, the lines' style while the cursor is anywhere in the frontmatter | no `line`: the fences' text `replace`d by `rule` glyphs |

Images, math, HTML, component definitions and link icons are left as written.

### Settings

Under `compmd.render`, applied at the next request, a change of them followed by a refresh:

| Setting | Default | |
|---|---|---|
| `enabled` | `true` | documents drawn at all |
| `heading`, `code`, `table`, `list`, `checkbox`, `quote`, `callout`, `rule`, `container`, `component`, `param`, `frontmatter` | `true` | each element's switch: `true`, `false` or its options, which turn it on |
| `heading.fill` | `true` | a heading's line in its style to the edge |
| `heading.marker` | `true` | the `#`s as the level's glyph (`H1`), a setext heading's glyph inserted and its underline hidden; `false`: as written, set back |
| `code.language` | `inline` | `inline` (as written, set back and coloured), `above`, `fence` or `off` |
| `code.fence` | `true` | the fences' marks set back (`inline`) |
| `table.borders` | `true` | a border above and below a table |
| `container.gutter` | `true` | the gutter, `│`, beside a container's lines |
| `frontmatter.rules` | `true` | the frontmatter's fences as rules |
| `frontmatter.dim` | `true` | the frontmatter's lines set back while the cursor is outside it |
| `glyphs` | `unicode` | `unicode` (`─ │ ┌ ● ☐ ☑`), `nerd` (Nerd Font icons for headings, languages and callouts) or `ascii` |
| `glyph` | | the writer's own text for a glyph, by its name |
| `reveal` | `line` | `line` (a mark's part: a heading's line, a fence's, a table's lines), `element` (the whole element) or `off` (no mark gives way) |
| `markdownFiles` | `true` | `.md` files drawn; off, their plan has no marks, for a writer who keeps another plugin's drawing (*Markdown files*, above) |
| `values` | `true` | values as inlay hints ([below](#values-as-inlay-hints)); a change of it is followed by `workspace/inlayHint/refresh` |

`render.modes` (the modes a renderer draws in) is the renderer's own, read from the same namespace; the server ignores it.

The glyphs' names: `heading.1` to `heading.6`, `bullet.1` to `bullet.4`, `checkbox.unchecked`, `checkbox.checked`, `quote`, `callout.note` (`tip`, `important`, `warning`, `caution`), `rule`, `box.horizontal`, `box.vertical`, `box.top-left`, `box.top`, `box.top-right`, `box.left`, `box.cross`, `box.right`, `box.bottom-left`, `box.bottom`, `box.bottom-right`, and `language.<name>` (a code block's language, by its info string: `language.rust`), which only `nerd` has.

## Values as inlay hints

Beside each interpolation and each expression param of a document, the value the processor's last render gave it ([a document drawn in the editor](https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md), decision 9): `# {{md.doc.title}} = Harbour notes`, `{tone=(done ? "success" : "neutral")} = success`. They are on by default; `compmd.render.values` turns them off, and the server then answers with none.

- **Where:** after the interpolation's `}}` or the expression's `)`, with `paddingLeft`, and no `kind` (LSP's kinds are a type and a parameter; without one, the client falls back to its default). Only those whose place is in the range asked for.
- **The label:** `= ` and the value as interpolation writes it into text (spec §8.1): a string as itself, a number as JavaScript's `String(n)` (`12.5`, `1e+21`), `true` or `false`, a record with a string `name` as its name, and `null` as nothing, `=` alone. A list is its size, `= [3 items]`, and another map its keys', `= {2 keys}`. A value longer than 40 characters is cut to 40, ending in `…`; a line break in it is a space.
- **The tooltip:** what the label leaves out: the whole text of a value cut short, a list's or a map's JSON, `null`; at most 1000 characters.
- **Evaluated more than once** (in an `each`, a template slot, a component's definition, or at a responsive body's breakpoints): the first value and how many times, `= Ana, … (3)`.
- **None** for an evaluation that failed (its diagnostic says why: one failed iteration is enough), for what the render didn't reach (the branch an `if` didn't take), for what another document or an example evaluates, and for the interpolations of link and image destinations.
- **Refreshes:** `workspace/inlayHint/refresh`, only to a client whose `workspace.inlayHint.refreshSupport` is `true`, when `render.values` changes and, while they are shown, when an edit or a reload changes the values the document's hints show (a frontmatter key, a data file), not when it only moves them.

## Tables

A GFM table is read from the processor's tree, so its cells are where GFM puts them: an escaped pipe (`\|`) is a cell's text, and a pipe in a code span splits cells, as GitHub shows them.

- **Aligned:** each cell is padded with spaces to its column's width, the widest cell's on screen (an East Asian wide character takes two columns) and at least three; a column aligned right has its cells' spaces on their left, a centred one on both sides; the delimiter row's dashes are as wide, its colons kept; the pipes line up. Only spaces change, and the delimiter row's dashes. A row keeps what is before it on its line (a list's indentation, a quote's `>`), its outer pipes as it writes them (a table without them gets none), and the cells it has: a missing cell, which GFM shows empty, isn't added. The edits are only of the lines that change, a run of spaces at a time, so a cursor keeps its place.
- **On type:** a `|` typed in a table aligns it; a newline, the table on the line it ended. `tables.alignOnType` switches it off, `tables.alignOnFormat` the formatting's.
- **Code actions**, at the cursor's cell, each leaving the table aligned: *Insert a row above* or *below* (not above the header), *Delete the row* (a body row), *Insert a column before* or *after*, *Delete the column* (when there is another), *Move the column left* or *right*, *Align the column left*, *center* or *right*, *Remove the column's alignment*. None of a row's on the delimiter row. A column's change gives every row a cell in each column first, and an empty cell at a row's end gets a pipe there.

## Status

In development, released with CompMD's packages at the same version. It isn't published on crates.io.

**Versions:**
- **0.15.0:** on the processor's 0.15.0, the spec's draft `1.0-draft.26`, under the Apache License 2.0 from this version (MIT before). A host's object types (spec §8.6): the `objectTypes` setting, or the file `compmd.config.json`'s `editor.objectTypes` names, checks a document as the app's processing does, with completion and hover on an object's fields. Every document gets `@compmd/basics` (`foldable`, `steps`, `tabs` and `tab`) without importing it, unless the configuration says `"basics": false`, with completion, hover and the preview drawing them; a pure expression names IANA time zones, the formatting functions take a locale, `md.parseDate` is new, and `optional.none()` is typed from its other branch. The preview offers **Host style**, the page's look chosen from the Developer Tools' host styles, which the server serves to its frames under `host-styles/` in place of its one stylesheet, the choice kept between runs; and it shows the sandbox's dialog asking the reader about a data origin. Known packs from the pack index ([its design](https://github.com/comp-markdown/compmd/blob/main/docs/pack-index.md), decision 7): completion, auto-import and their quick fixes offer the components the index lists, each listed pack's newest version's, with their signatures and docs, read once for the server and kept in the user's cache (`packs.index`, CompMD's index by default, `""` for none; off with `packs.network: false` but for what was kept). `@comp-markdown` is no longer a suggested scope by default: the index lists CompMD's packs.
- **0.14.0:** a component's documentation, from its signature (spec §7.3): a hover on a component shows its `doc`, its params and slots with theirs, and its examples as ` ```compmd ` blocks; a hover on a slot shows its `doc`; completion items for components and slots, and signature help, carry their docs. The built-ins are documented, so a hover on `box` shows what one on a pack's `card` does. The preview draws each example of the document's own definitions under its definition. W127 for a `doc` or `examples` of the wrong type. A `preview.browser` that names no program, no file at its path and no name on `PATH`, is the preview request's error on every platform, where an emulated process start could take it for one that started.
- **0.13.0:** the drawing as render-markdown.nvim draws: a table's cells are padded to their columns' widths as they show, whether its text is aligned or not (after the text, before it in a column aligned right, around it centred, never at a pipe), its borders drawn only on a row as wide as the header, each row giving way on its own line; a client that hides Markdown's inline markup in a `.md` file says so (`concealsMarkdown`), and its cells are measured without it. A long line in a container is no longer laid out as a `block`: it wraps as the editor wraps it, its gutter an `insert`. A table wider than a window that wraps is still laid out as a `block`.
- **0.12.0:** the first version: documents and their diagnostics, settings, watched files, semantic tokens, completion, hover, signature help, go to definition, document symbols, folding and `compmd/blocks`. Packs: CompMD's own (`@comp-markdown`) with no configuration, known packs from registries that complete with their import (`packs.suggest`, `packs.network`), the question and the quick fix that write their registry into the configuration (`compmd.addRegistry`), and *generate* and *update signature* for a host-language component. Links and headings, in CompMD and Markdown files: go to definition, references, hover, completion, the `broken-link` warning, rename of headings, labels and files, and workspace symbols, from a project index, wiki links and passage links included (`links.enabled`, `links.completion`, `links.diagnostics`, `links.rename`, `links.wiki`, `markdown.wikiLinks`). Markdown files: a `.md` file without an `md` key is CommonMark and GFM, with Markdown's features and the code action *Read as CompMD* (`markdown.enabled`). The drawing plan, `compmd/drawing` and `compmd/drawing/refresh`, for an editor's renderer (`render`); tables aligned on formatting and as they are typed, with code actions on their rows and columns (`tables.alignOnType`, `tables.alignOnFormat`); values as inlay hints (`render.values`); and the preview in the browser, `compmd.preview` and *Open preview* (`preview.browser`).
