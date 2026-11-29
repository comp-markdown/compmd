# 21. Editors and the language server

Writers edit CompMD in their own editors, and what an editor knows of CompMD comes from one program, the language server `compmd-lsp`: its diagnostics are the processor's, its project is read as your host reads it, and its drawing plan is what Neovim and Emacs draw in place. This chapter is the server for a developer: installing it, the project it reads, its settings in each editor, the packages that bring it to each, and the drawing protocol, for an editor that wants to draw. Writing in an editor is [the Author's Guide's chapter 20](../authors/20-writing-in-an-editor.md).

## The server

`compmd-lsp` is a Rust binary, released with the packages at the same version: on npm (`npm install -g @compmd/lsp`, which installs the binary for the platform through a package of its own), on crates.io (`cargo install compmd-lsp`), and as six binaries on each [GitHub release](https://github.com/comp-markdown/compmd/releases), with their `SHA256SUMS`. An editor starts it with `compmd-lsp --stdio` and speaks the Language Server Protocol with it.

Each open document has a worker of its own, which keeps the document's processor and applies each edit to it incrementally, so the diagnostics follow the writer's typing. What it serves, besides the protocol's usual features (diagnostics, completion, hover, signature help, go to definition, references, rename, symbols, folding, semantic tokens, inlay hints, formatting): the preview in the browser (the command `compmd.preview`, and the code action *Open preview*), CompMD's own requests (`compmd/blocks`, `compmd/drawing`, below), and `.md` files read as the spec reads them, CompMD with an `md` key in their frontmatter and plain Markdown without.

## The project it reads

A document's *root* is the nearest folder above it with a `compmd.config.json`, or a `package.json` with a `compmd` object, as `@compmd/vite` finds a page's; else the workspace folder the editor gives (mostly a git repository's top); else the document's own folder. The server reads that root as `@compmd/vite` and the Tauri plugin do (`compmd-project`, chapter 20): the configuration (chapter 22), the installed packs and their signatures, the document's imports and data files, and the components in the folder, whose props it reads (W104). A change to any of them, on the disk, reloads the open documents. What the writer sees is what the app renders.

A document that imports one of CompMD's own packs, which the site can't load, is warned about on its line, and the server asks once per project whether to add npm as their registry; *Add*, or the import's quick fix, writes it into the configuration.

## Its settings

The settings are the editor's, under `compmd`, sent as the protocol's `workspace/configuration` (or `initializationOptions`), and applied without a restart:

| Setting | What it is |
| --- | --- |
| `packs.suggest`, `packs.network` | completing packs from the registries, and whether the server may fetch their lists |
| `preview.browser` | the command the preview opens the page with, instead of the system's browser |
| `render` | the drawing: `enabled`, a switch per element (`heading`, `code`, `table`, `list`, `checkbox`, `quote`, `callout`, `rule`, `container`, `component`, `param`, `frontmatter`), `glyphs` (`unicode`, `nerd`, `ascii`), `glyph`, `reveal` (`line`, `element`, `off`), `markdownFiles`, and `values` (values as inlay hints) |
| `markdown.enabled`, `markdown.wikiLinks` | `.md` files served at all, and wiki links in them |
| `tables.alignOnType`, `tables.alignOnFormat` | tables aligned as they are typed, and when the document is formatted |
| `links.enabled`, `links.completion`, `links.diagnostics`, `links.rename`, `links.wiki` | links and headings, each part on or off |
| `trace` | the server's log |

Every switch defaults to on, but `markdown.wikiLinks`; [the server's README](https://github.com/comp-markdown/compmd/blob/main/crates/lsp/README.md) has each with its options. Each editor sets them where it sets any server's:

```lua
vim.lsp.config('compmd', { settings = { compmd = { render = { reveal = 'element' } } } }) -- Neovim
```

```elisp
(setq-default eglot-workspace-configuration '(:compmd (:render (:reveal "element")))) ; Emacs
```

```toml
# Helix: languages.toml, or a project's .helix/languages.toml
[language-server.compmd-lsp]
config = { render = { reveal = "element" } }
```

## The packages

Each editor gets the server, CompMD's grammars and what it draws from a package of CompMD's own, developed in the repository's [`editors/`](https://github.com/comp-markdown/compmd/tree/main/editors) folder and published from it:

| Editor | Package | What it adds |
| --- | --- | --- |
| Neovim 0.12 | [`compmd.nvim`](https://github.com/comp-markdown/compmd.nvim) | the file type, the three grammars for nvim-treesitter (`:TSInstall compmd`), the server for `compmd` and `markdown` buffers (`lsp/compmd.lua`), `:LspCompmdPreview`, and the drawing by extmarks |
| Emacs 30 | [`compmd-ts-mode`](https://github.com/comp-markdown/compmd-ts-mode) | a major mode on Emacs's tree-sitter, the server through Eglot for it and for `markdown-mode` and `markdown-ts-mode` buffers, downloaded on first use, `compmd-ts-preview`, and the drawing by overlays |
| Helix | an entry in `languages.toml` and its queries ([`editors/helix/`](https://github.com/comp-markdown/compmd/tree/main/editors/helix)), on their way upstream | the languages, the grammars and the server, for `markdown` after Helix's own servers |

Each package's README says how it is installed and what each of its files does. Each is checked in its real editor: `cargo make neovim-check` (a headless Neovim), `cargo make emacs-check` (a batch Emacs) and `cargo make emacs-terminal-check` (a terminal Emacs, its screen read through tmux), and `cargo make helix-check` (a real Helix in tmux), each against the repository's own server and grammars; the published Neovim and Emacs packages' own CI runs their checks against the released server.

## Drawing in an editor

The server plans what an editor draws in place of, or beside, the text; the editor's *renderer* only applies the plan, with no knowledge of Markdown or CompMD ([a document drawn in the editor](https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md)). An editor that wants to draw:

1. **Declares it** in `initialize`, in its capabilities' `experimental`, with the primitives it can draw and whether it takes refreshes:

   ```json
   { "experimental": { "compmd": { "drawing": { "primitives": ["hide", "replace", "insert", "line", "prefix", "style"], "refreshSupport": true } } } }
   ```

   The server answers `"experimental": { "compmd": { "drawing": {} } }`, and plans only with the primitives declared: without `line`, a code block's language goes on its fence; without `prefix`, a container's gutter is an `insert` on each line.
2. **Asks for the plan** of the lines it shows, with some around them, after each edit and on a scroll: `compmd/drawing`, with the document's versioned identifier and the range, and, from a renderer that draws `block`, its window's width and whether it wraps. The answer is `{ version, marks }`; a plan for an older version than the buffer's is dropped.
3. **Draws each mark** with its own API. A mark is one of seven primitives: `hide` (a range not shown), `replace` (a range shown as a text), `insert` (a text at a position), `line` (a line of its own, above or below, filled to the window's edge), `prefix` (a text before each of some lines, wrapped ones too), `style` (a range in a style), and `block` (lines not shown, and rows in their place, for what is wider than the window). A style is a name, `compmd.heading.2`, never a colour: the renderer maps it to its highlight group or face, so a colour scheme restyles it.
4. **Reveals**: each mark carries `reveal`, the lines it gives way on; while the cursor is on one of them, the renderer leaves the mark out, so the writer edits the text as written.
5. **Asks again** when the server sends `compmd/drawing/refresh`: a change of the settings, or an edit that moved marks beyond the lines it changed (a closer typed, a table's column widened).

Neovim's renderer draws every primitive but `prefix` (`lua/compmd/drawing.lua`), Emacs's all but `block` (`compmd-ts-drawing.el`); each is a few hundred lines, and a good start for another editor's. The server's README has the request's and each mark's JSON, the table of what is drawn for each element with and without each primitive, and the styles.

## The rest of CompMD's own

- **`compmd/blocks`**: each code block a code renderer renders, with its language, its renderer and the range of its text, for an editor package to hand to the writer's server for that language.
- **`compmd.preview`**, through `workspace/executeCommand` with the document's URI: the server serves the document's page on `127.0.0.1` under a random token, the frames on a port of their own, sends it each change, and opens the browser at it; its answer is the page's address.
- **`compmd.addRegistry`**: writes npm as the registry of CompMD's own packs into the configuration.

Next: the appendices, starting with [the configuration's reference](22-the-configurations-reference.md).
