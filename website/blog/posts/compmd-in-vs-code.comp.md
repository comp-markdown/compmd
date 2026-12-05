---
title: "CompMD in VS Code"
date: 2026-12-04
summary: CompMD's extension for VS Code is out, on the VS Code Marketplace and on Open VSX, for VSCodium, Cursor and the other editors built on VS Code. Highlighting, the document drawn in place, the preview, and a language server that now has templates for components, formatting and refactorings.
tags: [editors, tools]
socialImage: { url: "compmd-in-vs-code/social.png", alt: "CompMD in VS Code: a CompMD document drawn in place, with its live preview beside it." }
md:
  import:
    - from: "@comp-markdown/figure@0"
      names: [figure]
---

A week ago [CompMD came to Neovim, Emacs and Helix](https://compmd.dev/blog/compmd-is-coming-to-your-editor/), and
VS Code was next. It's here now: CompMD for VS Code is on the
[VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=comp-markdown.compmd), and on
[Open VSX](https://open-vsx.org/extension/comp-markdown/compmd) for the editors built on VS Code that install from
there, such as VSCodium and Cursor. You get what the other editors have, like tables drawn in place and the live
preview. And there is more: the language server now has templates for components, formatting and refactorings, in
every editor.

## Getting started

::: tabs
::: tab {label="In the editor"}
Open the Extensions view (`Ctrl+Shift+X`, or `Cmd+Shift+X` on a Mac), search for *CompMD*, and click **Install**.
VSCodium, Cursor and the other editors that install from Open VSX find it the same way.

:: figure[**Figure 1.** CompMD in VS Code's Extensions view.] {src="compmd-in-vs-code/install.png"}
::: /tab
::: tab {label="From the terminal"}
```sh
code --install-extension comp-markdown.compmd     # VS Code
codium --install-extension comp-markdown.compmd   # VSCodium
```
::: /tab
::: /tabs

That's all: just open a `.comp.md` file, or any Markdown file, and the extension is ready to go. It brings the
language server with it, so there is nothing else to install.

## What you get

### Highlighting, for every part

Component lines, params, interpolation and expressions each have their colour, from CompMD's TextMate grammar, and
the frontmatter, a JSON param and an expression's CEL are coloured as the languages they are. A code block a pack
draws is coloured by the grammar the pack ships: with the [Mermaid](https://github.com/comp-markdown/compmd/blob/main/compmd-packs/mermaid/README.md)
pack imported, a ` ```mermaid ` block is highlighted as Mermaid.

### The document, drawn in place

As in Neovim and Emacs, your document looks much like the page it will become, and the file stays exactly as you
wrote it: headings with their level and colour, bullets and checkboxes as glyphs, quotes and alerts with their bars,
tables with their borders and their cells padded, a container's lines with a gutter, a component's params set back.
The line the cursor is on shows its plain text again.

:: figure[**Figure 2.** VS Code: the frontmatter, headings, a table and a container drawn in place, with the preview beside it.] {src="compmd-in-vs-code/drawn.png"}

VS Code draws with decorations, which can colour and add text but can't draw a line of their own, so a code block's
language sits on its fence rather than on a rule above it. Each style is a theme colour (`compmd.heading1`,
`compmd.component`, …) that your theme or `workbench.colorCustomizations` can change, and `compmd.render.enabled`
turns the drawing off if you'd rather see the text alone.

### Templates

Type `::` at the start of a line, and the completion offers templates as well as names: a container with its
required params as tab stops and its closer already written, a leaf, an inline component, a slot of the container
you are in, a `row` of two boxes, a component definition. They come from the components your document can use, your
own included, so a pack's component gets its template the moment you import it. Its optional params are one `{`
away, in the param completion.

:: figure[**Figure 3.** A container from its template: its required params as tab stops, then an optional one from the param completion.] {src="compmd-in-vs-code/template.gif"}

### Refactorings

This is the part I've been wanting for my own notes. Select some text and ask for a refactoring (`Ctrl+.` or
`Cmd+.`):

- **Extract** the selection into a component of its own, defined in the document, or in a file of its own that the
  document imports; VS Code then lets you name it right away.
- **Inline** a use of a component, as what it expands to.
- **A leaf as a container**, and back, where its slots allow.
- **Rename** a component (`F2`): its definition and every use, across the files that import it.

:: figure[**Figure 4.** Three cards that repeat themselves, extracted into a component and named.] {src="compmd-in-vs-code/extract.gif"}

### Formatting

*Format Document* writes each component line in one canonical form, one space where one goes and none where none
does, puts a blank line where a component line and text would run together, and aligns tables. It leaves Markdown's
own text as you wrote it, and it never changes what your document means. Tables also align as you type them.

### The preview

The preview button in the editor's title bar opens the page in your browser, as a site renders it, and it keeps up as
you type. Its **Host style** menu shows the page in the look of a few typical sites.

### Markdown files too

Plain `.md` files get the drawing, tables aligned as you type, links and headings across the project, and the
preview, beside VS Code's own Markdown support. Add `md.version: 1` to a file's frontmatter (the *Read as CompMD*
code action does it for you), and it gets everything a `.comp.md` file does.

## Not only VS Code

Templates, formatting and refactorings are the language server's, so Neovim, Emacs and Helix have them too, with
CompMD 0.16.0. CompMD for Zed is ready as well, and waiting for its listing in Zed's extensions; it will get a post of
its own when you can install it from there.

## What's next

Please try it and tell me what you think, in the comments below or in
[an issue on GitHub](https://github.com/comp-markdown/compmd/issues). What's missing, what's annoying, and what you'd
want next all help us decide where to go from here.

Until next time...

Hakan Serce
