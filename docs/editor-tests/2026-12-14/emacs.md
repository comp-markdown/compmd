# Emacs, 2026-12-14

The editor test (`tools/editor-tests/README.md`) of `compmd-ts-mode`, in the container `compmd-editor-test-emacs`
(Debian 13, 4 CPUs, 8 GB).

| | Version |
|---|---|
| Emacs | 30.1, Debian's `emacs-gtk`, with tree-sitter ABI 14 (`treesit-library-abi-version`) |
| The mode | `comp-markdown/compmd-ts-mode` 1.0.0, tag v1.0.0 (de19847), from `package-vc-install` |
| The grammars | `compmd`, `compmd-inline` and `cel` from `comp-markdown/compmd-grammars`, from `treesit-install-language-grammar` |
| `compmd-lsp` | 1.1.0, downloaded through the mode's offer |
| `markdown-mode` | from NonGNU ELPA, for the `.md` step |
| The browser | Debian's Chromium 156 |

**Outcome:** installation **fails**. The grammars build but don't load in this Emacs (CMD-756), so `.comp.md` files
get no highlighting. Everything the server does passes: the drawing, completion, diagnostics, formatting, Markdown
files, the preview, and live editing beside it. Five problems, each a task: [CMD-756 to CMD-760](#problems). CMD-754
from the VS Code report shows here too.

Two harness changes were made before the run, in `tools/editor-tests/`:

- `emacs/init.el`: `electric-indent-mode` off (README, decision 7), and no startup screen.
- `base/side-by-side`: windows 1050 pixels tall. Openbox's title bar sits above a window, so at 1080 the bottom row
  (Emacs's echo area, Zed's status bar) fell off the display.

## 1. Installation: fail

`M-x package-vc-install RET https://github.com/comp-markdown/compmd-ts-mode RET` cloned and installed the mode:
*VC package 'compmd-ts-mode' installed (Version 1.0.0, …)*. `git describe` in the clone gives v1.0.0.

![package-vc-install](emacs/01-package-vc-install.png)
![Installed](emacs/02-installed.png)

`M-x treesit-install-language-grammar`, the README's next step, had no `compmd` (*[No match]*). Emacs then asked
*There is no recipe for compmd, do you want to build it interactively?* The recipes exist only once the mode is
loaded (CMD-757).

![No match](emacs/03-grammar-prompt.png)
![No recipe](emacs/03-grammar-no-recipe.png)

A new `notes.comp.md` loaded the mode (*CompMD*) and warned that the grammar is missing. The same command then
offered `compmd`, cloned the grammars, built the parser and installed `~/.emacs.d/tree-sitter/libtree-sitter-compmd.so`.
Emacs refused it: *The installed language grammar for compmd cannot be located or has problems (version-mismatch): 15*.
The parsers are generated at ABI 15 (`#define LANGUAGE_VERSION 15` in each of the three `parser.c`), and this Emacs
loads 14 at most (CMD-756). `compmd-inline` and `cel` are ABI 15 as well, so they weren't installed.

![Opened without the grammars](emacs/04-open-without-grammars.png)
![The grammar installed and refused](emacs/05-grammar-compmd.png)

`M-x eglot` offered to download the language server: *The language server compmd-lsp isn't installed: download its
release 1.1.0?* After "yes", Eglot connected: *Server `compmd-lsp` now managing `(compmd-ts-mode markdown-mode
markdown-ts-mode)` buffers*.

![The server's offer](emacs/06-eglot-offer.png)
![Eglot connected](emacs/07-eglot-started.png)

## 2. Basic functionality, from scratch: pass, without highlighting

`documents/notes.comp.md` typed into the empty buffer. Nothing is highlighted by the grammars. The server's drawing is
all there:

- `H1` and `H2` for the headings' `#`s;
- bullets as glyphs;
- the table as a box;
- the box's gutter, its params set back;
- the frontmatter between rules, greyed out;
- each interpolation's value after it (`= Elm Street Garden`, `= 12`).

In the table's body rows, the values push the right border out of the box (CMD-760).

![The document typed and drawn](emacs/08-notes-typed.png)

- **Formatting:** the table was aligned as it was typed. The saved file differs from `documents/notes.comp.md` only in
  its header and delimiter rows, padded as in VS Code and Zed.
- **Completion** (`C-M-i`): after `{{md.doc.`, `issue string`, `plots map(string, dyn)`, `title string`, and CEL's
  functions.
  ![Completion after md.doc.](emacs/09-completion-path.png)
- **Diagnostics:** `::: box {colour=red}` is an error, F008: *`box` has no param `colour`, so it is ignored; did you
  mean `color`?* (`flymake-show-buffer-diagnostics`). Flymake underlines the whole `{colour=red}`: it widens the
  server's empty range (CMD-753) to the text around it.
  ![The diagnostic](emacs/10-diagnostic.png)
- **A plain `notes.md`:** Emacs 30 has no Markdown mode, so the file opened in Fundamental mode, with nothing. The
  README doesn't say that one is needed (CMD-758). With `markdown-mode` from NonGNU ELPA, Eglot took the buffer and it
  was drawn: the heading, the checkboxes as glyphs, the table as a box (its text aligned as it was typed, the only
  change in the saved file), and the quote's bars. `> [!NOTE]` has the broken-link warning (CMD-754), and the alert
  is drawn as a plain quote, as in VS Code.
  ![The Markdown file](emacs/11-markdown.png)

Installing `markdown-mode` puts its `.md` entry ahead of the mode's `.comp.md` entry in `auto-mode-alist` for the rest
of that session. The chart's file then opened in *Markdown*, and `markdown-mode`'s Return indented each line as it was
typed. After a restart, `.comp.md` files open in *CompMD* again. This comes from the order the packages were
installed in, not from the mode, so it has no task.

![auto-mode-alist after installing markdown-mode](emacs/13-auto-mode-alist.png)

## 3. Preview: pass

`C-c C-p` in `notes.comp.md` opened the page in the browser. It shows the document as written: the title and issue
from the frontmatter, the list, the table with its numbers right-aligned, and the box with its accent background.

![The editor and the preview side by side](emacs/12-preview.png)

## 4. Live editing beside the preview: pass

**The chart** (`documents/chart.comp.md`, `@comp-markdown/chart@1`), typed into a new buffer after the restart. Once the
import was typed, the server asked whether to add npm to `compmd.config.json`. Eglot asks such a question in the
minibuffer at once, so the rest of the line being typed went into the prompt and was lost from the document (CMD-759).
The line was typed again after `C-g`.

![The question takes the typing](emacs/13-offer-takes-typing.png)

`C-c C-p` showed the bar chart, unsaved. Each change, unsaved, showed in the preview after Eglot's short pause before
sending a change: Beans from 42 to 60 (the axis rescaled to 60), and a new row, Onions 30 (a fourth bar).

![The chart](emacs/14-chart.png)
![Beans at 60, unsaved](emacs/15-chart-edited.png)
![A row added](emacs/16-chart-row-added.png)

**The music sheet** (`documents/music.comp.md`, `@comp-markdown/music-abc@1`): the staff, its title and a Play button,
after a moment in which the page showed the tune as a code block (the fallback, until the pack loaded). The tune's
first note changed from `C` to `G`, unsaved, and the staff's first note moved up.

![The music sheet](emacs/17-music.png)
![Its first note changed](emacs/18-music-edited.png)

## Problems

1. **The grammars don't load in this Emacs** (CMD-756, P1). They are generated at tree-sitter ABI 15. Emacs built
   with tree-sitter older than 0.25, as Debian 13's 30.1 is, loads 14 at most. No highlighting, Imenu or outline.
2. **No grammar recipes until the mode is loaded** (CMD-757). The README's order, package and then grammars, fails
   until a `.comp.md` file has been opened.
3. **The README doesn't say Markdown files need `markdown-mode`** (CMD-758).
4. **The server's npm question takes over typing** (CMD-759). Eglot asks `window/showMessageRequest` in the minibuffer
   at once, and the text typed next goes into it.
5. **An interpolation's value in a table cell pushes the row's border out** (CMD-760).
