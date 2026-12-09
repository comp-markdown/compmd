+++
id = "01a22d91-7b68-7052-87f2-7b93245253fc"
number = 236
title = "Component: data-table"
status = "approved"
tasks = ["CMD-325"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-30T17:47:18Z
updated = 2026-11-30T20:21:36Z
+++

`@comp-markdown/data-table` 0.1.0, in `compmd-packs/data-table/`, scaffolded with `npm create @compmd/pack`: data rows as a table the reader sorts (a header's click) and searches, drawn by Grid.js 6.2.0 (MIT, with Preact), strict.

**A container, as the calendar** (your decision for it, applied here): the task asked for "the table as Markdown would show it" as the fallback, which a leaf's `[…]` text can't be; so the body is the author's Markdown table, which a reader without the component, and GitHub, see, and the component draws from `rows`. A container takes no `[…]` label, so the table is a plain `<table>` (I had written one for the calendar's design too; fixed there in `6527455`).

**Decided here, for you to confirm** (in `docs/first-components.md`'s list): `rows`, `columns` (the fields, in order; all by default), `search` and `sort` (both on). The pack's own CSS in place of Grid.js's light-only theme, from `currentColor`, adopted with `DrawingSheet`; the search hidden on paper. Numbers in the box's language (CMD-488's `lang`), grouped from five digits (`useGrouping: "min2"`), so years read `2021` and not `2,021`; sorted as numbers. A change of the rows draws the table again from nothing, so a reader's sort and search reset then. The search's placeholder is `⌕`, since the pack can't write "Search" in every language. The component counts itself drawn once its rows are in the box (`busy`), as Grid.js's `ready` didn't fire under happy-dom.

Tests: 5 unit tests (columns, cells, Grid.js's settings, the table and an update) and 10 page tests in Chrome and WebKit (every example's rows and columns, sorting by a header, the search, German numbers, printing without the search, nothing refused). Lint clean. The pack needs its npm placeholder before its first release.
