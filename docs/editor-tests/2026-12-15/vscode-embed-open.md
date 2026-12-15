# VS Code: an embed opening at once in the preview, 2026-12-15

A focused run of the editor test (`tools/editor-tests/README.md`) for CMD-777, in the container
`compmd-editor-test-vscode` (Debian 13, 4 CPUs, 8 GB): VS Code 1.150.0, the extension 1.0.1 from the Marketplace, given
the language server built from CMD-777's change with `compmd.server.path` (`cargo build -p compmd-lsp`, the preview page
built as for CMD-776). The document is CMD-776's, [`video.comp.md`](vscode-embed/video.comp.md): a heading and one
`embed-youtube`.

**Outcome:** with no configuration, YouTube's player opens as the preview draws and plays on its own button; with
`"embeds": "confirm"`, the preview asks the reader first ([embeds](../../embeds.md), decision 16).

## With no configuration

1. The folder holds the document only, no `compmd.config.json` ([01](vscode-embed-open/01-open.png)).
2. The preview: YouTube's player in the embed's box, with no confirmation and no click
   ([02](vscode-embed-open/02-preview.png)). **Pass.**
3. The player's own Play: the video plays ([03](vscode-embed-open/03-playing.png)). **Pass.**

## With `"embeds": "confirm"`

4. `compmd.config.json` added to the folder, `{ "embeds": "confirm" }`: the open preview re-renders, the player still
   open ([04](vscode-embed-open/04-confirm-config.png)).
5. The preview reloaded: the host's *Open this page here?* with the player's full address, an Open button and the
   author's link, as for a strict use (embeds.md, decision 6) ([05](vscode-embed-open/05-confirm-reloaded.png)).
   **Pass.**

## Seen, for the maintainer

- **A change of trust reaches an open preview only when its page reloads** (steps 4 and 5): the document re-rendered
  with the new configuration, but the embed opened as before until the reload. Not looked into in this run: whether
  any change of a pack's trust in the configuration behaves so, or only this one.
- **The toolbar over the player** (zoom, fit, pan, expand; [03](vscode-embed-open/03-playing.png)), noted in
  [CMD-776's run](vscode-embed.md), is the embed's own controls, as a diagram's ([embeds](../../embeds.md), decision 12):
  shown on hover or focus, and taken away with `{controls=false}`.
