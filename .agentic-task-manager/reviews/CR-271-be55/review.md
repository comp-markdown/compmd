+++
id = "01a233ae-02ba-70f2-a771-87d0ed32be55"
number = 271
title = "Website: one reading page for every section"
status = "approved"
tasks = ["CMD-520"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T22:16:11Z
updated = 2026-12-01T22:28:08Z
+++

Every section that is read (Spec, the guides, the blog, Components) renders through one page, `website/src/ReadingPage.svelte`, as agreed in CR-263 (c4 to c6).

## What changed

- **`ReadingPage.svelte`:** the header, a status bar, the text column with the contents and *On this page* when a page has them, and the footer. `Spec.svelte`, `Guide.svelte`, `BlogLayout.svelte` and the Components page's `App.svelte` give it their status line, their lists and their text, and lost their own frames.
- **A status bar on every section:** the blog's says what it is and links its feed (its colophon under every page is gone, said once there); the Components page's names the pack index.
- **One column, 48 rem, centred in the window** (`spec.css`): from 1200 px the grid has two margins as wide as each other, the contents in the left one and *On this page* in the right, so the column sits at the same place whichever lists a page has. Between 960 and 1200 px the contents keep a column of their own, as before; below 960 px they fold into the menu, as before.
- **Cards in the column**, two a row, one on a phone, each keeping its size however few (one rule for the shelf and the packs; the `pictured` class is gone).
- **One body size:** `.spec`'s everywhere; the blog's theme lost its own grid.

## Measured (1280 px, the check's desktop)

Every section's title is at the same height and its column at the same place and width, and its text is 16.32 px. Before (1440 px): titles at 141 and 97 px, columns at 370, 208 and 336 px.

## Checks

- `website/scripts/check.ts` gains *the reading pages' places*: the spec, the shelf, a book, a chapter, the blog, a post and Components put their title, text column and text size at the same place, at the desktop and phone widths. **On a phone**, a page with contents has their folded menu above its text, so the check compares the title's place within the column there, not its height on the page.
- `cargo make site` passes (the PDFs included: the print rules still hide the margins' lists); the website's tests pass.
- Screenshots of the spec, the shelf, a chapter, the blog and Components at 1440 px look as described.
