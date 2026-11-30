---
md:
  import:
    - from: "@comp-markdown/data-table@0"
      names: [data-table]
---

Each example of `data-table` shows its source, then what it draws. The data is in `data/`.

# A reading list

Every field of the rows, sorted by a column's header, searched in the box above.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/data-table@0"
      names: [data-table]
  data:
    - from: ./data/books.csv
      as: books
      schema: {title: string, author: string, year: number, pages: number}
---

::: data-table {rows=(md.data.books)}
| title | author | year |
| --- | --- | --- |
| Klara and the Sun | Kazuo Ishiguro | 2021 |
| Piranesi | Susanna Clarke | 2020 |
::: /data-table
````

# Some columns, no search

`columns` picks the fields and their order; `search=false` leaves out the box.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/data-table@0"
      names: [data-table]
  data:
    - from: ./data/books.csv
      as: books
      schema: {title: string, author: string, year: number, pages: number}
---

::: data-table {rows=(md.data.books) columns=["year", "title"] search=false}
| year | title |
| --- | --- |
| 2021 | Klara and the Sun |
::: /data-table
````

# In the document's language

Numbers are written as the document's language writes them.

````compmd {render=both}
---
md:
  lang: de
  import:
    - from: "@comp-markdown/data-table@0"
      names: [data-table]
  data:
    - from: ./data/books.csv
      as: books
      schema: {title: string, author: string, year: number, pages: number}
---

::: data-table {rows=(md.data.books) columns=["title", "pages"]}
| title | pages |
| --- | --- |
| Station Eleven | 1333 |
::: /data-table
````
