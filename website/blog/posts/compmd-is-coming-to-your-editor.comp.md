---
title: "CompMD is coming to your editor"
date: 2026-11-29
summary: A tree-sitter grammar, a language server, and CompMD in Neovim, Emacs and Helix, drawn in place as you write, with a live preview beside it. VS Code and Zed are next.
tags: [editors, tools]
socialImage: { url: "compmd-is-coming-to-your-editor/social.png", alt: "CompMD is coming to your editor: a CompMD document in Neovim, with its live preview beside it." }
md:
  import:
    - from: "@comp-markdown/figure@0"
      names: [figure]
---

[CompMD](https://compmd.dev) is still in its early stages, but it is quietly becoming a lot more approachable: it is
coming to your editor. Writing components by hand in a plain text editor works, but you have to remember which
components you have, what each one takes, and whether that expression in braces really means what you think it does,
until you build the page. An editor that knows CompMD tells you all of that while you type.

As of CompMD 0.14.0, there is a [tree-sitter grammar](https://github.com/comp-markdown/compmd-grammars/tree/main/tree-sitter)
for CompMD and a [language server](https://compmd.dev/guides/developers/the-language-server/), `compmd-lsp`, and
five editors to get first-class support on them:

|                                                  | Editor  | CompMD support                                                                 | Status    |
| ------------------------------------------------ | ------- | ------------------------------------------------------------------------------ | --------- |
| ![](compmd-is-coming-to-your-editor/neovim.svg)  | Neovim  | [compmd.nvim](https://github.com/comp-markdown/compmd.nvim), a plugin           | Today     |
| ![](compmd-is-coming-to-your-editor/emacs.svg)   | Emacs   | [compmd-ts-mode](https://github.com/comp-markdown/compmd-ts-mode), a major mode | Today     |
| ![](compmd-is-coming-to-your-editor/helix.svg)   | Helix   | the grammar and the server, as they are: no plugin needed                      | Today     |
|                                                  | VS Code | an extension, with a TextMate grammar                                          | Next week |
| ![](compmd-is-coming-to-your-editor/zed.svg)     | Zed     | an extension                                                                   | Next week |

## Getting started

If you want to follow along, the steps below get you going in a few minutes. If your setup needs more than that, the
Author's Guide has a chapter for each editor: [Neovim](https://compmd.dev/guides/authors/writing-in-neovim/),
[Emacs](https://compmd.dev/guides/authors/writing-in-emacs/) and [Helix](https://compmd.dev/guides/authors/writing-in-helix/).

::: box {padding=m background=subtle border-radius=m}
**First, in every editor: the language server.** Install it once, with whichever you have:

```sh
npm install -g @compmd/lsp   # with Node.js
cargo install compmd-lsp     # with Rust
```

or download its file for your computer from the [latest release](https://github.com/comp-markdown/compmd/releases/latest)
and put it on your `PATH`. Emacs can also download it for you, the first time you open a document.
::: /box

### ![](compmd-is-coming-to-your-editor/neovim.svg) Neovim

You need Neovim 0.12 or later, `git` and the `tree-sitter` command. Add the plugin, with lazy.nvim (in LazyVim, a file
of its own under `lua/plugins/`):

```lua
return {
  { 'comp-markdown/compmd.nvim', dependencies = { 'nvim-treesitter/nvim-treesitter' } },
}
```

then install the grammars once, with `:TSInstall compmd`, and open a `.comp.md` file.

### ![](compmd-is-coming-to-your-editor/emacs.svg) Emacs

You need Emacs 30 or later, `git` and a C compiler. Add the mode, with `use-package`:

```elisp
(use-package compmd-ts-mode
  :vc (:url "https://github.com/comp-markdown/compmd-ts-mode" :rev :newest)
  :hook (compmd-ts-mode . eglot-ensure))
```

then install the grammars once, `M-x treesit-install-language-grammar` for `compmd`, `compmd-inline` and `cel`, and
open a `.comp.md` file. Doom Emacs users: the chapter has the `package!` line.

### ![](compmd-is-coming-to-your-editor/helix.svg) Helix

Helix needs no plugin. Copy the entries of [`editors/helix/languages.toml`](https://github.com/comp-markdown/compmd/tree/main/editors/helix)
into your `~/.config/helix/languages.toml`, and its `queries/` folders into `~/.config/helix/runtime/queries/`, then
build the grammars once:

```sh
hx --grammar fetch
hx --grammar build
```

`hx --health compmd` tells you whether Helix found the grammar, the queries and the server.

## Then what?

Open a document, and here is what you get:

::: grid {min=17rem gap=m grid-auto-rows=1fr}
::: box {padding=m border=subtle border-radius=m}
**[Drawn in place](#the-document-drawn-in-place)**

Headings, tables and boxes as they will look, while the text stays as you wrote it.
::: /box

::: box {padding=m border=subtle border-radius=m}
**[Components](#components-without-the-guesswork)**

Completion, imports added for you, and each component's documentation where you use it.
::: /box

::: box {padding=m border=subtle border-radius=m}
**[Expressions](#expressions-as-you-write-them)**

The paths and functions you can use, and every value shown beside its expression.
::: /box

::: box {padding=m border=subtle border-radius=m}
**[The preview](#the-preview)**

The page in your browser, as a site renders it, following you as you type.
::: /box
::: /grid

### The document, drawn in place

In Neovim and Emacs, your document looks much like the page it will become: headings, tables, boxes and the
frontmatter are drawn in place, and the file itself stays exactly as you wrote it. Move the cursor onto a line, and it
shows its plain text again, so you always know what you are editing. For tables, we took our cue from
[render-markdown.nvim](https://github.com/MeanderingProgrammer/render-markdown.nvim), the renderer behind LazyVim's
Markdown extra, which does this beautifully. Here is the same document in my own setups:

:: figure[**Figure 1.** LazyVim in Ghostty: the frontmatter, headings, a table, a row and its boxes drawn in place, with the preview beside it.] {src="compmd-is-coming-to-your-editor/lazyvim.png"}

:: figure[**Figure 2.** Doom Emacs: the same document, drawn in place, with the preview beside it.] {src="compmd-is-coming-to-your-editor/doom-emacs.png"}

Helix has no plugins to draw with, so there you write the plain text and keep the preview open beside it. Everything
below works in Helix too:

:: figure[**Figure 3.** Helix: the same document as written, with the preview beside it.] {src="compmd-is-coming-to-your-editor/helix.png"}

### Components, without the guesswork

Type `::`, and your editor lists the components you can use. Pick one from a pack, and its import goes into the
frontmatter for you, which is the part I like most. Not sure what a component takes? Hover over it for its
documentation and an example. And if something is off, it is underlined right away, often with a fix one keystroke
away.

### Expressions, as you write them

Expressions get completion too, for the `md.` paths and functions you can use. Better still, you see what each one
comes to as you write: `# {{md.doc.title}}` shows `= Harbour notes` right after it, so no more guessing what the page
will say.

### The preview

When you want to see the real thing, open the preview: `:LspCompmdPreview` in Neovim, `C-c C-p` in Emacs, or the
*Open preview* code action in any of them. It shows the page in your browser and keeps up as you type. Check this out:

:: figure[**Figure 4.** A Mermaid diagram in LazyVim, its preview redrawn as each edge is typed.] {src="compmd-is-coming-to-your-editor/live-preview-mermaid.gif"}

If you write your own components, the preview draws their examples too, and the
[CompMD Inspector](https://compmd.dev/guides/developers/the-developer-tools/) is one tab away when you want to look
under the hood.

## Good, so what can I do with this?

Well, I think at this point it is getting quite useful, for local note taking with all of CompMD's components: the
[ones already out](https://compmd.dev/blog/first-packs/), the
[ones coming up](https://github.com/comp-markdown/compmd/blob/main/docs/first-components.md), and maybe even your
own. With the [Mermaid](https://github.com/comp-markdown/compmd/blob/main/compmd-packs/mermaid/README.md) and
[wireframe](https://github.com/comp-markdown/compmd/blob/main/compmd-packs/wireframe/README.md) components, it can
already be used for design documentation: a diagram and a screen sketch in the same file as the text about them,
readable as plain Markdown in a pull request. I have already started using it for that.

I would love to hear what else people would use it for.

## What's next

A few things are coming next: a TextMate grammar, and CompMD in VS Code and Zed. The language server is getting more
too: templates, formatting and refactorings.

In the meantime, please try it in your editor and tell me what you think, in the comments below or in
[an issue on GitHub](https://github.com/comp-markdown/compmd/issues). What's missing, what's annoying, and what you'd
want next all help us decide where to go from here.

Until next time...

Hakan Serce
