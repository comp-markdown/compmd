+++
id = "01a21528-414e-75ac-bf02-3816c80f35d4"
number = 158
title = "The renderer marks each block with the line it starts on"
status = "approved"
tasks = ["CMD-424"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-26T00:01:29Z
updated = 2026-11-26T00:04:27Z
+++

Part 1 of the browser preview (CMD-30; [editor support](docs/editor-support.md), decision 8): each top-level element the renderer draws carries `data-line`, the line its block starts on in the current text.

## What to check

- **`block-lines.ts`** (`markBlockLines`): it marks each element that is a child of the page's root. It uses the range the page already keeps for what it drew (`placedOf`). When DOM was drawn for several nodes, the outermost node's range wins, so a definition's use carries the use's line, not the line of the definition's body.
- **`blocks.ts`**: blocks are marked where their code lines are numbered, after the views are placed. Only blocks drawn again, or moved by a change before them, are marked, so a kept block costs nothing. A moved block keeps its element and gets its new line.
- **Tests** (`block-lines.test.ts`): blocks, a container (what its slot holds isn't marked), a definition's use, an example, a block moved by a splice, a tree without origins. In `page.test.ts`, the splice tests compare against a fresh render of the same tree, now with origins, so the comparison includes the lines.

## Worth a look

- The task asked for browser tests. This package runs DOM-only tests in happy-dom, as `code-lines.test.ts` does, and keeps its Chrome and WebKit runs for layout. `data-line` is DOM only, so these are unit tests.
- An element made from raw HTML that pairs across blocks (`<details>` … `</details>`) carries no line: it belongs to no one block.
