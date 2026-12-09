+++
id = "01a2234f-056f-73df-bdb6-f849dc96bdd6"
number = 209
title = "Render: a grid’s named areas reach the page"
status = "approved"
tasks = ["CMD-472"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-28T17:58:31Z
updated = 2026-11-28T18:12:17Z
+++

A grid's `grid-template-areas` never reached the CSS since 0.11.0: `safe()` refuses every value with a quote (CMD-291), and an areas value is quoted rows. Blocks placed by `grid-area` then named no area and were drawn in one cell, over each other, as in the Author's Guide's placing chapter.

## Change

- `areasCss` in `npm-packages/render/src/styles.ts` reads the rows as the processor's `area_rows` does (single or double quotes, each cell a CSS identifier or `.`, every row as long) and writes them again with double quotes of the renderer's own. Anything else gives no declaration, as before.
- That rebuilt value is the one declaration that skips the quote check; every other param is checked as before.
- The renderer's 0.12.0 note says it.

## Tests

- `styles.test.ts`: areas at the base and at `md`, a `.` cell, and hostile or malformed values dropped.
- `test/browser/grid-areas.test.ts` (Chrome and WebKit): the guide's map, plots and notes one under another at 480 px, the notes beside the others at 900 px. It fails in both browsers without the fix.

## To check

- A running dev server keeps its frame bundle until it restarts, so the playground shows the fix after a restart.
