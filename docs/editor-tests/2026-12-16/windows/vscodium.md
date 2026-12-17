# VSCodium on Windows, 2026-12-17

The editor test of the VS Code extension from Open VSX, in VSCodium, on Windows ([the machine](README.md)).

| | Version |
|---|---|
| Windows | 11 Pro 25H2, build 26200.8037 |
| VSCodium | 1.143.17232 (c072cf6), x64, from winget |
| The extension | `comp-markdown.compmd` 1.0.3, from Open VSX |
| `compmd-lsp` | 1.2.1, the one the extension bundles for `win32-x64` |
| The browser | Edge 159 |

**Outcome:** every step passes. The plain `notes.md` shows CMD-797 (an alert in a CRLF file), and switching the
buffer to LF shows its cause.

Installation and the first preview (42 to 46) ran on the clean Windows, without the Visual C++ runtime; steps 2 and 4
(184 to 197) after Build Tools was installed ([README](README.md#what-was-installed-and-when)).

## 1. Installation: pass, once the folder is trusted

`codium --install-extension comp-markdown.compmd` installed 1.0.3 from Open VSX. VSCodium was opened on the folder
from the Run dialog ([42](42-codium-run.png)). The folder opened in Restricted Mode, its `.comp.md` files as Markdown ([43](43-codium-open.png)), as VS Code does
(CMD-770). Trusted, `notes.comp.md` was CompMD ([44](44-codium-trust.png), [45](45-codium-notes.png)).

## 2. Basic functionality, from scratch: pass

`codium -r "C:\Users\writer\My Notes\codium\notes.comp.md"` opened a new file, CompMD, CRLF
([184](184-codium-open.png), [185](185-codium-new-file.png)). `notes.comp.md` typed into it: highlighted and drawn as
in VS Code, no key lost.

![Typed and drawn](186-codium-typed.png)

- **Completion** after `{{md.doc.` (Ctrl+Space): `issue`, `plots`, `title`, and CEL's macros with their
  documentation ([187](187-codium-completion-path.png)).
- **Diagnostics**, before any save: `::: box {colour=red}` gets F004 (*`::: box` isn't closed*, with *closed here*)
  and F008 (*`box` has no param `colour`, so it is ignored; did you mean `color`?*) ([188](188-codium-diagnostics.png)).
- **Hover** (Ctrl+K Ctrl+I on `box`): from `@compmd/core@1.0.0/index.comp.md`, what it does, its params
  ([189](189-codium-hover.png)).
- **Formatting** (Shift+Alt+F), then saved: 554 bytes, 29 CRLF line endings and no bare LF. The table's header and
  delimiter rows padded, the rest as typed. The file lacks its final newline, from the test deleting its last line.
- **A plain `notes.md`**, Markdown: drawn (checkboxes, the table, the code block). `[!NOTE]` has the broken-link
  warning and the alert is drawn as a plain quote ([190](190-codium-markdown.png)). The buffer was CRLF. *Change End
  of Line Sequence* to LF ([191](191-codium-eol-picker.png)), with nothing else changed and unsaved: no problems
  ([192](192-codium-markdown-lf.png)). CMD-797.

## 3. Preview: pass

*CompMD: Open Preview in the Browser* opened Edge, the document as written ([46](46-codium-preview.png)).

## 4. Live editing beside the preview: pass

**The chart**, typed in a new file, no key lost: the import's warning, and the npm question as a notification
([193](193-codium-chart-typed.png)). The preview drew the bar chart ([194](194-codium-chart-preview.png)). Beans from
42 to 60, unsaved: the bar and the axis followed ([195](195-codium-chart-edited.png)).

**The music sheet**: the staff and its Play button ([196](196-codium-music-preview.png)). The first note from `C` to
`G`, unsaved, and the staff's first note moved up ([197](197-codium-music-edited.png)).

## Notes on the run

- Edge, closed by the test between editors, asks to restore its pages over the preview; the preview is drawn beneath.

## Problems

1. **An alert in a CRLF file isn't an alert** (CMD-797, new).
2. **In a folder not trusted yet, the extension is off** (CMD-770), as on Linux.
