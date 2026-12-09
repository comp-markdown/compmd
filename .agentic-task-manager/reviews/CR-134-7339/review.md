+++
id = "01a2114e-9d8e-7034-8481-0c6d65007339"
number = 134
title = "Each rendered code block, with its language and range"
status = "approved"
tasks = ["CMD-23"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T06:04:54Z
updated = 2026-11-25T16:17:45Z
+++

`Processor::rendered_blocks()` (from the expanded state): each code block a code renderer renders, in written order, with its `language` (the fence's, as written), its renderer (`component`, by the document's name for it) and the `range` of its text, for an editor to hand the requests inside it to the writer's language server (content languages, decision 3; editor support, decision 5).

What to check:
- **Which blocks**: those of the processed document's parse tree, found as `components` finds a renderer's uses (`resolve::code_blocks`): in containers, slots, lists and quotes, and in the bodies of its definitions, which are its text too. So a block in an `if` branch not shown, or in an `each` template, is listed, which the expanded tree wouldn't give. A block is listed whatever its `render` says (`source` too): its text is in the renderer's language either way. A language two renderers render (F023) gives no block.
- **The range** (`crates/processor/src/rendered_blocks.rs`, `text_range`): from the first line after the fence, at the fence's column (so a block in a list or a quote starts past the indentation or the `> `), to the end of its last line; empty at the start of the line after the fence for a block with no text. Lines between keep their prefixes.
- Not in the WebAssembly package yet: the language server is Rust; it can follow when a page needs it.

Checked: the module's tests (language and renderer, ranges in a list and a quote, blocks in a container and a definition's body, an empty block, an ambiguous language), the method's doctest, and `cargo make ci`. The crate's README and the Developer's Guide list the method.
