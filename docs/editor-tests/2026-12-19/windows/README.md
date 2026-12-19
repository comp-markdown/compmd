# VS Code in a folder not trusted yet, on Windows, 2026-12-19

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
