# VS Code: the extension 1.0.2's release checks, 2026-12-16

A focused run of the editor test (`tools/editor-tests/README.md`) for CMD-783, in the container
`compmd-editor-test-vscode` (Debian 13, 4 CPUs, 8 GB). It used VS Code 1.150.0, and the extension 1.0.2 installed from the
Marketplace (`code --install-extension comp-markdown.compmd`) with its bundled `compmd-lsp` 1.2.0. The folder has no
`compmd.config.json`. It checks, in the published extension, the three fixes CompMD 1.2.0 brought to the editor:
CMD-771's, CMD-773's and CMD-777's.

**Outcome:** all three pass.

## Opening the folder

VS Code opens the new folder in Restricted Mode, where the extension doesn't run
([01](vscode-release/01-songbook-open.png)). Trusting the folder (the banner's *Manage*, then *Trust*), as a writer does,
starts it: the document is CompMD in the status bar, highlighted, with no errors ([02](vscode-release/02-trusted.png)).

## 1. The music packs in the preview (CMD-771): pass

The document is [`songbook.comp.md`](vscode-release/songbook.comp.md): a ` ```chordpro ` block (`chord-sheet`), three
`chord`s in a row, an ` ```alphatex ` tab (`guitar-tab`) and a ` ```music-abc ` tune. Its four imports have the warning
a site without a registry gets, as expected. The extension offers to add npm to a `compmd.config.json`
([03](vscode-release/03-preview.png)). The offer was declined (*Not now*), to keep the folder without configuration.

The preview draws all four: the chord sheet with its chords over the words and its menu, the three chord diagrams, the
tab with its staff, and the tune with its chords. None shows as code.

![The chord sheet, the chords and the tab](vscode-release/04-palette.png)
![The tab and the tune](vscode-release/05-preview-tune.png)

## 2. Completion after `::: ` (CMD-773): pass

On a new line at the end of the document, typing `:::` and then a space opens the names list at once, with no
Ctrl+Space ([06](vscode-release/06-completion-after-space.png)). Typing `c` after it narrows the list and keeps `chart`
in it, beside `calendar` (*imports it from `@comp-markdown/calendar`*), `card`, `chord` and `chord-sheet`
([07](vscode-release/07-completion-after-c.png)).

## 3. A YouTube embed opens at once (CMD-777): pass

The document is CMD-776's, [`video.comp.md`](vscode-release/video.comp.md): a heading and one `embed-youtube`. Its
preview first shows an empty page while it loads ([08](vscode-release/08-video-preview.png)), then YouTube's player in
the embed's box, with no confirmation and no click ([09](vscode-release/09-video-preview-drawn.png)).
