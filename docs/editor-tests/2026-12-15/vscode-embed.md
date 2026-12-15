# VS Code: an embed in the preview, 2026-12-15

A focused run of the editor test (`tools/editor-tests/README.md`) for a problem the maintainer reported on CR-537
(CMD-776), in the container `compmd-editor-test-vscode` (Debian 13, 4 CPUs, 8 GB): VS Code 1.150.0, the extension 1.0.1
from the Marketplace, Chromium 156. The folder has no `compmd.config.json`, so `embed-youtube`'s pack is strict. The
document is [`video.comp.md`](vscode-embed/video.comp.md): a heading and one `embed-youtube`.

**Outcome:** reproduced with the released server, and fixed: with the server built from CMD-776's commit, the preview
asks the reader, then opens and plays YouTube's player.

## Before: the released server (`compmd-lsp` 1.1.0)

The preview shows the embed's facade, a gray box with a Play button, and a click on it does nothing
([01](vscode-embed/01-open.png), [02](vscode-embed/02-preview.png), [03](vscode-embed/03-after-click.png)). The
Inspector's *Messages* send the code and the splices to frame 1 only, the page's frame
([04](vscode-embed/04-inspector.png), [05](vscode-embed/05-messages.png)).

**Cause:** the preview rendered in frame mode, the whole page in one strict frame, whose render is given no `openFrame`
(`npm-packages/sandbox/src/frame/runtime.ts`), so the component's `frame` ask did nothing. A strict page frame can't
ask for a player in any case ([embeds](../../embeds.md), decision 8).

## After: the server built with the preview in host mode

**Fix (decided by the maintainer, 2026-12-15):** the preview renders in host mode, with no trusted component
([CompMD in editors](../../editor-support.md), decision 8, *Where the page renders*). The server was built from the
commit (`pnpm --dir npm-packages/devtools/preview build`, `cargo build -p compmd-lsp`) and given to the extension with
`compmd.server.path`.

1. The document open in VS Code ([01](vscode-embed-host/01-open.png)).
2. The preview, beside it: the page in the preview's own page (its *Show boxes* option is there, which only host mode
   has), and over the embed's box the host's own *Open this page here?*, the player's full address
   (`https://www.youtube-nocookie.com/embed/M7lc1UVf-VE`), an Open button and the author's link
   ([02](vscode-embed-host/02-preview.png)): a strict use's confirmation (embeds.md, decision 6). **Pass.**
3. Open: YouTube's player in the box ([03](vscode-embed-host/03-after-open.png)). **Pass.**
4. The player's Play: the video plays ([04](vscode-embed-host/04-playing.png)). **Pass.**

## Seen, for the maintainer

A toolbar (zoom in and out, fit, pan, expand) is drawn over the player's top right corner, on YouTube's title
([03](vscode-embed-host/03-after-open.png), [04](vscode-embed-host/04-playing.png)). Where it comes from wasn't looked
into in this run; whether an embed should have it is for the maintainer.
