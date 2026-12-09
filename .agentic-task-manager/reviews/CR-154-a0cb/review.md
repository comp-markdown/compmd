+++
id = "01a214f5-7c2e-779c-afcc-42f49915a0cb"
number = 154
title = "The language server’s document symbols, folding and compmd/blocks"
status = "approved"
tasks = ["CMD-419"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T23:06:02Z
updated = 2026-11-25T23:21:17Z
+++

Blocks, document symbols and folding: task 7 of [the language server's design](docs/language-server.md#blocks-symbols-folding).

## What to check

- **`textDocument/documentSymbol`** (`features/symbols.rs`): headings, containers (their named slots as `#name` symbols), leaves, definitions (a `compmd` one holds its body's symbols) and signature fences; a heading holds what follows it up to the next heading of its level or above, and its range runs to the last it holds. Lists, quotes and paragraphs are looked through. Kinds: a heading `String`, a container or a leaf `Object`, a slot `Field`, a definition `Class`, a signature `Interface`.
- **`textDocument/foldingRange`** (`features/folding.rs`): the frontmatter, each container from its opener to its closer, definition and signature fences, and every fenced code block (the rendered ones among them), in source order; one-line nodes don't fold.
- **`compmd/blocks`** (`features/blocks.rs`): `processor.rendered_blocks()` as `{language, component, range}`, the server's capabilities saying `experimental.compmdBlocks`.
- `DocumentRequest::read` reads the three by `OfDocument` (`textDocument` alone); `Encoding::span` converts a tree position.

## A gap to decide

The design has `compmd/blocks` give the language's other names too (`aliases`, `languageId`, `extensions`), from a pack's `compmd.languages` ([content languages](docs/content-languages.md), decisions 2 and 3). Nothing reads `compmd.languages` yet, and no task builds it (the design's "the pack's manifest and check" part): should it be a task, and does `compmd/blocks` gain the names with it?
