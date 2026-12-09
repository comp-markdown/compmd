+++
id = "01a22d94-0d90-744d-bfbd-a0de4b30732f"
number = 237
title = "A block whose view is gone is not highlighted"
status = "approved"
tasks = ["CMD-489"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-30T17:50:07Z
updated = 2026-11-30T20:22:22Z
+++

From IN-8: a code block whose view is destroyed while it is being highlighted no longer loads into tokenizing and drawing.

- **The cause:** the queue takes the block it works on out of `#waiting` before it runs, so `dropHighlight` found nothing to drop: the highlighter went on, loaded the grammar, tokenized, and only the drawing was skipped, and only when the block was asked for again.
- **`@compmd/render`:** the queue keeps the block it works on (`#current`); dropping it aborts a signal. A block out of its document is never asked for, and tokens that come for a block dropped or out of its document are never drawn. `CodeHighlighter` takes that signal as an optional third argument, documented: a highlighter that loads before it tokenizes may stop then. Not breaking: a highlighter that ignores it works as before.
- **`@compmd/sandbox`:** `highlightWith` (Shiki) checks the signal once Shiki and the grammar have loaded, and tokenizes nothing for a block gone meanwhile (the grammar stays loaded for the next); `framesHighlight` passes it on. A frame's requests cross the protocol without one: a frame that goes takes its blocks with it.
- **The README:** `view.settled()` covers the highlighting, which `rendered` doesn't (it comes before any block has its tokens); and what a destroyed view no longer does.

Tests: a page destroyed while its first block's grammar loads (the highlighter is told, nothing is drawn, the blocks waiting are never asked for), a block removed before its turn (never asked for), and `highlightWith` with a gone block (the grammar loads, nothing is tokenized, the next block is). Render 576, the sandbox's highlighting 15; lint clean.
