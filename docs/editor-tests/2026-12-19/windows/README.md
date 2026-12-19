# Windows checks, 2026-12-19

Two checks on the Windows VM: [VS Code in a folder not trusted yet](#vs-code-in-a-folder-not-trusted-yet) (CMD-770)
and [the Emacs mode 1.0.2](#the-emacs-mode-102) (CMD-798).

## VS Code in a folder not trusted yet

The check of CMD-770 (asked for in CR-565): the extension's limited mode in a folder VS Code doesn't trust yet.

| | Version |
|---|---|
| Windows | 11 Pro 25H2, in `compmd-editor-test-windows` ([the machine](../../2026-12-16/windows/README.md)) |
| VS Code | 1.149.1, x64 |
| The extension | 1.0.3 from the Marketplace, its `dist/extension.cjs` and `package.json` replaced by CMD-770's build (ca7fa36); its bundled `compmd-lsp` 1.2.1 |

The folder: `C:\Users\writer\Downloads\garden-notes`, new, with a copy of the Emacs test's `notes.comp.md` (as `tools/editor-tests/documents/` has it) in it,
opened with `code` from the Run dialog.

**Outcome: pass.**

1. **Restricted Mode** ([02](02-untrusted-trust-dialog.png)): VS Code opened the folder with its banner. After
   reloading the window for the replaced files, `notes.comp.md` opened as **CompMD** (the status bar), with its
   highlighting, and the message *CompMD: completion, diagnostics, the drawing and the preview are off until you trust
   this folder, since they run the language server on its files.* with **Manage Workspace Trust**
   ([03](03-untrusted-notes.png)). No drawing, no preview button in the title bar, and no `compmd-lsp` process
   (`Get-Process compmd-lsp` found none).
2. **The button** ([04](04-untrusted-button-focus.png)): with the notification focused from the keyboard, VS Code's
   *Workspace Trust* editor opened. The keys were sent through QEMU, so whether the button or the focus command opened
   it isn't shown.
3. **Trusting the folder** ([05](05-trusted-drawn.png), [06](06-trusted-drawn.png)): `Ctrl+Enter` trusted it.
   Without a reload, `compmd-lsp` started and the document was drawn (`H1` and `H2`, bullets, the table as a box, the
   box's gutter, each interpolation's value after it), and the preview button came into the title bar.

After the check, the extension's own 1.0.3 files were put back.

## The Emacs mode 1.0.2

The release's checks (CMD-798), in a batch Emacs 31.1 (x86_64, from GNU's installer) on the same machine, with the
mode's files at cf84a7b copied into `C:\Users\writer\mode-check`, laid out as in `editors/emacs/`.

**Outcome: pass, after two fixes.**

1. **`test/lint.el`**: checkdoc found the docstring of `compmd-ts--version-in-sums` (CMD-792) wasn't a complete
   sentence on its first line. Reworded, it finds nothing but the three accepted `with-eval-after-load` warnings.
2. **`test/check.el`**, with the grammars of the earlier test (`.emacs.d\tree-sitter`) and npm's `compmd-lsp` 1.2.1:
   it stopped at *compmd-ts-preview runs the server's command*, since its preview browser was `true`, which Windows
   doesn't have. On Windows it now writes a `browser.cmd` of its own that does nothing; every check holds. The log's
   *File listing failed* is Emacs's `find` on Windows (CMD-793), in a timer, and fails no check.
3. **CMD-792's check**, [`lsp-install.el`](lsp-install.el): with npm's folder taken out of `exec-path`, so no
   `compmd-lsp` is on it, `compmd-ts-lsp-install` downloaded the latest release's binary, its sum checked, into a new
   folder:

   ```
   compmd-lsp 1.2.1 installed in c:/Users/writer/lsp-install-check/compmd-lsp.exe
   on exec-path before: nil
   it says: compmd-lsp 1.2.1
   Eglot's command: (compmd-ts-server "c:/Users/writer/lsp-install-check/compmd-lsp.exe" "--stdio")
   ```

   The machine has the Visual C++ runtime since Visual Studio's build tools went in (the 2026-12-16 test), so a
   machine without it isn't shown here; that the 1.2.1 binary links it statically was shown with `dumpbin` (CMD-784).
   That Eglot starts a server given by its path, `check.el` shows (2).

The mode repository's CI ran both on 8c89248, Emacs 30.1 and 31.1 on Linux: green.
