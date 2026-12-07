---
title: "Data processing with CompMD: expressions, data-table and jq"
date: 2026-12-10
summary: Keep the data in the document and let the page do the sums, the sorting and the queries, while the file stays readable in any Markdown viewer.
tags: [packs, data]
socialImage: { url: "data-processing-with-compmd/social.png", alt: "Data processing with CompMD: a day of earthquakes in a sortable, searchable table, its first ten rows and a button for more." }
---

Often, documents carry some data as well: a club's results, a reading list, what a trip cost and who owes what. In most
writing tools that data is typed into a table by hand, and every total under it is worked out somewhere else and
copied in. When a number changes, the totals are wrong until someone notices.

In CompMD the data lives in the document: in its frontmatter, or in a CSV, JSON or YAML file next to it. The page
works out what you'd otherwise calculate by hand. CompMD's own expressions do the everyday work: totals, lists,
amounts in the reader's currency format. Two packs take it further: `data-table` shows rows as a table the reader
sorts and searches, and `jq` runs real queries over JSON. Let's see each one, with some examples.

## Totals and lists, with expressions

A weekend away with friends: the costs go in the frontmatter, and the page lists them, adds them up and splits them.
`::: each` repeats a line for every cost, `md.sum` adds, and `md.currency` writes an amount the way the document's
language writes money:

````compmd {render=both}
---
people: 4
costs:
  - { item: "Cottage, two nights", amount: 312.00 }
  - { item: "Groceries", amount: 86.50 }
  - { item: "Ferry tickets", amount: 64.00 }
  - { item: "Dinner at the harbour", amount: 141.30 }
---

::: each {in=(md.doc.costs) as=c join=list}
- {{c.item}}: :value[the amount]{of=(md.currency(c.amount, "EUR"))}
::: /each

All in, :value[the total]{of=(md.currency(md.sum(md.doc.costs.map(c, c.amount)), "EUR"))}, or
:value[each one's share]{of=(md.currency(md.sum(md.doc.costs.map(c, c.amount)) / double(md.doc.people), "EUR"))}
each for the {{md.doc.people}} of us.
````

`{{…}}` reads a value; `:value` computes one, and the text in its brackets is what a Markdown viewer shows instead.
Change an amount in the frontmatter and the list, the total and the share all follow.

## A table to sort and search, with data-table

Sometimes all we need is a nice table to show the data in a sortable, searchable way. `data-table` provides just that.

The US Geological Survey publishes every earthquake it records as JSON. I downloaded the earthquakes of 1 January 2014
next to this post, as `earthquakes.json`, the same data as in my [jq post](https://blog.hakanserce.com/post/jq/) from
2017:

```sh
curl -o earthquakes.json 'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=2014-01-01&endtime=2014-01-02'
```

The file holds 325 events, each a `feature` with its `properties` (the magnitude, the place, the time) and its
`geometry` (where it was, and how deep). Here they all are, the expression picking the fields:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/data-table@0"
      names: [data-table]
  data: [{from: ./data-processing-with-compmd/earthquakes.json, as: quakes}]
---

::: data-table {rows=(md.data.quakes.features.map(f, {"place": f.properties.place, "magnitude": f.properties.mag, "depth (km)": f.geometry.coordinates[2], "type": f.properties.type})) columns=["place", "magnitude", "depth (km)", "type"]}
| place | magnitude | depth (km) | type |
| --- | --- | --- | --- |
| 32 km W of Sola, Vanuatu | 6.5 | 187 | earthquake |
| 76 km NNW of Davila, Philippines | 5.1 | 10.07 | earthquake |
| 55 km NW of Abra Pampa, Argentina | 4.9 | 240.69 | earthquake |
::: /data-table
````

Click *magnitude* to see the strongest first, type *Alaska* to see only Alaska's, or *explosion* for the one event of
the day that wasn't an earthquake. The table shows its first ten rows, and the button under it ten more at each click;
`visibleRows` sets how many. On paper every row prints. The table inside the container is
what a reader without the pack sees, GitHub included: here the three strongest, but all the rows or none, as you like.

## Queries, with jq

When the data is nested, or the question is more than a sum, [jq](https://jqlang.org/) is the tool many people
reach for in a terminal. `jq` runs the same jq, compiled to WebAssembly, in the page: write the query in a ` ```jq `
block, give it the data, and the page shows what it outputs. Here are a few queries from my jq post, over the same
earthquakes. First, the day's first earthquake, a few of its `properties`:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/jq@0"
      names: [jq]
  data: [{from: ./data-processing-with-compmd/earthquakes.json, as: quakes}]
---

```jq {input=(md.data.quakes) render=both alt="The first earthquake's magnitude, place, time and title"}
.features[0].properties | {mag, place, time, title}
```
````

`render=both` shows the query and then its output, so the reader sees how the answer was found.

The five strongest earthquakes of the day, by their titles. `raw` writes text without JSON's quotes, as `jq -r` does:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/jq@0"
      names: [jq]
  data: [{from: ./data-processing-with-compmd/earthquakes.json, as: quakes}]
---

```jq {input=(md.data.quakes) raw render=both alt="The titles of the day's five strongest earthquakes"}
.features | sort_by(-.properties.mag) | .[:5][] | .properties.title
```
````

And those stronger than 4.5 as tab-separated values, with a header, ready to paste into a spreadsheet:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/jq@0"
      names: [jq]
  data: [{from: ./data-processing-with-compmd/earthquakes.json, as: quakes}]
---

```jq {input=(md.data.quakes) raw render=both alt="The earthquakes stronger than 4.5, their magnitude and place, as tab-separated values"}
["Magnitude", "Place"], (.features[].properties | select(.mag > 4.5) | [.mag, .place]) | @tsv
```
````

A query jq can't run shows the query, and the host reports what jq said.

## Conclusion

As always, feel free to copy the examples and try them in the [playground](https://compmd.dev/playground/) or in your
favorite editor using CompMD's editor integrations (see the Author's Guide for
[VS Code](https://compmd.dev/guides/authors/writing-in-vs-code/),
[Neovim](https://compmd.dev/guides/authors/writing-in-neovim/),
[Emacs](https://compmd.dev/guides/authors/writing-in-emacs/) and
[Helix](https://compmd.dev/guides/authors/writing-in-helix/)), and let us know what you think: if there's a kind of data you'd like to show that these don't cover,
tell us in the comments below, or in [an issue on GitHub](https://github.com/comp-markdown/compmd/issues).

Tomorrow: CompMD for musicians, with sheet music, chord diagrams and more.

Until next time...

Hakan Serce
