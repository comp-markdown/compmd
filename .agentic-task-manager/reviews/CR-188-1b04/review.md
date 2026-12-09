+++
id = "01a21c1d-f6f7-75a7-a4f1-b0a3666a1b04"
number = 188
title = "Bordered, banded tables in the preview"
status = "approved"
tasks = ["CMD-456"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T08:27:35Z
updated = 2026-11-27T09:33:10Z
+++

Your request (2026-11-27): the preview's default look gives tables borders, a header row of their own, and banded rows.

## What to look at

- **`npm-packages/devtools/preview/public/document.css`**, the stylesheet the preview's page frame links:
  - every cell has a 1px border in `--viz-grid`;
  - the header row is tinted with the first series colour, 12% over the surface, and set in weight 600;
  - even body rows get 4% of the ink over the surface.

  All three are built from the sheet's light and dark tokens, so dark mode follows. A column's alignment stays the renderer's (`compmd-align-*`).
- **The Playground's frame stylesheet**, which this sheet was copied from, isn't changed: say if it should get the same rules.

## Checks

The preview's browser test renders a table in Chrome and WebKit. It checks the borders, three different backgrounds (header, odd row, even row) and a right-aligned column, and saves a screenshot of the table beside the built site, `test/.out/table-<browser>.png`. I looked at both. `pnpm --dir npm-packages/devtools/preview test` 8/8, and its lint. `crates/lsp/preview/` is built at release (ignored), so only the source changes.
