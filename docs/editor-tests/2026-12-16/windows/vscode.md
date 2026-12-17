# VS Code on Windows, 2026-12-16 and 17

The editor test of the VS Code extension on Windows ([the machine](README.md)), with the release's own checks
(CMD-771, CMD-773, CMD-777), which CMD-783 took over from CMD-782.

| | Version |
|---|---|
| Windows | 11 Pro 25H2, build 26200.8037 |
| VS Code | 1.149.1 (b26542a), x64 |
| The extension | `comp-markdown.compmd` 1.0.2 (first run), then 1.0.3, from the Marketplace |
| `compmd-lsp` | the one the extension bundles for `win32-x64`: 1.2.0, then 1.2.1 |
| The browser | Edge 159 |

**Outcome:** with the extension 1.0.3, every step and the three release checks pass on a clean Windows. The extension
1.0.2 did not: its server doesn't start without the Visual C++ runtime (CMD-784, fixed in 1.0.3). New: CMD-791
(the songbook's first preview) and CMD-797 (an alert in a CRLF file).

## 1. Installation: pass with 1.0.3

**1.0.2, 2026-12-16.** `code --install-extension comp-markdown.compmd` installed 1.0.2 (`win32-x64`). Opening
`notes.comp.md` started the bundled `server\compmd-lsp.exe`, which exited at once with `0xC0000135`
(`STATUS_DLL_NOT_FOUND`), five times, until VS Code gave up: the file had the grammar's highlighting and nothing else
([05](05-notes.png), [06](06-output.png)). The binary imports `VCRUNTIME140.dll`, which a fresh Windows doesn't have;
CMD-784 has the evidence. With the runtime installed, on the maintainer's word, step 2's checks were made (08 to 12),
and the test paused for the fix.

**1.0.3, 2026-12-17**, on Windows without the runtime ([13](13-booted.png)): the Marketplace installed 1.0.3
([14](14-vscode-103.png)), and its server answered `--version` with 1.2.1 and started. As on Linux, the new folder
opened in Restricted Mode until trusted ([16](16-folder.png), [17](17-notes-ready.png)).

## 2. Basic functionality, from scratch: pass

`notes.comp.md` typed into a new file, with 1.0.2 and the runtime: highlighted and drawn as on Linux (`H1` and `H2`,
bullets, the table as a box, the box's gutter, each interpolation's value after it), saved with CRLF.

![Typed and drawn](08-notes-typed.png)

- **Completion** after `{{md.doc.`: `issue`, `plots`, `title`, and CEL's macros ([09](09-completion-path.png)).
- **Diagnostics:** `::: box {colour=red}` gets F004 and F008 ([10](10-diagnostic.png)).
- **Hover** on `box`: where it comes from, what it does, its params ([11](11-hover.png)).
- **Formatting**: the table's header and delimiter rows padded, the line endings still CRLF
  ([12](12-formatted.png)).
- **A plain `notes.md`**, with 1.0.3 on the clean Windows: drawn (checkboxes, the table, the code block). The alert's
  `[!NOTE]` has the broken-link warning and is drawn as a plain quote: the file is CRLF (CMD-797). Format Document
  changed nothing that shows. ([18](18-notes-md-typed.png), [19](19-notes-md-formatted.png))

The server's code is the same in 1.2.0 and 1.2.1 apart from CMD-784's linking, so these checks weren't repeated
with 1.0.3 beyond `notes.md`.

## 3. Preview: pass

*CompMD: Open Preview in the Browser* ([20](20-preview-command.png)) opened Edge: the title and issue from the
frontmatter, the list, the table with its numbers right-aligned, the box with its accent background.

![The preview](21-preview.png)

## 4. Live editing beside the preview: pass

**The chart**, typed in a new file ([22](22-chart-open.png), [23](23-chart-typed.png)). The import has the warning
for a site without a registry, and the npm question came as a notification, which takes no typing. The preview drew
the bar chart ([24](24-chart-preview.png)). Beans from 42 to 60, unsaved: the bar and the axis followed
([25](25-chart-edited.png), [26](26-chart-preview-60.png)).

**The music sheet** ([27](27-music-typed.png), [28](28-music-preview.png)): the staff, its title and a Play button.
The first note from `C` to `G`, unsaved, and the staff's first note moved up ([29](29-music-edited.png),
[30](30-music-preview-g.png)).

## The release's own checks

1. **The music packs in the preview** (CMD-771): pass after a reload. The songbook
   ([`songbook.comp.md`](../vscode-release/songbook.comp.md)) first drew the G and C chords, the tab and the tune,
   but left the chord sheet as a code block and the D chord as its fallback text, for over a minute, with Edge idle
   ([31](31-songbook-preview.png), [32](32-songbook-preview-later.png), [33](33-songbook-drawn.png),
   [34](34-songbook-lower.png)). After a reload all of them drew ([36](36-songbook-reloaded.png),
   [37](37-songbook-reloaded-full.png), [38](38-songbook-whole.png)). The same document drew in full at once on Linux
   ([vscode-release.md](../vscode-release.md)). CMD-791.
2. **Completion after `::: `** (CMD-773): pass. The names list opens at the space, and `c` keeps `chart` in it
   ([39](39-completion-after-space.png), [40](40-completion-after-c.png)).
3. **A YouTube embed opens at once** (CMD-777): pass, with no configuration and no click
   ([41](41-video-preview.png)).

## Notes on the run

- The preview's console wasn't open during the songbook's first load, so its messages are lost
  ([35](35-songbook-console.png) is the page while it stayed so): CMD-791 starts with the diagnostics to show its
  cause.
- VS Code runs as Administrator in the VM (the title bar says so): the VM's one user is an administrator.

## Problems

1. **The server doesn't start without the Visual C++ runtime** (CMD-784, fixed in CompMD 1.2.1 and the extension
   1.0.3).
2. **The songbook's first preview leaves the chord sheet and one chord as their fallback until a reload** (CMD-791,
   new).
3. **An alert in a CRLF file isn't an alert** (CMD-797, new).
