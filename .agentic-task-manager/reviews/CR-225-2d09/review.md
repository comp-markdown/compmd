+++
id = "01a228c7-a4ee-76b4-8024-9548519d2d09"
number = 225
title = "Examples rendered in the preview and the Developer Tools"
status = "approved"
tasks = ["CMD-482"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-29T19:28:22Z
updated = 2026-11-29T19:52:06Z
+++

Examples rendered, as the design (CR-224) says. `cargo make ci` green (306 s: packages 210 s, coverage 54 s at 99.03%, wasm 17 s, doctests 16 s).

- **The option**: `expand::Options::definition_examples`, `definitionExamples` in a request; off by default, so a host's tree is as before.
- **Case 1, the document's own**: `expand.rs` (`definition_examples`) puts each example of a definition or signature fence where it is written, as an example node, `render: "both"`, from the roots `processor/examples.rs` now keeps for signature examples too (keyed by where each value starts). An example's own expansion never lists examples.
- **Case 2, an import's**: `processor/component_examples.rs`, at stage 4b, only with the option: each component the document reaches that another document defines with examples, its examples processed beside that document (a pack's at a place in its pack: `Documented` now has the document's origin and the example's beside it, and reads an imported document from the host as an import does), listed on the root's `componentExamples` by the document's name for it. Their diagnostics aren't reported. An edit of a document that lists them expands it whole.
- **The spec** §12.3, its changelog (Unreleased), the schema, and `expand/definition-examples` (a pack from a stubbed registry, whose `tip`'s example uses its `note`).
- **The tools**: `Editor.open` asks for them, so the preview and the Developer Tools draw a document's examples under their definitions. The Components tab draws each imported component's examples under it (`ComponentExamples.svelte`, on `@compmd/render`'s page); a host-language component there shows its fallback, as the tab runs no component code outside the sandbox. `ToolTree` groups the request's two tool flags (clippy's bool limit).
- No editor plugin or grammar changes: the preview is the server's page.

To check: whether drawing imported examples in the tab without the sandbox is enough for now, or host components there should run in a frame (a follow-up).
