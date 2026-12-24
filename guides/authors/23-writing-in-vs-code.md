# 23. Writing in VS Code

VS Code gives a CompMD document everything the other editors do, and draws it in place as [Neovim](20-writing-in-neovim.md) and [Emacs](21-writing-in-emacs.md) do: its components and params coloured, a pack's blocks in their own language's colours, what is wrong as you type, completion of a component with its documentation, the value of each `{{…}}` beside it, tables aligned as you type, and the preview in your browser. One extension does it all, in VS Code and in the editors built on it. This chapter installs it, then goes through writing there, then its settings.

## Quick setup

**1. The extension.** In VS Code's Extensions view, search for *CompMD* and install it, or from a terminal:

```sh
code --install-extension comp-markdown.compmd
```

VSCodium, Cursor and the other editors built on VS Code install it the same way, from [Open VSX](https://open-vsx.org/extension/comp-markdown/compmd).

**2. Open a `.comp.md` file.** That's all: the extension brings CompMD's *language server*, `compmd-lsp`, the program that reads your document as a site does and tells the editor what it found, built for your computer. The status bar names the language, *CompMD*.

## How to use

### What you see

Open a document, and it is drawn in place: a heading's `#`s are hidden and its line is in its level's colour; a code block's fences are set back and its language shown on its fence; bullets and checkboxes are symbols; quotes and alerts have their bar; a table has its borders, its cells padded so its columns line up; a container's lines have a bar, `│`, down their left side; a component's name is in its colour and its params set back; the frontmatter is set back.

The line the cursor is on shows its text as written, so you always edit what is there: move off it, and it is drawn again. Nothing is changed in the file: the drawing is only how VS Code shows it.

A block a pack draws, a ```` ```mermaid ```` block with the Mermaid pack installed, is coloured as its own language, by the grammar the pack brings.

### Fixing a mistake

A mistake is underlined where it is, with the diagnostic's code and message: a component that isn't imported, a param it doesn't take, a value of the wrong type. `F8` goes from one to the next, and the Problems panel lists them all. When there is a fix, the light bulb (`Ctrl+.`, `Cmd+.` on a Mac) offers it at the mistake: import the pack that has a component, add a registry. [The diagnostics and their fixes](25-the-diagnostics-and-their-fixes.md) has every code.

### Adding a component

Type `::` and completion offers the components your document can use, from your project's folder and its installed packs, each with its documentation; picking one from a pack adds its import to the frontmatter for you. At the start of a line, completion also offers *templates*: a component written out whole, as a container or a leaf, with its required params to fill in, `Tab` going from one to the next. Inside `{…}`, it offers the component's params and then their values; in an expression, `md.` paths and the functions you can call. Hovering over a component shows its documentation, the params it takes and their types (chapter 15), and its examples.

The value of each interpolation and expression shows beside it, as the last render computed it:

```md
---
author: Ana Lima
---

Written by {{md.doc.author}}.
```

shows `= Ana Lima` after the `}}`.

### Changing a document's shape

The light bulb offers *refactorings* where the cursor is, each keeping the document valid: turn a leaf into a container and back, write a component's definition in place of a use of it, or take the lines you selected out into a new component, in the document or in a file of its own. `F2` on a component renames it, its definition and every use of it. *Format Document* (`Shift+Alt+F`, `Shift+Option+F` on a Mac) writes every component line in its usual form and aligns every table, never changing what the document means.

### Tables

Type `|` in a table, and its cells are padded so the pipes line up in the file. The light bulb on a table offers to insert, delete or move a row or a column, or change a column's alignment.

### Links and headings

`F12` on a link goes to its file or heading; `Shift+F12` on a heading lists every link to it; `F2` on a heading renames it, and every link to it follows, in every file of the project. A link to a file or a heading that isn't there is warned about. The Outline view lists the document's headings, containers and definitions.

### The preview

The preview button in the editor's title bar, or *CompMD: Open Preview in the Browser* in the Command Palette, opens the document in your browser, as a site renders it, and follows as you type. Its links to your other `.md` and `.comp.md` files open them there too, so you can read a folder of notes in the browser.

### Markdown files

The extension serves your `.md` files too, beside VS Code's own Markdown support, whose colours and preview stay. A `.md` file is CompMD when its frontmatter has an `md` key (chapter 1); otherwise it is plain Markdown, and gets what Markdown has: the drawing, tables aligned as you type, links and headings, and the preview. Its `:::` stays text, as GitHub shows it. The light bulb's *Read as CompMD* adds the key.

### What it adds

Without it, a `.comp.md` file is plain text to VS Code: its components aren't coloured, a typo in a param shows only when the page is built, and a table lines up only if you line it up. With it, the editor knows what the site will make of the document as you type: what is wrong and how to fix it, what a component takes, what a value comes to, and how the page will look.

## Configuration

The extension's settings are under *Extensions › CompMD* in the Settings editor, or in your `settings.json`:

| Setting | Default | What it does |
|---|---|---|
| `compmd.render.enabled` | `true` | draws documents in place |
| `compmd.render.vscodeHiding` | `true` | hides and replaces markup when drawing, a heading's `#`s or a bullet; off, the drawing only colours and adds text |
| `compmd.markdown.enabled` | `true` | serves `.md` files too |
| `compmd.render.markdownFiles` | `true` | draws `.md` files in place |
| `compmd.links.enabled` | `true` | links and headings across the project: completion, going to them, renaming them and warning of broken ones |
| `compmd.server.path` | empty | a `compmd-lsp` of your own to run in place of the one the extension brings |

Hiding markup uses a part of VS Code it doesn't document, which a VS Code release may change: if headings or bullets ever look wrong, turn `compmd.render.vscodeHiding` off. The drawing's colours are theme colours, `compmd.heading1` to `compmd.heading6`, `compmd.component`, `compmd.param` and the rest, which a theme or your `workbench.colorCustomizations` changes. The server's own settings, each element of the drawing among them, are in the [Developer's Guide's chapter 24](../developers/24-the-language-server.md).

**Values beside expressions** are inlay hints, which VS Code shows unless `editor.inlayHints.enabled` is off.

**Markdown files.** VS Code's own Markdown support does some of what the extension does: completing link paths, going to a link's heading, renaming a heading. Both work side by side; to keep only one, set `compmd.links.enabled` to `false`, or VS Code's `markdown.suggest.paths.enabled` to `false`. `compmd.markdown.enabled` set to `false` keeps the extension out of `.md` files altogether.

Next: the appendices, starting with [the syntax at a glance](24-the-syntax-at-a-glance.md), everything a writer types in one place.
