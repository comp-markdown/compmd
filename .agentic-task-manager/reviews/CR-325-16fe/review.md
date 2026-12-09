+++
id = "01a24548-dd48-733e-8b5a-0fbd1cc216fe"
number = 325
title = "A component’s parent, category and keywords in its signature"
status = "approved"
tasks = ["CMD-533"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-05T08:18:52Z
updated = 2026-12-05T08:19:03Z
+++

A signature's `parent`, `category` and `keywords`, as decided in CR-286.

**The spec's wording, for your review** (`spec/compmd-spec-v1.md`):
- §7.3 has a new *How tools list it* bullet. A component with a `parent` gets no list entry of its own: its parent's names it, and an editor offers it only inside the parent. A use outside a use of its parent, at any depth, in the document's body, is W129; a use in a definition's body is checked where the definition is used.
- `category` is a label, as a pack's is (the companion, section 2). `keywords` are for search only.
- A wrong kind of value is W127, with the W127 row widened to cover it.
- §10.2 gains W129; §12.1 writes the three keys.
- Changelog under `### Unreleased`, with conformance cases `definitions/listed-signature`, `validate/signature-parent-W129` and `validate/signature-listing-W127`.

**One choice to check:** "inside its parent" means at any depth, not as a direct child. `event` sits in `each` inside `timeline` in the timeline demo, and a direct-child rule would flag it.

**The processor:**
- `parse/documentation.rs` reads the three keys into the signature's boxed `Documentation`. A `category` must be a label (lowercase words joined by `-`, at most 32 characters).
- `validate/body.rs` tracks the components open around each use, by their defined names, and reports W129. Definitions' bodies are skipped.
- `Signature::from_json` reads the keys back.

**The language server:** component completion (`hints.rs`) offers a component with a parent only inside a use of it. It finds the containers holding the caret by the tree's nesting, not their spans, because a container being written has no closer yet. Keywords are shown nowhere.

**The built-ins** give the keys in `core.comp.md` and `basics.comp.md` (`tab`'s parent is `tabs`). The index's `builtins/*/components.json` is removed, along with the builder's merge of it (submodule commit a8299fe). The builder depends on the published processor, so the built-ins' entries carry the keys from the next processor release.

**The client** (`@compmd/registry` `cardsOf`) reads the keys from a component's signature. It falls back to the entry component's own keys, which the built-ins' 0.15.0 entries have, since entries never change.

**Our packs:**
- timeline 0.3.1: `event`'s parent is `timeline`, plus `timeline`'s keywords.
- mermaid 0.4.1 and wireframe 0.4.1: keywords, `design` among them.

**Docs:** both guides' diagnostics chapters and their test.

**Tests:** the processor (all pass, the conformance cases with them), the language server (455), the guides (295), the registry (113), the builder (22), and the three packs. `cargo make ci` is running.
