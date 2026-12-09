+++
id = "01a24fae-851b-754c-8483-cba4bfdcc69a"
number = 376
title = "data-table 0.2.0: column rules, the table as wide as its content, every column in sight"
status = "approved"
tasks = ["CMD-620"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T08:46:07Z
updated = 2026-12-07T09:45:04Z
+++

data-table 0.2.0, as agreed in CR-373 (options 3 and 4).

## What changed
- `src/table-css.ts`:
  - Light rules between columns (`th + th`, `td + td`, `border-inline-start`), in the same colour as the row rules; none on the outer edges.
  - The table is `width: auto; max-width: 100%`.
- `src/data-table.ts`: `autoWidth: false`. This was why `type` went missing in the post. Grid.js measured each column's content and set it as the column's `min-width`. In the post's 606 px column the four columns added up to 752 px, so the table scrolled sideways and `type` was out of sight (macOS hides the scrollbar). The first demo table overflowed the same way (741 px). Now the browser's table layout fits the columns and wraps their text.
- `demo.comp.md`: a fourth example, "Records picked from JSON". It is a small GeoJSON file (`data/quakes.json`) mapped to place, magnitude, depth and type, as in the post.
- 0.2.0 in `package.json`, `index.comp.md`, `versions.json` and the README's releases. The README describes the new look. `unreleased.json` is unchanged: 0.1.0 is already in the index.

## Checks
- Unit tests: 6 pass (`autoWidth` is off).
- Page tests: 14 pass in Chrome and WebKit:
  - the JSON table's four headers and its `type` column;
  - a narrow table narrower than half the box;
  - the column rules: 1 px between columns, 0 on the first;
  - at a 600 px window, the reading list and the JSON table fit their box with nothing scrolled out of sight, and the last header visible.
- Lint is clean, and `cargo make pack-versions` passes.

Done once 0.2.0 is on npm and in the pack index. Then the data processing post (CMD-618) can show `type` again.
