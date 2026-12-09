+++
id = "01a228f6-f8bc-7157-8164-2c1edbbe59f5"
number = 226
title = "The built-ins documented; the examples option split in two"
status = "approved"
tasks = ["CMD-483"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-29T20:20:03Z
updated = 2026-11-29T20:46:17Z
+++

The built-ins documented, and the examples option split in two so an edit doesn't pay for them (settled in the conversation, 2026-11-29).

- **The split**: `definitionExamples` (`expand::Options::definition_examples`) now gives only the document's own examples, in place; the new `componentExamples` (`component_examples`) gives the root's `componentExamples`. The Developer Tools' editor and the preview set the first; only the components view, in its own processing while it is shown, sets the second. Before, the editor's one option made every edit process every imported component's examples and expand the whole document (`processor/edit.rs`); a test checks an edit with `definitionExamples` replaces only the edited block.
- **The spec**: §12.3's bullet as two, one per option, `@compmd/core` named among the documents a used component comes from; the changelog's Unreleased entry; §9 says its quote of `core.comp.md` leaves the docs out. Conformance: `expand/definition-examples` (its own examples only now) and `expand/component-examples` (new); the README names both keys.
- **`@compmd/core`** (`crates/processor/src/core.comp.md`): each of the 12 built-ins has a `doc`, a `doc` on every param (now in the long form) and every slot, and an example. `resolve/core_documented.rs` checks every built-in has them and every example processes without diagnostics.
- **Tests that assumed undocumented built-ins**: the hint's, completion's and signature help's now expect `box`'s doc, and check an undocumented local component for the empty case; `vocabulary.rs` compares spec §9's `box` with core's as declared (names, types, `?`, default values), not as text, since core's params are now in the long form.
- **The Developer Tools**: the components view asks for `componentExamples`, so the Components tab shows `box`'s, `grid`'s, … examples under them, as a pack's.
- **The docs**: the design (decisions 1 to 5), the Developer's Guide's chapter 14.

To check: the built-ins' wording, as hovers will show it.

Found on the way, not changed: a signature fence whose YAML doesn't parse (here, `` `:: #else` `` unquoted, which YAML reads as a comment) leaves the component with no signature, and parsing reports nothing; the spec names no diagnostic for it (§7.3, §10.2). A follow-up task, if you want one.
