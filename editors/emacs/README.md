# compmd-ts-mode

A major mode for [CompMD](https://compmd.dev), Markdown with components, in Emacs 30 and later, on Emacs's built-in
tree-sitter and Eglot ([editor support](https://github.com/comp-markdown/compmd/blob/main/docs/editor-support.md),
decisions 6 and 9).

It is developed in [`comp-markdown/compmd`](https://github.com/comp-markdown/compmd), in its `editors/emacs/` folder,
where changes are made; [`comp-markdown/compmd-ts-mode`](https://github.com/comp-markdown/compmd-ts-mode) is that
folder published as a repository of its own, which MELPA builds the package from.

Both `.comp.md` and `.md` files are drawn in place: headings, code blocks, lists, quotes, tables and CompMD's containers
with a gutter, the raw text back on the cursor's line ([Markdown files](#markdown-files), [the drawing](#the-drawing)).
[`compmd-ts-mode.el`](compmd-ts-mode.el) gives `.comp.md` files:

- **highlighting** from CompMD's three grammars, `compmd`, `compmd-inline` (each block's inlines) and `cel` (each
  expression), from `comp-markdown/compmd-grammars`;
- **Imenu and outlines** of the headings and the containers;
- **the language server** through Eglot (`M-x eglot`): diagnostics, completion, hover and code actions;
- **the drawing**, by the server's plan ([`compmd-ts-drawing.el`](compmd-ts-drawing.el));
- **the preview**: `compmd-ts-preview` (`C-c C-p`), the document in the browser, as the server serves it;
- a project for each `compmd.config.json`'s folder, which the server reads.

## Install

From MELPA, with MELPA in `package-archives`:

```
M-x package-install RET compmd-ts-mode RET
```

or with `use-package`:

```elisp
(use-package compmd-ts-mode
  :ensure t)
```

Until it is listed on MELPA, from its repository:

```
M-x package-vc-install RET https://github.com/comp-markdown/compmd-ts-mode RET
```

or with Emacs 30's `use-package`:

```elisp
(use-package compmd-ts-mode
  :vc (:url "https://github.com/comp-markdown/compmd-ts-mode" :rev :newest))
```

### The grammars

The mode needs three grammars: `compmd`, `compmd-inline` and `cel`. Install each with
`M-x treesit-install-language-grammar`, which builds it from `comp-markdown/compmd-grammars`. It needs git and a C
compiler.

> [!NOTE]
> **On Windows**, there is no C compiler by default, and Emacs can't use Visual Studio's. Install gcc, from WinLibs
> (`winget install BrechtSanders.WinLibs.POSIX.UCRT`) or from MSYS2. Then put it on the `PATH` and start Emacs again.

### The language server

When `compmd-lsp` isn't found, Eglot asks whether to download it: `compmd-ts-lsp-install` fetches the latest release's
binary for the platform into `compmd-ts-lsp-install-directory` and checks its SHA-256 sum against the release's
`SHA256SUMS`. `npm i -g @compmd/lsp` or `cargo install compmd-lsp` puts it on the path instead. To hold a release, set
`compmd-ts-lsp-version` (`"1.2.1"`).

## Markdown files

Eglot starts the same server for `markdown-mode` and `markdown-ts-mode` buffers, by default, and they are drawn too.
Emacs 30 has neither mode, so a `.md` file opens in Fundamental mode and gets nothing: install `markdown-mode` from NonGNU
ELPA, which Emacs lists by default (`M-x package-install RET markdown-mode`), or use `markdown-ts-mode` where your Emacs
has it.

Installing `markdown-mode` in a running Emacs puts its `.md` entry first in `auto-mode-alist`, and it matches
`.comp.md` too: until Emacs restarts, a `.comp.md` file opens in Markdown. Restart Emacs once after installing it. To
keep `.comp.md` in CompMD whatever loads first, add its entry in your init file, after your packages:

```elisp
(with-eval-after-load 'markdown-mode
  (add-to-list 'auto-mode-alist '("\\.comp\\.md\\'" . compmd-ts-mode)))
```

A `.md` file is CompMD when its frontmatter has an `md` key, as the spec says; otherwise it is plain Markdown and gets
Markdown's part only: the drawing, tables aligned as they are typed and their code actions, links and headings, folding
and the preview, with the code action *Read as CompMD*. Its Markdown mode still highlights it.

Eglot runs one server for a buffer, so in Markdown buffers `compmd-lsp` takes the place of another Markdown server
(Marksman, or VS Code's). Its links and headings are theirs: completion of paths and headings, going to a link's
target, renaming a heading, broken links, the outline. To keep the other one, put its entry first, once the drawing
loads (with Eglot, after the mode's entry):

```elisp
(with-eval-after-load 'compmd-ts-drawing
  (add-to-list 'eglot-server-programs '((markdown-mode markdown-ts-mode) "marksman")))
```

To turn Markdown files off, or only their drawing, set the server's settings (`markdown-mode` hides markup on demand
with `markdown-hide-markup`; with both on, turn one off):

```elisp
(setq-default eglot-workspace-configuration
              '(:compmd (:markdown (:enabled :json-false)))) ; no Markdown files at all
(setq-default eglot-workspace-configuration
              '(:compmd (:render (:markdownFiles :json-false)))) ; served, not drawn
```

## The drawing

The server plans what is drawn and `compmd-ts-drawing-mode` draws it with overlays, in every buffer Eglot manages with
`compmd-lsp`: a heading's `#`s as its level (`H1`), a code block's fences set back and its language coloured, bullets
and checkboxes as glyphs, quotes and alerts with their bars and icons, a table as a box, its cells padded to their
columns' widths whether its text is aligned or not (as render-markdown.nvim draws one in Neovim), a container's lines
with a gutter (`│`) before them, wrapped rows too, its opener and closer as written, a leaf's params set back, the
frontmatter's fences as rules and its lines greyed out. A mark gives way to the raw text while the cursor is on its
line, or on its element. A table wider than a window that wraps (`visual-line-mode`, as Doom's text buffers have) is
laid out to fit it, its columns narrowed and its cells wrapped in them, drawn in place of its lines, and shown as
written while the cursor is in it; it is laid out again when the window is resized or starts or stops wrapping. Any
other line wider than the window wraps as Emacs wraps it. A table's cells are padded with the values
`eglot-inlay-hints-mode` shows beside its interpolations counted; in a graphical frame Eglot draws them smaller than the
text (`eglot-inlay-hint-face`, 0.8 of its height), so such a row ends a little short of the others unless that face's
height is 1.0. Everything is a server setting, under `render`:

```elisp
(setq-default eglot-workspace-configuration
              '(:compmd (:render (:enabled t        ; :json-false: nothing drawn
                                  :glyphs "unicode" ; or "nerd", "ascii"
                                  :reveal "line"    ; or "element", "off"
                                  ;; Each element takes :json-false to leave it as written, or its options:
                                  :heading (:marker t :fill t)
                                  :code (:language "inline" :fence t)
                                  :container (:gutter t)
                                  :frontmatter (:rules t :dim t)
                                  :table (:borders t)))))
```

The server's README lists them all. Each style is a face, `compmd-ts-heading-1` to `compmd-ts-heading-6`,
`compmd-ts-heading-marker`, `compmd-ts-code-fence`, `compmd-ts-code-language`, `compmd-ts-container-border`,
`compmd-ts-component`, `compmd-ts-param` and the others (`M-x customize-group RET compmd-ts-drawing`), inheriting
Emacs's own (`outline-1` to `outline-6`, `shadow`, `font-lock-type-face`), so a theme restyles them. A heading is larger
in a graphical frame.

## Check

[`test/check.el`](test/check.el) runs in a batch Emacs, given the grammars' folder and `compmd-lsp`:

```
emacs --batch -l test/check.el <grammars' folder> <compmd-lsp>
```

It checks that the grammars' recipes come with the package's autoloads, before the mode is loaded; the mode and the
project, the faces of a container's name, a param, an interpolation and an inline component
(`compmd-inline`), an expression's number (`cel`) and a definition's name; Imenu; the server through Eglot, its
diagnostics, *Open preview*, `compmd-ts-preview` and the page served; the drawing, by its overlays: the primitives the
client declares, a heading's level, a container's gutter and its opener as written, the faces, the sensors, a heading
giving way while the cursor is on its line, and a `markdown-mode` buffer drawn with its `:::` left as text, an
unaligned table padded and a table wider than the window laid out to fit it, a request for the drawing saying whether
the buffer shows inlay hints; a folder that gets its `compmd.config.json` while its server runs keeping that server; and
the release binary's name and sum.
[`test/install-grammars.el`](test/install-grammars.el) installs the three grammars into a folder, as a writer does:
`emacs --batch -l test/install-grammars.el <folder>`.

[`test/lint.el`](test/lint.el) runs MELPA's checks on both files, package-lint, checkdoc and byte-compiling with warnings as errors:
`emacs --batch -l test/lint.el <folder>`, which it installs package-lint into from MELPA. The repository's CI
([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs both, in Emacs 30 and the latest release, with the
grammars and the released `compmd-lsp`.

In `comp-markdown/compmd`, `cargo make emacs-check` builds `compmd-lsp` (its preview's page fresh) and the three grammars
from the repository's own sources, and runs `test/check.el` against them. It needs `emacs` (30 or later) and the
tree-sitter CLI. `cargo make emacs-terminal-check` builds the same and runs [`test/terminal.ts`](test/terminal.ts): a
terminal Emacs (`emacs -nw`) in a tmux session of its own, whose screen it reads, a heading drawn as `H1` and giving way
on the cursor's line, a container's gutter, a table's box, and the lines a jump to the document's end, and back, shows
drawn. It needs tmux too. Neither is part of `cargo make ci`.

## Try it

In `comp-markdown/compmd`, `cargo make emacs-interactive [file]` builds the same and opens Emacs in the terminal
(`emacs -nw`) with the mode in place of your own config ([`test/interactive.el`](test/interactive.el)), Eglot started,
on the file, or without one on a copy of the Author's Guide's containers example in a temporary folder. Then
`M-x imenu` lists the headings and containers, `C-c C-p` opens the preview, and `M-x eglot-code-actions` lists the code
actions.

## License

[Apache 2.0](LICENSE).
