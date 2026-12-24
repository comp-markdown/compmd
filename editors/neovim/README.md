# compmd.nvim

CompMD in Neovim: `.comp.md` files as the file type `compmd`, highlighted by CompMD's tree-sitter grammars with the
languages inside them injected, and the language server, `compmd-lsp`, with `:LspCompmdPreview`, the document in the
browser. Both `.comp.md` and `.md` files are drawn in place: headings, code blocks, lists, quotes, tables and CompMD's
containers with a gutter, the raw text back on the cursor's line ([Markdown files](#markdown-files)). It works with
any plugin manager, or none, and with or without a distribution such as LazyVim. Published as
[`comp-markdown/compmd.nvim`](https://github.com/comp-markdown/compmd.nvim) until its entries are upstream
([editor support](https://github.com/comp-markdown/compmd/blob/main/docs/editor-support.md), decision 6).

It is developed in [`comp-markdown/compmd`](https://github.com/comp-markdown/compmd), in its `editors/neovim/` folder,
where changes are made; `comp-markdown/compmd.nvim` is that folder published as a repository of its own, which plugin
managers install. A change there reaches it by the folder's history split out and pushed as its `main`, with the
maintainer's go:

```sh
git subtree split --prefix=editors/neovim --branch compmd-nvim
git push git@github.com:comp-markdown/compmd.nvim.git compmd-nvim:main
```

Its CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs [`test/check.lua`](test/check.lua) in Neovim
0.12.0 and the latest release, with nvim-treesitter's `main`, the grammars from `comp-markdown/compmd-grammars` and the
released `compmd-lsp`.

## What it needs

- **Neovim 0.12** or later.
- **[nvim-treesitter](https://github.com/nvim-treesitter/nvim-treesitter)'s `main` branch**, with `git` and the
  tree-sitter CLI, which build the grammars.
- **`compmd-lsp`** on the `PATH`: from npm (`npm i -g @compmd/lsp`), cargo (`cargo install compmd-lsp`) or the
  release's binary.

## Install

With [lazy.nvim](https://github.com/folke/lazy.nvim):

```lua
{ 'comp-markdown/compmd.nvim', dependencies = { 'nvim-treesitter/nvim-treesitter' } }
```

With Neovim's own `vim.pack`:

```lua
vim.pack.add({ 'https://github.com/nvim-treesitter/nvim-treesitter', 'https://github.com/comp-markdown/compmd.nvim' })
```

Any other manager the same way: the plugin has no `setup()` to call. Then, once, install the grammars:

```vim
:TSInstall compmd
```

which installs `compmd` with the two it needs, `compmd_inline` and `cel`, and their queries.

## What it does

| File | What it does |
|---|---|
| [`ftdetect/compmd.lua`](ftdetect/compmd.lua) | `.comp.md` files are `compmd`, not Markdown |
| [`plugin/compmd.lua`](plugin/compmd.lua) | adds the three grammars to nvim-treesitter (from `comp-markdown/compmd-grammars`), and enables the language server |
| [`ftplugin/compmd.lua`](ftplugin/compmd.lua) | highlights a `compmd` buffer by its grammar, once it is installed |
| [`lsp/compmd.lua`](lsp/compmd.lua) | `compmd-lsp --stdio` for `compmd` and `markdown` buffers, with `:LspCompmdPreview`, and the drawing |
| [`lua/compmd/drawing.lua`](lua/compmd/drawing.lua) | the drawing: the server's plan (`compmd/drawing`) as extmarks, and a highlight group per style |
| [`lua/compmd/markdown_plugins.lua`](lua/compmd/markdown_plugins.lua) | the other plugins that draw Markdown: whether one draws a buffer, and switching it off for that buffer |

The server's settings go where any server's do:

```lua
vim.lsp.config('compmd', { settings = { compmd = { --[[ the server's settings ]] } } })
```

and `vim.lsp.enable('compmd', false)` turns it off. The server's README lists them. A project whose documents read an
app's objects (`host:` sources, spec §8.6) needs no setting here: the app writes its object types to a file, and
`compmd.config.json`'s `editor.objectTypes` names it, so every editor checks the documents as the app does.

## The preview over SSH

With Neovim on a remote machine you reach over SSH, the preview opens in your own machine's browser. It needs a
`compmd-lsp` later than 1.5.0 on the remote.

1. On the remote, give the preview a port in Neovim's configuration. The pages are on it, and the frames on the next
   one:

   ```lua
   vim.lsp.config('compmd', { settings = { compmd = { preview = { port = 8437 } } } })
   ```

2. On your own machine, forward both ports, under the same numbers, in `~/.ssh/config`:

   ```
   Host my-server
     LocalForward 127.0.0.1:8437 127.0.0.1:8437
     LocalForward 127.0.0.1:8438 127.0.0.1:8438
   ```

3. Connect again (`ssh my-server`), open the document and run `:LspCompmdPreview`. Neovim shows the page's address
   instead of opening a browser on the remote; open it in your browser. `:messages` shows it again.

The preview listens on the remote's `127.0.0.1` only, so SSH is the only way in from another machine. A second Neovim
open at the same time finds the ports taken: its preview is on two others, and a message says which; forward those, or
give it a port of its own. A second `ssh my-server` says it can't forward the ports, as the first one does: that is
harmless while the first stays connected. In a tmux session started outside SSH, Neovim can't tell that you came over SSH, and tries
the remote's browser; the error, when there is none, gives the address too.

## Markdown files

The server and the drawing serve `markdown` buffers too, by default. A `.md` file is CompMD when its frontmatter has an
`md` key, as the spec says; otherwise it is plain Markdown and gets Markdown's part only: the drawing, tables aligned
as they are typed and their code actions, folding and the preview, with the code action *Read as CompMD*. Neovim's
`markdown` parser still highlights it.

**Beside another plugin that draws Markdown**,
[render-markdown.nvim](https://github.com/MeanderingProgrammer/render-markdown.nvim) (LazyVim's Markdown extra has it) or
[markview.nvim](https://github.com/OXY2DEV/markview.nvim), only one of the two draws a buffer, with nothing to set:

- a plain `.md` file is left to the other plugin, whose own switch turns its drawing off and on;
- a `.md` file with an `md` key, and a `.comp.md` file, is drawn by this one, and the other is switched off for that
  buffer only. That needs a `compmd-lsp` later than 1.5.0: with an older one, every `.md` file is left to the other
  plugin.

To have this plugin draw the plain ones too, disable the other. To turn Markdown files off, or only their drawing:

```lua
vim.lsp.config('compmd', { settings = { compmd = { markdown = { enabled = false } } } }) -- no Markdown files at all
vim.lsp.config('compmd', { settings = { compmd = { render = { markdownFiles = false } } } }) -- served, not drawn
```

## The drawing

The server plans what is drawn and the plugin draws it with extmarks, as render-markdown.nvim draws, over the text that
is there: a heading's `#`s as its level (`H1`), a code block's fences set back and its language coloured, its code
left to Neovim's own highlighting of the language, bullets and checkboxes as glyphs, quotes and alerts with their bars
and icons, a table as a box, a container's lines with a gutter (`│`) before them, and its opener and closer as written,
a leaf's params set back, the frontmatter's fences as rules and its lines greyed out. A mark gives way to the raw text
while the cursor is on its line, or on its element (the frontmatter's grey while the cursor is anywhere in it); the
drawing's colours are drawn over tree-sitter's and the server's semantic tokens; it is drawn in normal, insert, command
and terminal mode, and the raw text shows in visual mode.

In a `.md` buffer, the drawing hides only what its own marks hide. Neovim's Markdown highlighting would also hide a
code block's fences and language at the drawing's `conceallevel`, on the cursor's line too: the plugin highlights a
drawn `.md` buffer with Neovim's block query without those, and leaves the inline query as it is, which hides `**`,
backticks and link addresses. It does that through `vim.treesitter.highlighter.new`, which isn't a public API; the
check below fails if a Neovim changes it.

A table is drawn as render-markdown draws one, whether its text is aligned or not: its cells padded to their columns'
widths as they are shown (in a `.md` buffer, without the `**`, backticks and link addresses Neovim's Markdown parser
hides; with inlay hints on, `vim.lsp.inlay_hint.enable()`, with the values beside its interpolations), its borders where
they line up, each row as written while the cursor is on it. Wider than a window that wraps,
it is laid out to fit it: its columns narrowed and its cells wrapped in them, drawn as virtual lines in place of the
text, so they show the drawing's colours but not tree-sitter's, and the whole table shows as written while the cursor
is in it. It is laid out again when the window is resized; in a window with `nowrap`, as LazyVim's are, its padded
rows run on and scroll. A long line in a container wraps as Neovim wraps it. A line that stands for one it hides (a
rule, a frontmatter fence) is drawn over that line. A table is aligned in the text as you type `|` (on-type formatting,
which the plugin turns on), or by formatting (`vim.lsp.buf.format()`). Everything is a server setting, under
`render`:

```lua
vim.lsp.config('compmd', {
  settings = {
    compmd = {
      render = {
        enabled = true, -- false: nothing drawn
        glyphs = 'unicode', -- or 'nerd', 'ascii'
        reveal = 'line', -- or 'element', 'off'
        modes = { 'n', 'i', 'c', 't' }, -- the modes drawn in, by their first letter
        -- Each element takes false to leave it as written, or its options:
        heading = { marker = true, fill = true }, -- marker = false keeps the #s, set back
        code = { language = 'inline', fence = true }, -- or 'above', 'fence', 'off'; fence = false: the ``` as written
        container = { gutter = true },
        frontmatter = { rules = true, dim = true },
        table = { borders = true },
      },
    },
  },
})
```

The server's README lists them all. Each style is a highlight group, `CompmdHeading1` to `CompmdHeading6`,
`CompmdHeadingMarker`, `CompmdCodeFence`, `CompmdCodeLanguage`, `CompmdContainerBorder`, `CompmdComponent`,
`CompmdParam` and the others, linked to the Markdown and tree-sitter groups by default, so a colour scheme restyles
them. A heading level takes the scheme's Markdown heading colour when the scheme has one; otherwise (Neovim's default
scheme draws headings as bold text) it is bold in a colour every scheme has: the diagnostics' warning, info, ok and
hint colours, then `Special` and `Comment`. Set one yourself to change it:

```lua
vim.api.nvim_set_hl(0, 'CompmdHeading1', { fg = '#e0af68', bold = true })
```

## Upstream

The entries that will replace the plugin, drafted in [`upstream/`](upstream): `parsers.lua` for nvim-treesitter (the
grammars at their release v1.0.1), `mason/package.yaml` for mason-registry (`@compmd/lsp` 1.1.0) and `lsp/compmd.lua`
for nvim-lspconfig (the server without the drawing, which stays this plugin's); the file type for Neovim's
`runtime/lua/vim/filetype.lua` is `ftdetect/compmd.lua`'s pattern. They wait for CompMD to be more widely used:
nvim-lspconfig asks for 100 stars on the server's repository or other evidence of users, mason-registry for 100 stars,
5000 VS Code installs or nvim-lspconfig's approval, Neovim takes a file type from Vim first, whose maintainer turns
away formats still young and little used, and nvim-treesitter takes a parser only for a file type Neovim detects. Each
pull request is opened then, with the maintainer's go. Text objects (`textobjects.scm`, a
component and its params) go to nvim-treesitter-textobjects the same way.

## Check

In `comp-markdown/compmd`, `cargo make neovim-check` builds `compmd-lsp`, clones nvim-treesitter's `main` into `target/neovim/`, and runs
[`test/check.lua`](test/check.lua) in a headless Neovim with the plugin on its runtime path and the grammars from this
checkout. render-markdown.nvim and markview.nvim are cloned there too. It checks:

- the file type;
- `:TSInstall compmd` installing the three parsers with their queries, and a buffer highlighted by its parser;
- each grammar's highlights, injected ones included;
- a container's fold;
- the server attaching, enabled by the plugin; its diagnostics, *Open preview*, `:LspCompmdPreview`;
- `compmd.preview` serving the page, with a browser that opens nothing;
- the drawing: a heading's glyph and its line giving way to the cursor, a container's gutter before its lines and the
  status column left as it is, the highlight groups, and a `.md` file drawn as Markdown, its `:::` left as text;
- tables, each line rebuilt as drawn from the text, the extmarks and what Neovim's highlighting hides (a headless
  Neovim has no screen): an aligned table's box lined up, typing `|` aligning an unaligned one, and a table with bold,
  a code span and a link in its cells lined up as shown;
- an unaligned table drawn as a box, its cells padded, in a window that wraps and one that doesn't;
- a table with values in its cells lined up with inlay hints off and on, and laid out again as soon as a command
  switches them, in a second Neovim that waits for keys as a writer's does;
- beside render-markdown.nvim and markview.nvim, each in a Neovim of its own, only one plugin's marks in a buffer: the
  other's in a plain `.md` file, this one's with an `md` key, as the key comes and goes, and in a `.comp.md` file;
- a table wider than the window laid out to fit it and shown as written while the cursor is in it, and a long line in
  a box left to wrap with its gutter;
- the frontmatter's fences drawn as rules, one still drawn while the cursor is on the other, its lines set back over
  tree-sitter's colours and shown as written while the cursor is in it; the modes drawn in by default;
- a container whose opener goes on over a `::: +` line: the gutter on the lines inside only, its lines as written;
- a code block in a `.md` file: its fences set back and its language coloured, and shown, on the cursor's line too.

It needs `nvim` 0.12, `git` and the tree-sitter CLI. It isn't part of `cargo make ci`.

## Try it

In `comp-markdown/compmd`, `cargo make nvim-interactive [file]` builds the same and opens Neovim with the plugin in place of your own config
([`test/interactive.lua`](test/interactive.lua)), on the file, or without one on a copy of the Author's Guide's
containers example in a temporary folder. Then `:Inspect` shows a span's captures, `zc` folds a container, `K` hovers,
`gra` lists the code actions and `:LspCompmdPreview` opens the preview.

## License

[Apache 2.0](LICENSE).
