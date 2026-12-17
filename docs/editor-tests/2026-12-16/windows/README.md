# Windows, 2026-12-16 and 17

The editor test (`tools/editor-tests/README.md`) of every editor integration, on Windows, for CMD-783: after CompMD
1.2.0 and the VS Code extension 1.0.2, then again after CompMD 1.2.1 and the extension 1.0.3 (CMD-784's fix). One
report per editor:

| Editor | Report | Outcome |
|---|---|---|
| VS Code | [vscode.md](vscode.md) | pass on 1.0.3; 1.0.2's server doesn't start on a clean Windows (CMD-784, fixed) |
| VSCodium | [vscodium.md](vscodium.md) | pass |
| Zed | [zed.md](zed.md) | pass |
| Emacs | [emacs.md](emacs.md) | pass, with five Windows problems (CMD-792 to CMD-796) |
| Neovim | [neovim.md](neovim.md) | pass; the npm question takes typing (CMD-759) |
| Helix | [helix.md](helix.md) | pass |

In every editor, a GFM alert in a file with CRLF line endings isn't read as an alert (CMD-797, new).

## The machine

Windows 11 Pro 25H2 (build 26200.8037) in the container `compmd-editor-test-windows` from `dockur/windows`, with
4 CPUs and 8 GB, driven through QEMU's monitor and SSH (`tools/editor-tests/windows/`). One user, `writer`, an
administrator. The browser for every preview is Edge 159, Windows' own.

Each editor writes its files in its own folder under `C:\Users\writer\My Notes\` (`My Notes\emacs\`,
`My Notes\zed\`, …): a path with backslashes and a space, as a writer's is. Windows' editors save new files with CRLF
line endings unless they say otherwise; each report says what its editor saved.

### What was installed, and when

1. **Clean Windows** (2026-12-17, screenshots 13 to 46): Windows as `dockur/windows` installs it, with winget, Node
   26.15 (for npm) and Git for Windows. No Visual C++ runtime: winget had installed it as another package's
   dependency, and it was uninstalled again (`C:\Windows\System32\vcruntime140.dll` absent). VS Code and VSCodium were
   tested on it.
2. **Then the build tools** (screenshots 47 on): the grammars of Zed, Emacs, Neovim and Helix are built on the
   writer's machine, which needs a C compiler, and Zed's dev extension needs Rust. Installed: Visual Studio Build
   Tools 2026 (18.x) with rustup (rustc 1.100.1), and WinLibs' gcc 16.2.0 (`BrechtSanders.WinLibs.POSIX.UCRT`), which
   Emacs needs (it doesn't use Visual Studio's compiler). Build Tools brings the Visual C++ runtime
   (14.52.37029.0) back, so these four editors ran with it. Their server is the same binary that was checked clean
   (npm's `compmd-lsp` 1.2.1), so the runtime changes nothing for them, except where a report says so (CMD-792).

The first run, on 2026-12-16 (screenshots 00 to 12), was of the extension 1.0.2, and found CMD-784: its server
doesn't start without the Visual C++ runtime. On the maintainer's word it went on with the runtime installed, then
paused for the fix; CompMD 1.2.1 and the extension 1.0.3 carry it.

### The server

| | Version |
|---|---|
| Bundled with the VS Code extension 1.0.3 (VS Code, VSCodium) | `compmd-lsp` 1.2.1, `win32-x64` |
| From npm (Zed, Emacs, Neovim, Helix) | `compmd-lsp` 1.2.1, `npm i -g @compmd/lsp`, which installs `@compmd/lsp-win32-x64` |

The bundled one answers `--version` on the clean Windows, and `dumpbin /dependents` on npm's lists only system DLLs,
no `VCRUNTIME140.dll`. Zed's extension and compmd-ts-mode can also
download the server themselves; Zed found npm's on the `PATH` first, and Emacs's download is CMD-792.

### The documents

`tools/editor-tests/documents/`: `notes.comp.md`, `notes.md`, `chart.comp.md` and `music.comp.md`, each typed into a
new, empty file in the editor (`tools/editor-tests/windows/type-file.sh`), never copied in. The folders have no
`compmd.config.json`.

## Problems, across the editors

New:

1. **A GFM alert in a CRLF file isn't an alert** (CMD-797, P1). `alert_marker` takes only `\n` after `[!NOTE]`. Seen
   in VS Code, VSCodium, Zed and Helix, which send the text with CRLF: the broken-link warning on `[!NOTE]`, and no
   alert drawn. Switching the buffer to LF makes the warning go (Zed 174, VSCodium 192). Emacs sends LF and has no
   warning.
2. **VS Code: the songbook's first preview leaves two parts as their fallback until a reload** (CMD-791).
3. **Emacs on Windows** (CMD-792 to CMD-796): see [emacs.md](emacs.md).

Seen again, in the backlog: CMD-770 (VS Code and VSCodium), CMD-759 (Neovim), CMD-760, CMD-768 and CMD-769 (Emacs).
