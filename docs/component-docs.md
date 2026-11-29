# Component documentation in the signature

**Status: accepted** (CMD-479, CR-219, 2026-11-29); built in CMD-479.

A component's documentation, written once in its signature, shown wherever the component is used: an editor's hover, completion and signature help, and the Developer Tools. Today a signature says what a component takes (its params' types, its slots) and, in the long form only, a param's `doc`; a pack explains its component in its document's prose, which no tool can show at a use.

## Decisions

1. **The text lives in the signature** (settled with the maintainer, 2026-11-28). Three keys, all optional, in both a `compmd` definition's header and a signature fence (spec §7.3):
   - **`doc`** on the signature: what the component is and when to use it, in Markdown.
   - **`doc`** on a param: already in the long form (§7.3's table, "a description for editors and tools"); it becomes Markdown too. The short form has no room for it, as for a long default: a param with a `doc` is written in the long form.
   - **`doc`** on a slot: `slots` as a mapping (which template slots use already) takes `doc` among a slot's options: `slots: {default: {doc: …}, footer: {doc: …}}`. The list form (`slots: [default, footer]`) stays, for slots with no docs.
2. **The text is Markdown, shown as written.** CommonMark and GFM, not CompMD: the processor doesn't process it, an editor shows it as its hovers show Markdown, and nothing in it renders a component. So a `doc` is the same text in every tool, and costs a render nothing.
3. **Examples are CompMD, rendered and tested** (settled with the maintainer). `examples` on the signature is a list of CompMD sources, each processed as an example (§7.8: a document of its own, its own frontmatter, its diagnostics at their place in the signature), in which the components of the document that holds the signature, those it defines and those it imports, are named as they are there, as if the example had imported them all, so an example of a `timeline` uses its `event` too (*settled with the maintainer, 2026-11-29: the pack build found that an example of one component of a family needs the others*). So:
   - **tested**: an example's diagnostics are the document's, so a pack's build (`compmd-pack build`, from `@compmd/pack`, which checks the pack as a host would) fails on an example that doesn't work, an app's build (`@compmd/vite`, which checks each pack its configuration lists) reports it, and so does CompMD's test of its own packs;
   - **rendered**: a tool that renders (the preview, the Developer Tools, a pack's page) shows each example's source and what it renders; an editor's hover shows the source only, and the rendering is left to the preview (*settled with the maintainer in CR-219*).
4. **A wrong type is a warning, never an error.** A `doc` that isn't a string, an `examples` that isn't a list of strings, or a slot's `doc` that isn't a string is W127 (new), at the key; the key is ignored, and the component works as without it. Documentation never breaks a document.
5. **Scope: CompMD's own packs and the template** (settled with the maintainer). Every pack in `compmd-packs/` documents its components, params and slots, with at least one example each; `create-pack` writes a component with a `doc` and an example. The built-in components (`box`, `grid`, `if`, …) are documented by the processor itself, in `@compmd/core`'s signatures (`crates/processor/src/core.comp.md`), as a pack documents its own, and a test checks every built-in has a `doc`, its params' and slots' docs and an example that processes without diagnostics (CMD-483).

## The spec change, as written

In §7.3, after the long form's table, a row for each new key, and:

> - **Documentation.** `doc` on a signature describes the component; `doc` in a param's long form describes the param, and `doc` among a slot's options (with `slots` as a mapping) describes the slot. Each is Markdown (CommonMark and GFM), which a processor doesn't process and a tool shows as written: an editor's hover, completion and signature help. `examples` is a list of CompMD sources, each processed as an example (section 7.8) in which the document's components are named as they are there; its diagnostics are the document's, at their place in the signature. A `doc` or a slot's `doc` that isn't a string, or an `examples` that isn't a list of strings, is W127, and the key is ignored.
>
> (As written in the spec, with what building it settled: the examples are processed with the document that holds the signature, not where it is imported; an example written as a literal block scalar has its diagnostics at their line and column, one written otherwise at the start of its value.)

W127 joins §10.2's table; conformance cases for a documented signature (its `doc`s and examples on the expanded tree's signature) and for each W127.

## The `card` pack, documented

````md
```compmd component=card {padding=m border=subtle border-radius=m}
doc: |
  A box with an image on top, then what you write in it, then a footer: a post's teaser, a recipe, a place to
  visit. Cards in a `grid` make a row of them that wraps.
slots:
  default:
    doc: The card's text, its title a heading at the level your document needs.
  image:
    doc: An image, written as Markdown, so its path is your document's and its alt text says what it shows.
  footer:
    doc: A line under the text, such as a link to read on.
examples:
  - |
    ::: card
    ### The harbour at dusk

    A walk along the old quay, an hour before the boats come in.

    :: #footer
    [Read the walk](harbour.comp.md)
    ::: /card
---
{{md.slot.image}}

{{md.slot}}

{{md.slot.footer}}
```
````

`doc: |` and `- |` are YAML's own block scalars (YAML 1.2, which a signature is written in, §7.3): `|` starts a multi-line string kept line for line, and `- |` is a list item that is one. Nothing here is new syntax; a one-line `doc` needs no `|` (`doc: A line under the text.`).

Hovering `card` in an editor then shows its `doc`, its slots with theirs, and the example; completing `:: #` in a card lists `image` and `footer` with their docs.

## Examples rendered (CMD-482)

**Status: accepted** (CR-224, 2026-11-29); built in CMD-482, for 0.14. A signature's examples are processed with their document, for their diagnostics, but a definition isn't in the expanded tree (§12.3), so nothing shows what an example draws. Two uses, both settled with the maintainer (2026-11-29):

- **A pack's author**, editing `card`'s document with the preview open, sees each example under the definition, its source then what it draws, as they type it.
- **A writer**, whose post imports `card`, sees `card`'s examples drawn in the Developer Tools' components view, which lists the components the post uses.

### Decisions

1. **Only where a tool asks, and only for what it shows** (settled with the maintainer): two expansion options, off by default. `definitionExamples` (`expand::Options::definition_examples` in Rust) for decision 2, which the preview and the Developer Tools' editor turn on; `componentExamples` (`component_examples`) for decision 3, which only the Developer Tools' components view turns on, in its own processing while it is shown (*split in CMD-483, settled with the maintainer: one option for both made every edit in the preview process the examples of every component the document uses, and expand the whole document, which an edit may change the components of*). A host, a blog or the website renders a document as before, so a published page doesn't change.
2. **The document's own examples, in place.** With `definitionExamples`, each example of a definition or signature fence of the processed document is an example node where the fence is written: the node §12.3 gives a ` ```compmd ` example, `lang: "compmd"`, `render: "both"`, its `value` the example's source and `document` its expanded root. Every renderer draws it already: the source, then the example in its box.
3. **An imported component's examples, listed.** With `componentExamples`, the processor processes the examples of each component the document uses that another document defines (an import, a pack), with that document as §7.3 says (its components named as there), and the expanded root lists them in `componentExamples`, by the name the document uses: `{"card": [{"source": "::: card…", "document": {…}}]}`. Their diagnostics are that document's, reported where it is processed itself, so none is reported here. The Developer Tools' components view shows them under the component, source then rendering, through the renderer's example drawing.
4. **The spec**: §12.3 says what each option adds (decisions 2 and 3); the schema has `componentExamples`; a conformance case for each option, which `context.json` turns on (`definitionExamples: true`, `componentExamples: true`).

### Changes

- **The processor**: the option; decision 2 in the expansion, from the roots the signature examples already have; decision 3, an imported document's examples processed beside it (a pack's at a place in its pack), their roots on the root.
- **`@compmd/processor`** (the WebAssembly package): `definitionExamples` and `componentExamples` in a request and in `OpenDocument`'s.
- **The preview** (`compmd-lsp`'s page) and **the Developer Tools**' editor turn on `definitionExamples`; the Developer Tools' components view asks for `componentExamples` and draws each component's.
- **The editor plugins and the grammars: nothing.** The preview is the server's page, which each plugin only opens (`:CompmdPreview`, `C-c C-p`, Helix's code action), so its examples come with the server.
- **Tests**: the conformance case; the processor's; the preview's and the Developer Tools' views.

## What changes where

- **The processor**: reads and checks the keys, keeps them on the signature (`doc`, a param's and a slot's `doc`, `examples`), processes each example as §7.8 does, W127.
- **The language server**: hover on a component (its `doc`, its params and slots with their docs, its examples as ` ```compmd ` blocks); completion items' documentation for components, params and slots; signature help's documentation.
- **The editor plugins and the grammars: nothing.** Hover, completion and signature help are the protocol's own, and each editor shows their Markdown as it shows any server's: Neovim's floats, Eglot's ElDoc, Helix's popups, an example's ` ```compmd ` block highlighted where the editor highlights CompMD. The grammars already treat a signature as YAML, new keys and all.
- **The Developer Tools**: the hint line (`hint.ts`), which reads the same processor hint as the server, shows a component's `doc`, its first sentence, as it shows an expression function's first example.
- **The packs** and **the template**, as decision 5 says; `docs/writing-a-pack.md` and `docs/create-pack.md` say how to write them. The packs' prose around their definitions stays: it is their page.
- **The tests**: conformance cases; the server's hover, completion and signature help with docs; every pack's examples processed without diagnostics.
