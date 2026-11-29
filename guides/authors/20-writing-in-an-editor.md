# 20. Writing in an editor

A CompMD document is a text file, so any editor opens it. Some do more: they colour its components and params, say what is wrong as you type, complete a component's name and its params, show a value beside each `{{…}}`, and draw the document in place, its headings, lists, tables and boxes as they will look, while the text you type stays as written. This chapter sets up Neovim, Emacs or Helix for CompMD, and goes through what writing there looks like.

## What each editor does

| Editor | What you get |
| --- | --- |
| **Neovim** 0.12 or later | everything: the document drawn in place, in the terminal too |
| **Emacs** 30 or later | everything, and in a window of its own, headings larger than the text |
| **Helix** | the colours, the mistakes, completion, the preview, tables aligned when you format; nothing drawn in place, which Helix can't do |

VS Code and Zed come next. In any editor, the playground at [compmd.dev/playground](https://compmd.dev/playground/) shows a document as it renders.

## The language server

What the three editors share is CompMD's *language server*, `compmd-lsp`: a program the editor starts beside it, which reads your document as a site does and tells the editor what it found. Install it once, with whichever you have:

```sh
npm install -g @compmd/lsp   # with Node.js
cargo install compmd-lsp     # with Rust
```

or download its file for your computer from the [latest release](https://github.com/comp-markdown/compmd/releases/latest). Emacs offers to download it for you the first time it is needed.

The server reads your document's folder as a site would: the `compmd.config.json` it finds above the document, the packs installed there, the data files beside it (chapter 6). What it says is what the published page will show.

## Neovim

Add the plugin, [`comp-markdown/compmd.nvim`](https://github.com/comp-markdown/compmd.nvim), with nvim-treesitter, which it builds CompMD's grammars with. With lazy.nvim:

```lua
{ 'comp-markdown/compmd.nvim', dependencies = { 'nvim-treesitter/nvim-treesitter' } }
```

or with Neovim's own `vim.pack`:

```lua
vim.pack.add({ 'https://github.com/nvim-treesitter/nvim-treesitter', 'https://github.com/comp-markdown/compmd.nvim' })
```

Then, once, install the grammars (it needs `git` and the `tree-sitter` command):

```vim
:TSInstall compmd
```

There is nothing else to set up: open a `.comp.md` file, and the server starts with it.

## Emacs

Install `compmd-ts-mode`:

```
M-x package-vc-install RET https://github.com/comp-markdown/compmd-ts-mode RET
```

then its grammars, `compmd`, `compmd-inline` and `cel`, each with `M-x treesit-install-language-grammar` (it needs `git` and a C compiler). The server starts with `M-x eglot` in a CompMD buffer; to start it with every one, add to your configuration:

```elisp
(add-hook 'compmd-ts-mode-hook #'eglot-ensure)
```

## Helix

Helix needs no plugin: CompMD is an entry in its `languages.toml` and a few query files, which are on their way into Helix itself. Until then, copy them from [`editors/helix/`](https://github.com/comp-markdown/compmd/tree/main/editors/helix): `languages.toml`'s entries into `~/.config/helix/languages.toml`, and the `queries/` folders into `~/.config/helix/runtime/queries/`. Then build the grammars:

```sh
hx --grammar fetch
hx --grammar build
```

## Writing

With the server running, the editor follows the document as you write:

- **Mistakes** are underlined where they are, with the diagnostic's code and message: a component that isn't imported, a param it doesn't take, a value of the wrong type. A fix, when there is one, is a *code action* at the mistake (Neovim's `gra`, Emacs's `M-x eglot-code-actions`, Helix's `space a`): importing the pack that has a component, adding a registry. [The diagnostics and their fixes](22-the-diagnostics-and-their-fixes.md) has every code.
- **Completion** offers what fits where you type: a component's name after `::`, with the import it needs added to the frontmatter for you; its params inside `{…}` and their values; `md.` paths in an expression; a link's file after `](`, and a heading after `#`.
- **Hover** on a component shows its signature: the params it takes and their types (chapter 15). On a link, it shows the start of the section it goes to.
- **Values** show beside each interpolation and expression, as the last render computed them: `# {{md.doc.title}}` with `= Harbour notes` after it. Emacs shows them by default; Neovim with `vim.lsp.inlay_hint.enable()` in your configuration, Helix with `display-inlay-hints = true` under `[editor.lsp]`.
- **Links and headings** are followed: go to a link's file or heading (Neovim's `Ctrl-]`, Emacs's `M-.`, Helix's `gd`); rename a heading, and every link to it follows; a link to a file or heading that isn't there is warned about.
- **Tables** align as you type: a `|` typed in a table pads its cells so the pipes line up, and so does formatting the document (Helix aligns them only when you format, with `:format`). Code actions on a table insert, delete or move a row or a column.
- **The preview** opens the document in your browser, as a site renders it, and follows as you type: the code action *Open preview* in any of them, `:LspCompmdPreview` in Neovim, `C-c C-p` in Emacs.

## The document, drawn

In Neovim and Emacs, the document is drawn in place: a heading's `#`s show as its level, `H1` to `H6`, and its line in its colour; a code block's fences are set back and its language coloured; bullets and checkboxes are symbols; quotes have a bar and alerts their icon; a table has borders; a container's lines have a bar, `│`, down their left side, and its opener and closer stay as written. The line the cursor is on shows its text as written, so you always edit what is there: move off it, and it is drawn again.

Nothing is changed in the file: the drawing is only how the editor shows it. Each part can be turned off, or the whole drawing; the server's settings (the [Developer's Guide](../developers/21-editors-and-the-language-server.md) lists them) go where each editor puts a server's settings. To keep a table's pipes as written, for example:

```lua
vim.lsp.config('compmd', { settings = { compmd = { render = { table = false } } } }) -- Neovim
```

```elisp
(setq-default eglot-workspace-configuration '(:compmd (:render (:table :json-false)))) ; Emacs
```

## Markdown files

The server and the drawing serve your `.md` files too. A `.md` file is CompMD when its frontmatter has an `md` key (chapter 1); otherwise it is plain Markdown, and gets what Markdown has: the drawing, tables aligned as you type, links and headings, and the preview. Its `:::` stays text, as GitHub shows it. To make a plain Markdown file a CompMD one, the code action *Read as CompMD* adds the key.

If you already draw Markdown with another plugin (render-markdown.nvim, markview.nvim, `markdown-mode`'s hidden markup), turn one of the two off, or the file is drawn twice. `markdown = { enabled = false }` leaves `.md` files to your other tools entirely, and `render = { markdownFiles = false }` keeps the rest of CompMD's help in them without the drawing.

Next: the appendices, starting with [the syntax at a glance](21-the-syntax-at-a-glance.md), everything a writer types in one place.
