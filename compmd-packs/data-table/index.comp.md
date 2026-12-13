---
md:
  import:
    - from: ./dist/data-table.js
      names: [data-table]
  export:
    pack: "@comp-markdown/data-table"
    version: "1.0.0"
    names: [data-table]
---

# @comp-markdown/data-table

`data-table` shows data rows as a table the reader sorts, by clicking a column's header, and searches. It is a container: its body is the table as Markdown shows it, which a reader without the component sees; the component draws from `rows`.

```md
::: data-table {rows=(md.data.books)}
| title | author | year |
| --- | --- | --- |
| Klara and the Sun | Kazuo Ishiguro | 2021 |
::: /data-table
```

`columns` names the fields to show, in order; every field of the rows otherwise. Numbers are written in the document's language, and sort as numbers. A table of more than ten rows shows its first ten, with a button under it that shows ten more at each click, "Show 10 more rows (total 325)", and folds them back once every row shows; `visibleRows` sets how many, `visibleRows=0` shows them all. The search and the sort cover every row. On paper the whole table prints, without the search and the button.

A cell's Markdown links, a label in brackets and its destination in parentheses, are links, several to a cell: a relative one leads where it would from the document, and the search and the sort read a link by its label.

```compmd component=data-table signature
doc: |
  Data rows as a table the reader sorts, by a column's header, and searches. A container: its body is the table as
  Markdown shows it, for a reader without the component; the component draws from `rows`.
params:
  rows:
    type: array
    doc: |
      The records, each a row, such as a CSV file's rows from `md.data`. A cell's Markdown links are links; a relative
      destination is the document's.
  columns:
    type: array?
    doc: The fields to show, in order, as their names; every field of the rows otherwise.
  search:
    type: boolean
    default: true
    doc: A search box above the table, which keeps the rows that have what is typed.
  sort:
    type: boolean
    default: true
    doc: A column's header sorts the rows by it.
  visibleRows:
    type: number
    default: 10
    doc: |
      How many rows the table shows at first, with a button under it that shows as many more at each click, "Show 10 more rows (total 325)",
      and once every row shows, folds them back; every row when it is 0. The search and the sort cover every row. On
      paper every row prints.
slots: [default]
examples:
  - |
    ::: data-table {rows=[{"title": "Klara and the Sun", "year": 2021}, {"title": "Piranesi", "year": 2020}]}
    | title | year |
    | --- | --- |
    | Klara and the Sun | 2021 |
    | Piranesi | 2020 |
    ::: /data-table
```
