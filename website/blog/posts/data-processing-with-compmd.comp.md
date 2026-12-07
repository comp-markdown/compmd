---
title: "Data processing with CompMD: expressions, data-table and jq"
date: 2026-12-10
summary: Keep the data in the document and let the page do the sums, the sorting and the queries, while the file stays readable in any Markdown viewer.
tags: [packs, data]
---

Many documents carry a little data: a club's results, a reading list, what a trip cost and who owes what. In most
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

Some data is there to be looked through: the results of a season, a list of books, the members of a club. `data-table`
draws rows as a table whose columns sort when the reader clicks their header, with a search box above it. Here are a
running club's results from its summer races:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/data-table@0"
      names: [data-table]
results:
  - { runner: "Ana Lima", race: "Harbour 5K", minutes: 21.4 }
  - { runner: "Bo Larsen", race: "Harbour 5K", minutes: 24.1 }
  - { runner: "Chidi Obi", race: "Harbour 5K", minutes: 19.8 }
  - { runner: "Ana Lima", race: "Lighthouse 10K", minutes: 45.2 }
  - { runner: "Chidi Obi", race: "Lighthouse 10K", minutes: 41.7 }
  - { runner: "Dana Kim", race: "Lighthouse 10K", minutes: 52.9 }
---

::: data-table {rows=(md.doc.results) columns=["runner", "race", "minutes"]}
| runner | race | minutes |
| --- | --- | --- |
| Ana Lima | Harbour 5K | 21.4 |
| Bo Larsen | Harbour 5K | 24.1 |
| Chidi Obi | Harbour 5K | 19.8 |
::: /data-table
````

Click *minutes* to see who was fastest, or type a name to see one runner's races. The table inside the container is
what a reader without the pack sees, GitHub included: all the rows, or the first few, as you like.

## Queries, with jq

When the data is nested, or the question is more than a sum, [jq](https://jqlang.org/) is the tool many people
reach for in a terminal. `jq` runs the same jq, compiled to WebAssembly, in the page: write the query in a ` ```jq `
block, give it the data, and the page shows what it outputs. Here is a reading list, and the books finished each year:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/jq@0"
      names: [jq]
reading:
  - { title: "Piranesi", author: "Susanna Clarke", finished: 2024 }
  - { title: "Klara and the Sun", author: "Kazuo Ishiguro", finished: 2024 }
  - { title: "The Overstory", author: "Richard Powers", finished: 2025 }
  - { title: "Tomorrow, and Tomorrow, and Tomorrow", author: "Gabrielle Zevin", finished: 2025 }
  - { title: "The Hare with Amber Eyes", author: "Edmund de Waal", finished: 2025 }
---

```jq {input=(md.doc.reading) render=both alt="The books finished each year, by year"}
group_by(.finished) | map({year: .[0].finished, books: map(.title)})
```
````

`render=both` shows the query and then its output, so the reader sees how the answer was found. `raw` writes text
without JSON's quotes, as `jq -r` does. A query jq can't run shows the query, and the host reports what jq said.

## Data from files

The examples above keep their data in the frontmatter, which is right for a few rows. For more, keep the data in a
file next to the document and name it under `md.data`: CSV, JSON and YAML all work, and every example above reads it
the same way, from `md.data.results` instead of `md.doc.results`.

```yaml
md:
  data:
    - from: ./results.csv
      as: results
      schema: { runner: string, race: string, minutes: number }
```

The `schema` says what each column holds, so `minutes` sorts as a number and adds up as one.

## Conclusion

Copy any of the examples above into the [playground](https://compmd.dev/playground/) and change the data: the page
follows as you type. If there's a kind of data you'd like to show that these don't cover, tell me in the comments
below, or in [an issue on GitHub](https://github.com/comp-markdown/compmd/issues).

Tomorrow: CompMD for musicians, with sheet music, chord diagrams and more.

Until next time...

Hakan Serce
