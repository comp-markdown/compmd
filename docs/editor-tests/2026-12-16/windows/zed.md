# Zed on Windows, 2026-12-16 and 17

The editor test of the Zed extension on Windows ([the machine](README.md)).

| | Version |
|---|---|
| Windows | 11 Pro 25H2, build 26200.8037 |
| Zed | 1.33.0 (stable, 3b41dc2), from winget |
| The extension | `comp-markdown/zed-compmd` at v1.0.0 (09bd26a), installed as a dev extension, with Rust 1.100.1 (rustup) and Visual Studio Build Tools |
| `compmd-lsp` | 1.2.1, from npm, on the `PATH` |
| The browser | Edge 159 |

Zed's settings for the test (`tools/editor-tests/zed/settings.json`, copied to `%APPDATA%\Zed\settings.json`) turn
off what would change the typed text: auto-closing brackets, auto-indent, and completions shown while typing.

**Outcome:** every step passes. The plain `notes.md` shows CMD-797 (an alert in a CRLF file), and switching its line
endings to LF shows the cause.

## 1. Installation: pass, after a restart

*zed: install dev extension* on the clone `C:\Users\writer\zed-compmd` ([48](48-zed-palette.png),
[49](49-zed-folder-picker.png), [50](50-zed-building.png)) failed: *Failed to install dev extension: compiling Rust
extension* ([51](51-zed-installed.png)). rustup had been installed over SSH, the test's setup, and the desktop session
started before it, so `cargo` wasn't on its `PATH` (`where cargo` finds nothing, [52](52-desktop-path.png)). After a
Windows restart ([53](53-restarted.png)) the same command built the extension and its grammars
([54](54-zed-picker.png), [55](55-zed-installed.png)). A writer who installs rustup from its installer and then starts
Zed from a new session doesn't meet this.

`notes.comp.md` opened as *CompMD*, highlighted, with `compmd-lsp` from npm ([56](56-zed-notes.png)), and the import
in `chart.comp.md` had its warning and the npm question as a notification ([57](57-zed-diagnostics.png)).

## 2. Basic functionality, from scratch: pass

`Zed.exe "C:\Users\writer\My Notes\zed\notes.comp.md"` opened a new file in the open window, *CompMD*
([158](158-zed-open.png), [159](159-zed-new-file.png)). `notes.comp.md` typed into it: highlighted as it was typed, no
key lost. The table's header and delimiter rows were already padded to the columns when the typing ended, before any
format or save. Zed doesn't draw the document in place of its text.

![Typed](160-zed-typed.png)

- **Completion** after `{{md.doc.`: `issue`, `plots`, `title`, and CEL's macros ([162](162-zed-completion-path.png)).
  The server's npm question, still open from the chart earlier, covered the editor first as a notification;
  *workspace: clear all notifications* closed it ([161](161-zed-palette-notification.png)).
- **Diagnostics:** `::: box {colour=red}` gets its squiggles at once, unsaved ([163](163-zed-diagnostics.png),
  [164](164-zed-diagnostic-line.png)). Zed's diagnostics panel and the status bar's count leave the new file out until
  it is saved ([165](165-zed-diagnostics-panel.png)); once saved, both list F004 and F008
  ([166](166-zed-diagnostics-saved.png)). That is Zed's handling of a file not yet on disk, not the server's.
- **Hover:** on the diagnostic, F008's *did you mean `color`?* ([167](167-zed-diagnostic-hover.png)); on `box`, where
  it comes from, what it does, its params ([168](168-zed-hover.png)).
- **Formatting**, then saved: 556 bytes, 30 CRLF line endings and no bare LF, the table padded, the same bytes as
  Emacs's file.
- **A plain `notes.md`** ([169](169-zed-markdown-open.png)): highlighted by Zed's Markdown, served by `compmd-lsp`.
  `[!NOTE]` has the broken-link warning ([170](170-zed-markdown.png)). The file was CRLF. With the line ending selector
  ([172](172-zed-line-ending-command.png), [173](173-zed-line-ending-selector.png)) set to LF and saved, with nothing
  else changed, the warning is gone ([174](174-zed-markdown-lf.png)). CMD-797.

## 3. Preview: pass

The code actions on `notes.comp.md` offer *Open preview* ([176](176-zed-code-actions.png)), which opened Edge: the
document as written.

![The preview](177-zed-preview.png)

## 4. Live editing beside the preview: pass

**The chart**, typed in a new file, no key lost ([178](178-zed-chart-typed.png)). Its code actions include *Open
preview* ([179](179-zed-chart-actions.png)), and the preview drew the bar chart ([180](180-zed-chart-preview.png)). Beans from
42 to 60, unsaved: the bar and the axis followed ([181](181-zed-chart-edited.png)).

**The music sheet** ([182](182-zed-music-typed.png)): the staff and its Play button. The first note from `C` to `G`,
unsaved, and the staff's first note moved up ([183](183-zed-music-edited.png)).

## Notes on the run

- `Zed.exe <path>` opens the file in Zed's open window (the first run's `My Notes` folder), so the later files show in
  that window's tree.
- The language server's log ([171](171-zed-lsp-logs-command.png)) was opened to see what the server received for
  `notes.md`; the line ending selector showed the cause first.
- Edge, closed by the test between editors, asks to restore its pages over the preview; the preview is drawn beneath.

## Problems

1. **An alert in a CRLF file isn't an alert** (CMD-797, new).

For Zed itself: a new file's diagnostics show in its buffer but not in the diagnostics panel or the status bar until
it is saved.
