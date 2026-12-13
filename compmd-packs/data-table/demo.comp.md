---
md:
  import:
    - from: "@comp-markdown/data-table@1"
      names: [data-table]
---

Each example of `data-table` shows its source, then what it draws. The data is in `data/`.

# A reading list

Every field of the rows, sorted by a column's header, searched in the box above.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/data-table@1"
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
    - from: "@comp-markdown/data-table@1"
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

# The first rows, and more

A table of more than ten rows shows its first ten, with a button under it that shows as many more at each click; `visibleRows` sets how many. The search and the sort cover every row. On paper every row prints. Here, a day of earthquakes as the US Geological Survey recorded them: 325 events.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/data-table@1"
      names: [data-table]
  data:
    - from: ./data/earthquakes.csv
      as: quakes
      schema: {place: string, magnitude: number, depth: number, type: string}
---

::: data-table {rows=(md.data.quakes)}
| place | magnitude | depth | type |
| --- | --- | --- | --- |
| 10km SSW of Idyllwild, CA | 1.29 | 11.008 | earthquake |
| Central Alaska | 1.1 | 14.1 | earthquake |
::: /data-table
````

# In the document's language

Numbers are written as the document's language writes them.

````compmd {render=both}
---
md:
  lang: de
  import:
    - from: "@comp-markdown/data-table@1"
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

# Records picked from JSON

An expression makes the rows: here a field from each earthquake's `properties` and its depth from its `geometry`, in
a GeoJSON file as the US Geological Survey publishes them.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/data-table@1"
      names: [data-table]
  data: [{from: ./data/quakes.json, as: quakes}]
---

::: data-table {rows=(md.data.quakes.features.map(f, {"place": f.properties.place, "magnitude": f.properties.mag, "depth (km)": f.geometry.coordinates[2], "type": f.properties.type})) columns=["place", "magnitude", "depth (km)", "type"]}
| place | magnitude | depth (km) | type |
| --- | --- | --- | --- |
| 32 km W of Sola, Vanuatu | 6.5 | 187 | earthquake |
::: /data-table
````

# Links in cells

A cell's Markdown links, `[label](destination)`, are links, several to a cell. A relative one leads where it would
from the document, and the host shows its address before it opens. The search and the sort read a link by its label.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/data-table@1"
      names: [data-table]
  data:
    - from: ./data/harbour-guides.csv
      as: guides
      schema: {harbour: string, guides: string}
---

::: data-table {rows=(md.data.guides)}
| harbour | guides |
| --- | --- |
| Lisbon | [Moorings](lisbon/moorings.comp.md), [Fuel](lisbon/fuel.comp.md) |
::: /data-table
````
