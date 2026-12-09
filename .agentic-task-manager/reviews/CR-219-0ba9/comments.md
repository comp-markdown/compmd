## docs/component-docs.md:15 · round 1 · t1
>    - **tested**: an example's diagnostics are the document's, so a pack's strict build (`compmd-pack check`) fails on an example that doesn't work, and so does CompMD's test of its own packs;

- [x] **Hakan Serce** · 2026-11-29T16:26:38Z · c1
  is it compmd-pack or compmd-vite?
  - **claude:b9a31f8c** · 2026-11-29T16:27:01Z · c2
    compmd-pack: there is no compmd-pack check, my mistake. It is compmd-pack build (@compmd/pack), which builds the pack’s modules and then checks the pack as a host would, so a broken example fails it. @compmd/vite also checks each pack its configuration lists when an app builds, and reports it there. Both named now.

## docs/component-docs.md:32 · round 2 · t2
> doc: |

- [x] **Hakan Serce** · 2026-11-29T16:28:20Z · c3
  is | and -| coming from the spec or somewhere?
  - **claude:b9a31f8c** · 2026-11-29T16:28:38Z · c4
    YAML itself: a signature is YAML 1.2 (spec §7.3), and | starts a literal block scalar, a multi-line string kept line for line; - | is a list item that is one. Nothing new in CompMD’s syntax; a one-line doc needs no | (doc: A line under the text.). Said so under the example now.

## docs/component-docs.md:68 · round 3 · t3
> - **The language server**: hover on a component (its `doc`, its params and slots with their docs, its examples as ` ```compmd ` blocks); completion items' documentation for components, params and slots; signature help's documentation.

- [x] **Hakan Serce** · 2026-11-29T16:29:41Z · c5
  any change in the editor plugins/integrations other than lsp?
  - **claude:b9a31f8c** · 2026-11-29T16:30:07Z · c6
    None in the editor plugins (compmd.nvim, compmd-ts-mode, Helix’s entry) or the grammars: hover, completion and signature help are the protocol’s own, each editor shows their Markdown as it shows any server’s, an example’s compmd block highlighted where the editor highlights CompMD, and the grammars already read a signature as YAML. The one other integration is the Developer Tools: its hint line reads the same processor hint, so it shows a component’s doc (its first sentence), a small change in hint.ts. Listed under What changes where now.

## docs/component-docs.md:76 · round 4 · t4
> - **An example rendered in an editor.** A terminal editor's hover is Markdown text, so it shows an example's source; what the example renders could be added below it as the processor's plain-text form (the degraded output, §14), or left to the preview. Proposed: the source only in hovers for now, the rendering in the Developer Tools and the preview.

- [x] **Hakan Serce** · 2026-11-29T16:30:49Z · c7
  leave it to preview
