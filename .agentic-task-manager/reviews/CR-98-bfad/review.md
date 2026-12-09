+++
id = "01a20bc8-ea87-73d4-8cad-2510b232bfad"
number = 98
title = "Examples share the document parse cache"
status = "approved"
tasks = ["CMD-286"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T04:20:46Z
updated = 2026-11-24T16:53:18Z
+++

Closes audit B5: examples share the document's parse cache, and an edit processes again only the examples it changed.

- `Examples::of` gives each example's resolve a copy of the processed document's `Parses` instead of an empty one, so what every example imports alike (`@compmd/core`, the ambient packs, a shared file) is parsed once. The cache reuses a parse only while the text it came from is the same, so it can't give an example a stale tree.
- An example keeps its text. After an edit that changes only blocks, `with_examples` passes the examples it had; one whose number and text are the same is taken back to stage 3 (`Examples::take`) instead of being parsed, resolved and validated again, and gets its new place. An edit to the frontmatter, or one that changes which blocks are examples, still processes the whole document, examples included, as before. The document with examples is still loaded and expanded whole after an edit (each example's stage 4 runs again, as now).
- `edit` grew past clippy's 100 lines: the whole-document branch's tail is a function of its own, `replacing_all`.
- Test (`tests/examples.rs`): two examples each importing `./card.comp.md` from a counting `Files`. Processing reads it twice; an edit to a paragraph reads it no more; an edit inside the second example reads it once more. The edited processor's diagnostics and tree equal a fresh processor's of the same text.

To check: I didn't add a test that counts parses of `@compmd/core`. It is built in, never read through `Files`, so a counting `Files` can't see it, and no parse counter is public. The shared `Parses` is what makes it once. I also didn't add a bench.
