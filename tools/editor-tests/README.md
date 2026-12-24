# The editor tests

A manual test of each editor integration as a writer meets it: installed from what a writer installs, in a clean
container of its own, with a written report and screenshots. Not part of CI: it is run by hand when a release of the
editors needs it.

## Decisions

1. **One image per editor**, on a shared base (`base/`): Debian 13, a virtual display (Xvfb, 1920×1080) with Openbox,
   Chromium as the browser the preview opens in, and what a writer's machine has to build grammars and install
   packages (git, a C compiler, Node.js and npm). Nothing of CompMD is in an image, except Helix's drafts, which have no
   other home yet: each test installs the extension, mode or plugin, the grammars and `compmd-lsp` as that editor's
   README says.
2. **The editors at fixed versions**, each download checked against the SHA-256 its publisher gives: VS Code and
   VSCodium from their apt repositories (the version installed is in the report), Zed v1.32.0, Emacs 30.1 (Debian's),
   Neovim v0.13.0 with the tree-sitter CLI v0.27.3, Helix 25.07.1. A later run raises them here first.
3. **The machine is shared** (AGENTS.md): one container at a time, built and run with 4 CPUs and 8 GB, at a time agreed
   with the maintainer.
4. **A terminal editor runs in an xterm** on the display, in tmux, so the screenshots show it beside the browser as a
   graphical editor is shown. The terminal is set up as a writer's is (`base/tmux.conf`): a UTF-8 locale, 24-bit
   colour, and a shell that keeps the writer's PATH.
5. **The test documents** are in `documents/`, mounted read-only at `/documents`. They are what the writer types, not
   files the editor opens: each test writes them in the editor, from an empty file.
6. **Electron and Chromium run without their own sandbox** (`--no-sandbox`), which needs privileges a container
   doesn't have: the container is the sandbox.
7. **Typing is `xdotool type`**, which types each character as a key: an editor's auto-indent, auto-closing of
   brackets and quotes, list continuation and Enter taking a suggestion would change the text typed, so the graphical
   editors' settings turn those off (`vscode/settings.json`, `zed/settings.json`, `emacs/init.el`,
   `neovim/editor-test.lua`, `helix/config.toml`). Completion is still checked, on its own, with its key.
   `type-file <file> [keys]` types a file a line at a time, each line ended by the Return key, since Zed ignores the
   newline `xdotool type` sends, then the keys given: Helix always indents a new line as the one before it, so its
   documents are typed with `type-file <file> Home ctrl+k`.
8. **Every problem becomes a task.** A report says what showed; it never works around it.

## Running

From the repository's root, with Docker:

```sh
sh tools/editor-tests/build.sh zed
sh tools/editor-tests/start.sh zed docs/editor-tests/2026-12-15/zed
docker exec -it compmd-editor-test-zed bash    # the steps below, in the container
sh tools/editor-tests/stop.sh zed
```

In the container, `shot <name>` writes the display to `/report/<name>.png` (the report's folder), and
`side-by-side <class>` puts the editor's window (`code`, `zed`, `emacs`, `xterm`) on the left half and the browser on
the right; VSCodium's class is `com.visualstudio.CodeOSS`, so `code` places it too. Keys and text go to the display
with `xdotool`, to the focused window, and to a terminal editor with `tmux send-keys`. A terminal editor's xterm is `xterm -fa Monospace -fs 11 -e tmux new-session -s t`, started in
`~/notes`; in a new container it takes a few seconds to come up. Text with braces is typed from a file in
`documents/typing/`, with `xdotool type --file`. Send `Escape` with `tmux send-keys` on its own: a key right after it
arrives as Alt and that key. `side-by-side`, and a preview opening, leave the focus on the browser: activate the
editor's window again (`xdotool search --class xterm windowactivate --sync`) before typing.

## The steps

Each editor's test takes the same steps, each with its screenshots and its outcome, pass or fail.

1. **Installation**, as the editor's README says:
   - **VS Code**: `code --install-extension comp-markdown.compmd` (the Marketplace); **VSCodium**:
     `codium --install-extension comp-markdown.compmd` (Open VSX). The language server is bundled.
   - **Zed**: `git clone https://github.com/comp-markdown/zed-compmd`, then *zed: install dev extension* and that
     folder. `compmd-lsp` is downloaded by the extension. Zed's log (`~/.local/share/zed/logs/Zed.log`) says
     *finished compiling extension* when it is in.
   - **Emacs**: `M-x package-vc-install RET https://github.com/comp-markdown/compmd-ts-mode RET`, the grammars with
     `M-x treesit-install-language-grammar` (`compmd`, `compmd-inline`, `cel`), and `compmd-lsp` from Eglot's offer to
     download it.
   - **Neovim**: an `init.lua` with the README's `vim.pack.add`, `:TSInstall compmd`, and `npm i -g @compmd/lsp`. Then
     again **in LazyVim with its Markdown extra**, whose render-markdown.nvim draws `.md` files too:
     `sh ~/lazyvim/setup.sh`, in a new container, and a table in a `.md` file, in one with an `md` key and in a
     `.comp.md` file, each drawn once.
   - **Helix**: the drafts are in place (the image), `hx --grammar fetch`, `hx --grammar build`, and
     `npm i -g @compmd/lsp`. `hx --health compmd` says what it found.
2. **Basic functionality, from scratch**: a new `notes.comp.md`, typed as `documents/notes.comp.md` is. Check the
   highlighting, the drawing where the editor has one, completion (a component's name, a param, a path after
   `md.doc.`), hover, a diagnostic on a mistake (an unknown param), and formatting. Then the same for a plain
   `notes.md` (`documents/notes.md`).
3. **Preview**: open it (VS Code's title-bar button, Emacs's `C-c C-p`, Neovim's `:LspCompmdPreview`, the code action
   *Open preview* in Zed and Helix), the browser beside the editor (`side-by-side`), and check it shows the document
   as written.
4. **Live editing, with the preview beside the editor**: a chart (`documents/chart.comp.md`) and a music sheet
   (`documents/music.comp.md`), each typed in a new file. Change the chart's numbers, add a row, change a note of the
   tune, and check, after each change, that the preview follows it.

## The preview over SSH

`ssh/run.sh` sets the preview up between two containers as the Neovim plugin's README says, and checks it: Neovim on
one, reached over SSH from the other, whose browser shows the page. It takes no steps by hand, and it tests this
checkout's plugin and `target/debug/compmd-lsp`, before a release. The two containers share the cap of one, 4 CPUs and
8 GB.

```sh
cargo make neovim-build
sh tools/editor-tests/build.sh neovim
sh tools/editor-tests/ssh/run.sh <report folder>
```

## Windows

The same steps on Windows 11, in a virtual machine in Docker from `dockur/windows` (6.06, pinned), in `windows/`:

1. **One VM, capped like the containers**: 4 CPUs and 8 GB for its container (6 GB of them Windows'), at a time agreed
   with the maintainer. Its disk is the Docker volume `compmd-editor-test-windows`, kept between runs, so only the first
   start downloads Windows from Microsoft and installs it (about half an hour).
2. **Driven from outside, two ways.** What the screenshots show is driven through a QEMU monitor of the test's own:
   `shot.sh` writes the display, `keys.sh` presses keys and `type.sh` types text, a key at a time, on a US keyboard;
   `type-file.sh` types a file a line at a time, as `type-file` does (a last line without a newline gets no Return, so
   `documents/typing/` gives text with braces). Installing and checking go over Windows' own OpenSSH server (`ssh.sh`,
   PowerShell; `copy.sh` copies an editor's test settings in, as the images do on Linux), which `oem/setup.ps1` sets up
   once after Windows' setup, with a key `start.sh` makes in `~/.cache/compmd-editor-test-windows`. Nothing else is
   set up for the test: each editor is installed as a writer on Windows installs it.
3. **The test documents** are at `\\host.lan\Data`, read-only, and the report's folder is where `shot.sh` writes.

```sh
sh tools/editor-tests/windows/start.sh docs/editor-tests/2026-12-16/windows
sh tools/editor-tests/windows/wait.sh                 # returns once Windows answers over SSH
sh tools/editor-tests/windows/ssh.sh 'winget --version'
sh tools/editor-tests/windows/keys.sh meta_l-r        # the Run dialog
sh tools/editor-tests/windows/type.sh 'code'
sh tools/editor-tests/windows/keys.sh ret
sh tools/editor-tests/windows/shot.sh 01-vscode
sh tools/editor-tests/windows/stop.sh
```

The web viewer at http://127.0.0.1:8016 shows the display too, for a person watching.

## Reports

One per editor, in `docs/editor-tests/<date>/<editor>.md`, its screenshots in `docs/editor-tests/<date>/<editor>/`:
the editor's and the integration's versions, each step with its outcome and screenshots, and every problem found, as
it showed, with the task it became.
