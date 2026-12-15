# Emacs, 2026-12-15

The editor test (`tools/editor-tests/README.md`) of `compmd-ts-mode`, run again after the fixes for the first run's
problems ([2026-12-14](../2026-12-14/emacs.md)), in the container `compmd-editor-test-emacs` (Debian 13, 4 CPUs, 8 GB).

| | Version |
|---|---|
| Emacs | 30.1, Debian's `emacs-gtk`, with tree-sitter ABI 14 (`treesit-library-abi-version`) |
| The mode | `comp-markdown/compmd-ts-mode` 1.0.1, tag v1.0.1 (5ffdb2c), from `package-vc-install` |
| The grammars | `compmd`, `compmd-inline` and `cel` from `comp-markdown/compmd-grammars`, from `treesit-install-language-grammar` |
| `compmd-lsp` | 1.1.0, downloaded through the mode's offer |
| `markdown-mode` | 2.8, from NonGNU ELPA, as the README says |
| The browser | Debian's Chromium 156 |

**Outcome:** every step **passes**. The grammars install before any file is opened and load in this Emacs, so
`.comp.md` files are highlighted. The first run's CMD-756, CMD-757 and CMD-758 are fixed. CMD-759 and CMD-760, in the
backlog, show again, and so does CMD-754 from the VS Code report. Two problems are new, each a task:
[CMD-768 and CMD-769](#problems).

## 1. Installation: pass

`M-x package-vc-install RET https://github.com/comp-markdown/compmd-ts-mode RET` cloned and installed the mode:
*VC package 'compmd-ts-mode' installed (Version 1.0.1, Revision "5ffdb2cb…")*. `git describe` in the clone gives
v1.0.1.

![package-vc-install](emacs/01-package-vc-install.png)
![Installed](emacs/02-installed.png)

`M-x treesit-install-language-grammar`, the README's next step, with no `.comp.md` file opened yet: `comp` and Tab
completed to *compmd* from the mode's recipes (CMD-757). Emacs asked where to install it (`~/.emacs.d/tree-sitter`),
cloned the grammars and built the parser: *Library installed to …/libtree-sitter-compmd.so*, with no error. The
same for `compmd-inline` and `cel`.

![The recipe offered](emacs/03-grammar-prompt.png)
![compmd installed](emacs/04-grammar-compmd.png)
![compmd-inline installed](emacs/05-grammar-inline.png)
![cel installed](emacs/06-grammar-cel.png)

A new `notes.comp.md` opened in *CompMD*, with no warning about a grammar (CMD-756).

![A new file](emacs/07-new-file.png)

`M-x eglot` offered to download the language server: *The language server compmd-lsp isn't installed: download its
release 1.1.0?* After "yes", Eglot connected: *Server `compmd-lsp` now managing `(compmd-ts-mode markdown-mode
markdown-ts-mode)` buffers*.

![The server's offer](emacs/08-eglot-offer.png)
![Eglot connected](emacs/09-eglot-started.png)

## 2. Basic functionality, from scratch: pass

`documents/notes.comp.md` typed into the empty buffer. The grammars highlight it: the headings, each interpolation's
path, the container's name and its params. The server's drawing is all there:

- `H1` and `H2` for the headings' `#`s;
- bullets as glyphs;
- the table as a box;
- the box's gutter, its params set back;
- the frontmatter between rules, greyed out;
- each interpolation's value after it (`= Elm Street Garden`, `= 12`).

In the table's body rows, the values push the right border out of the box (CMD-760, in the backlog).

![The document typed, highlighted and drawn](emacs/10-notes-typed.png)

- **Completion** (`C-M-i`): after `{{md.doc.`, `issue string`, `plots map(string, dyn)`, `title string`, and CEL's
  functions.
  ![Completion after md.doc.](emacs/11-completion-path.png)
- **Diagnostics:** `::: box {colour=red}` is an error, F008: *`box` has no param `colour`, so it is ignored; did you
  mean `color`?*, and F004, as the box isn't closed (`flymake-show-buffer-diagnostics`). Flymake underlines the
  whole line: it widens the server's empty range (CMD-753, in the backlog).
  ![The diagnostics](emacs/12-diagnostic.png)
- **Hover** (`eldoc-doc-buffer`, the cursor on the first box's name): `box`, built into the processor from
  `@compmd/core@1.0.0`, what it does and its params. On the line with the diagnostics, Eldoc showed the diagnostics
  only.
  ![Hover](emacs/13-hover.png)
- **Formatting:** the table was aligned as it was typed. The saved file differs from `documents/notes.comp.md` only in
  its header and delimiter rows, padded, as in the first run.
- **A plain `notes.md`:** the README now says Emacs 30 has no Markdown mode and to install `markdown-mode`
  (CMD-758). `M-x package-install RET markdown-mode` installed 2.8. A new `notes.md` opened in *Markdown*, Eglot
  took it, and it was drawn: the heading, the checkboxes as glyphs, the table as a box (its text aligned as it was
  typed, the only change in the saved file), and the quote's bars. `> [!NOTE]` has the broken-link warning (CMD-754,
  in the backlog), and the alert is drawn as a plain quote.
  ![markdown-mode installed](emacs/14-markdown-mode-install.png)
  ![A new notes.md](emacs/15-markdown-open.png)
  ![The Markdown file](emacs/16-markdown.png)

## 3. Preview: pass

`C-c C-p` in `notes.comp.md` opened the page in the browser. It shows the document as written: the title and issue
from the frontmatter, the list, the table with its numbers right-aligned, and the box with its accent background.

![The editor and the preview side by side](emacs/17-preview.png)

## 4. Live editing beside the preview: pass

A new `chart.comp.md`, in the same session, opened in *Markdown*: installing `markdown-mode` put its `.md` entry ahead
of the mode's `.comp.md` entry in `auto-mode-alist`, and its pattern matches `.comp.md` too (CMD-768). The first run
saw the same. Then it came from the order the packages were installed in; now the README asks for `markdown-mode`, so
a writer following it meets it. After a restart, the file opened in *CompMD*, and `M-x eglot` started the server.

![The chart's file in Markdown](emacs/18-chart-file.png)
![auto-mode-alist](emacs/19-auto-mode-alist.png)
![After a restart](emacs/20-after-restart.png)

**The chart** (`documents/chart.comp.md`, `@comp-markdown/chart@1`). Once the import was typed, the server asked
whether to add npm to `compmd.config.json`, in the minibuffer at once, and the rest of the line being typed went into
the prompt (CMD-759, in the backlog). The line was typed again after `C-g`.

![The question takes the typing](emacs/21-offer-takes-typing.png)

`C-c C-p` showed the bar chart, unsaved. Each change, unsaved, showed in the preview after Eglot's short pause before
sending a change: Beans from 42 to 60 (the axis rescaled to 60), and a new row, Onions 30 (a fourth bar, and the
interpolation's value `[4 items]`).

After the edit on line 8, the frontmatter lost the drawing's grey and shows in the grammar's colour, red, through the
next edit as well (CMD-769). The first run shows the same without the grammar: the frontmatter turned black after the
same edit.

![The chart](emacs/22-chart.png)
![Beans at 60, unsaved](emacs/23-chart-edited.png)
![A row added](emacs/24-chart-row-added.png)

**The music sheet** (`documents/music.comp.md`, `@comp-markdown/music-abc@1`), typed into a new buffer; this time no
question came while it was typed. `C-c C-p` opened it in a new tab: the staff, its title and a Play button, after a
moment in which the page showed the tune as a code block (the fallback, until the pack loaded). The tune's first note
changed from `C` to `G`, unsaved, and the staff's first note moved up.

![The music sheet typed](emacs/25-music-typed.png)
![The music sheet](emacs/26-music.png)
![Its first note changed](emacs/27-music-edited.png)

## Problems

New:

1. **After installing `markdown-mode`, `.comp.md` files open in *Markdown* until Emacs restarts** (CMD-768). Its
   `.md` entry goes ahead of the mode's in `auto-mode-alist`, and the README now asks for it.
2. **An edit inside the frontmatter drops the drawing's grey from it** (CMD-769).

From the first run, in the backlog, seen again: CMD-753 (the diagnostic's empty range), CMD-754 (`[!NOTE]` warned as
a broken link), CMD-759 (the npm question takes the typing) and CMD-760 (a value in a table cell pushes the border
out).

Fixed since the first run: CMD-756 (the grammars at ABI 14), CMD-757 (the recipes before the mode is loaded) and
CMD-758 (the README on `markdown-mode`).
