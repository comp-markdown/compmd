# VS Code: a chord sheet in the preview, and completion, 2026-12-15

A focused run of the editor test (`tools/editor-tests/README.md`) for two problems the maintainer reported (CMD-771),
in the container `compmd-editor-test-vscode` (Debian 13, 4 CPUs, 8 GB): VS Code 1.150.0, the extension 1.0.1 from the
Marketplace with its bundled `compmd-lsp` 1.1.0, Chromium 156. The folder has no `compmd.config.json`.

**Outcome:** both reproduce. The preview's cause is fixed in CMD-771; completion's is CMD-773.

## 1. A chord sheet shows as code in the preview: reproduced, fixed

The maintainer's songbook, a ` ```chordpro ` block with `@comp-markdown/chord-sheet@1` imported, opened as a file. The
import has the warning a site without a registry gets, as expected.

![The document](vscode-chord-sheet/01-songbook-open.png)

The preview shows the block as code, and stays so after the pack had time to load.

![The preview](vscode-chord-sheet/02-preview-no-config.png)

The Inspector's console and *Sandbox* tab say *`chord-sheet` shows its fallback: missing*, reported by frame 1, the
page's frame.

![The console](vscode-chord-sheet/03-inspector.png)
![The Sandbox tab](vscode-chord-sheet/04-sandbox.png)

In *Messages*, the `code` message the page sent frame 1 holds no components at all.

![Messages](vscode-chord-sheet/05-messages.png)
![The code message](vscode-chord-sheet/06-code-message.png)

The chart pack, in another document of the same folder, draws: it imports no library pack.

![The chart document](vscode-chord-sheet/07-chart-open.png)
![The chart drawn](vscode-chord-sheet/08-chart-preview.png)

### What was checked

- The language server fetched `chord-sheet` 1.0.0 and its two library packs, `chord-shapes` 1.0.0 and
  `guitar-player` 1.10.0, into its cache, and the preview's `request.json` holds all three with their files.
- `missing` is the renderer's reason for a use whose component has no mount (`npm-packages/render/src/component.ts`).

### Cause

The preview gives the sandbox each component's own built module from the packs its request holds (`#modulesOf` and
`#heldModule`, `npm-packages/devtools/src/processing.ts`), but not the modules of the library packs the component
imports. A frame needs a library's code to load it (docs/sharing-library-packs.md, decision 8), so the sandbox gives up
on the component (`#librariesOf`, `npm-packages/sandbox/src/host/runtime.ts`), leaves it out of the frame's `code`
message, and the frame finds no mount for it.

### Fix

`#modulesOf` gives the modules of a component's library packs too, and of theirs, from a resolution or from a pack the
request holds. A test in `npm-packages/devtools/src/processing.registry.test.ts` failed before the change. It reaches
writers with the next CompMD release, whose language server embeds the preview, and the extension release after it.
Only the packs that name library packs in `peerDependencies` are hit: `chord-sheet`, `chord` and `guitar-tab`, of
CompMD's own. Every other pack's component loads from its own module alone, which the preview did give, so it drew. The
same change covers all three; the run after the release checks them in the preview.

## 2. Completion after `::: `: reproduced, CMD-773

On a blank line of an empty document, `::: ` then Ctrl+Space gives *No suggestions*.

![After ::: and a space](vscode-chord-sheet/09-completion-after-colons-space.png)

After `::: c`, completion offers the names, the index's packs with their imports among them (*imports it from
`@comp-markdown/calendar`*), as the design says (docs/language-server.md, decision 7).

![After ::: c](vscode-chord-sheet/10-completion-after-c.png)

`:::c`, with no space, offers only two snippets. That is as it should be: a container needs a space after its colons
(spec §3.1, `container-open`), so `:::chart` isn't a container.

![After :::c](vscode-chord-sheet/11-completion-no-space.png)

The cause, in `crates/processor/src/hints/invocation.rs`: `::: ` with no name yet is read as a malformed line, and an
empty name gives no hint. It is CMD-773's to fix.
