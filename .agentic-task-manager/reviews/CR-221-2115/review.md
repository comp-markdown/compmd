+++
id = "01a22876-8b22-7282-b070-d6ab8f3e2115"
number = 221
title = "Component docs in the signature: spec, processor, server, packs and the pack build"
status = "approved"
tasks = ["CMD-479"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-29T17:59:47Z
updated = 2026-11-29T18:57:24Z
+++

Component docs in the signature, as [the design](docs/component-docs.md) (CR-219) says, with what building it settled. `cargo make ci` green (259 s: packages 190 s, coverage 52 s at 99.01%), `cargo make site` green, every pack's build and tests green.

**The spec** (§7.3, §10.2, §12.1, changelog under Unreleased):
- `doc` on a signature, a long-form param and a slot (`slots` as a mapping); `examples`, a list of CompMD sources; W127 for a wrong type, the key ignored.
- An example is processed with the document that holds the signature, not where it is imported. In it, that document's components, those it defines and those it imports, are named as there; its own come first (settled 2026-11-29: the timeline pack's `timeline` and `event`).
- Its diagnostics are at their line and column for a literal block scalar (`- |`), at the value's start otherwise.
- Conformance: `definitions/documented-signature`, `validate/signature-examples-W127`; the tree schema has `doc`, `examples` and a slot's `{name, doc}`.

**The processor:**
- `SlotDeclaration` is a struct now (`name`, `template`, `doc`), JSON as before for an undocumented slot.
- The documentation is one boxed part of the signature (`Signature::doc()`, `examples()`), since every node is as large as a definition: the unboxed fields overflowed the depth test's stack.
- `parse/documentation.rs` reads the keys.
- `processor/examples.rs` processes a signature's examples after the blocks' (numbered after them, not in the expanded tree, their host components no renderer's). An example resolves at a path beside its document, `<path>#example-N`, and binds the document's components (`resolve/load.rs`, `bind_documented`). Of its diagnostics in that document, only those evaluating found are kept: the document reports the rest itself. An edit keeps one that didn't move.
- Completions carry a component's `doc`; signature help for a param list too.

**The server:** hover shows the component's `doc`, each slot with its `doc`, and the examples as ` ```compmd ` blocks (a fence longer than any backticks in them); a slot's hover its `doc`; completion and signature help the `doc`s.

**The Developer Tools:** the hint line shows a component's first sentence.

**The packs:** all eleven documented, with an example for each component. The card, figure and gallery publish the images their examples show; an example's paths are the pack document's.

**`compmd-pack build`** now processes the pack's document as the test page's host does (`document-check.ts`), after the other checks pass: an error fails the build, warnings print. It found the timeline case and a Mermaid example without `alt`. The template's signatures start documented.

**Docs:** `writing-a-pack.md` decision 9, `create-pack.md`, `language-server.md`, the Developer's Guide chapter 14 (*Documentation*) and both diagnostics chapters (W127).

**Follow-ups:** CMD-482, examples rendered in the preview and the Developer Tools (where a tool gets the rendering is a question for you); CMD-483, the built-in components' docs.
