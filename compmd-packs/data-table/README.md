# @comp-markdown/data-table

A [CompMD](https://compmd.dev/) pack with one component, `data-table`: a document's data rows as a table the reader sorts, by clicking a column's header, and searches. It is drawn by [Grid.js](https://gridjs.io/) (MIT), bundled in, in the host's strict sandbox. It is item 14 of [the first components](https://github.com/comp-markdown/compmd/blob/main/docs/first-components.md).

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/data-table@1"
      names: [data-table]
  data:
    - from: ./books.csv
      as: books
      schema: {title: string, author: string, year: number}
---

::: data-table {rows=(md.data.books) columns=["title", "year"]}
| title | year |
| --- | --- |
| Klara and the Sun | 2021 |
| Piranesi | 2020 |
::: /data-table
```

- **It is a container:** its body is the table as Markdown shows it, which a reader without the component sees, and GitHub too. The component draws from `rows`, and doesn't show the body: write in it what a reader without the component should have, all the rows or the first few.
- **`rows`** are the records; **`columns`** names the fields to show, in order, every field of the rows otherwise.
- **`search`** (on unless `search=false`) keeps the rows that have what is typed; **`sort`** (on unless `sort=false`) sorts by a column when its header is clicked, numbers as numbers.
- **`visibleRows`** (10 unless a use says otherwise) is how many rows the table shows when there are more, in the page's own flow, with no scroll box of its own; `visibleRows=0` shows every row. A button under the table shows as many rows more at each click ("Show 10 more rows (total 325)"), and once every row shows, folds them back ("Show fewer rows"). Search and sort cover every row: a search shows its first matches, and the button the next ones. The button's words are English, whatever the document's language.
- **Numbers** are written in the document's language, grouped from five digits: `2021`, `12,500`.
- **Links:** a cell's Markdown links, `[label](destination)`, are links, several to a cell (`[Moorings](lisbon/moorings.comp.md), [Fuel](lisbon/fuel.comp.md)`). It is the one piece of Markdown a cell takes. A relative destination leads where it would from the document (spec §8.6), `#`, `https:`, `http:` and `mailto:` are links too, and a link to any other destination shows as written. The host shows a link's address before it opens. The search and the sort read a cell by its labels, never its destinations.
- **Its look:** as wide as its content, at most the box, its text wrapping when the box is narrow; light rules between rows and between columns, none around. On paper the whole table prints, every row, without the search and the button; it follows the page's colours and type.
- A change of the rows draws the table again, as it starts: unsorted, with an empty search.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/data-table dev     # the test page: demo.comp.md, its data in data/
pnpm --dir compmd-packs/data-table test    # the publish check, the component's tests, and the page in Chrome and WebKit
pnpm --dir compmd-packs/data-table lint    # eslint and the type check
```

## Licence

Apache 2.0. Grid.js and Preact are MIT; their licences are in `dist/LICENSES.md`.

## Releases

The pack has its own version, in `compmd-packs/versions.json`, released with `cargo make release-packs` (`RELEASING.md`).

- **1.0.0:** a cell's Markdown links are links, searched and sorted by their labels. For CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/data-table@1`.
- **0.2.0:** a long table shows its first ten rows (`visibleRows`) and a button for ten more at a time, every row on paper. The table as wide as its content and rules between its columns, so a header stays by its values. A table wider than its box no longer scrolls its last columns out of sight: the columns fit the box, their text wrapping.
- **0.1.0:** the first version.
