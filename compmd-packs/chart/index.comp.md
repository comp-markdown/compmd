---
md:
  import:
    - from: ./dist/chart.js
      names: [chart]
  export:
    pack: "@comp-markdown/chart"
    version: "0.3.0"
    names: [chart]
---

# @comp-markdown/chart

`chart` draws a chart of a document's data rows: bar, line, area, scatter, histogram, heatmap, box, pie or donut, with Observable Plot.

```md
:: chart[Sales by month] {type=bar rows=(md.data.sales) x=month y=amount series=region}
```

`rows` are the records, from a data import (`md.data`) or written out; `x`, `y`, `series`, `size` and `value` name their fields. The text in `[…]` is the chart's title for a screen reader, and what a reader without the component sees.

The chart fills its box: the column's width, 20rem tall unless a use says otherwise (`height`, `aspect-ratio`). It prints as drawn, and its text follows the page's colours.

Its marks are in colour, a series' or the palette's first, with a shine and a soft shadow; `palette` picks other colours, and `plain` gives Observable Plot's own flat look.

```compmd component=chart signature {height=20rem}
doc: |
  A chart of data rows, drawn as SVG: `bar`, `line`, `area`, `scatter`, `histogram`, `heatmap`, `box`, `pie` or
  `donut`. `x`, `y`, `series`, `size` and `value` name fields of the rows. It fills its box, 20rem tall unless a use
  says otherwise. The text in `[…]` is its title for a screen reader, and what a reader without it sees.
params:
  type:
    type: bar | line | area | scatter | histogram | heatmap | box | pie | donut
    default: bar
    doc: The kind of chart. A bubble chart is `scatter` with `size`.
  rows:
    type: array
    doc: The records, each a row of the chart's data, such as a CSV file's rows from `md.data`.
  x:
    type: string?
    doc: The field along the bottom; a histogram counts its values, a pie's slices are its categories without `series`.
  y:
    type: string?
    doc: The field up the side; a box chart's values, a pie's amounts without `value`.
  series:
    type: string?
    doc: A field that splits the rows into series, each its own colour in the legend; a pie's slices.
  stack:
    type: grouped | stacked | normalized?
    doc: How bars and areas of several series are drawn, when `series` splits them; `stacked` unless set.
  size:
    type: string?
    doc: A field for each dot's size, which makes a scatter chart a bubble chart.
  value:
    type: string?
    doc: A field for a heatmap's cells, or a pie's slices.
  scale:
    type: linear | log
    default: linear
    doc: >-
      A heatmap's colour scale. `log` tells a few apart from none where most cells are small: a log-like scale that
      takes 0 (Plot's symlog), and the cells of 0 left empty.
  horizontal:
    type: boolean
    default: false
    doc: Bars and boxes across instead of up.
  xlabel:
    type: string?
    doc: The title of `x`'s axis; the field's name otherwise.
  ylabel:
    type: string?
    doc: The title of `y`'s axis; the field's name otherwise.
  legend:
    type: auto | none
    default: auto
    doc: '`auto` shows a legend when the chart has `series` (or a heatmap''s `value`); `none` shows none.'
  description:
    type: string?
    doc: A longer text alternative than the label, for a screen reader.
  palette:
    type: string?
    doc: >-
      The colours: a scheme of Observable Plot's for the series and a pie's slices (`observable10` unless set,
      `tableau10`, `set2`, `pastel1`, …), or one CSS colour for a chart without `series` (`palette=tomato`).
  plain:
    type: boolean
    default: false
    doc: >-
      Plot's own look: flat, without the shine and the shadow, bars as wide as Plot draws them, and a chart without
      `series` in the text's colour unless `palette` gives one.
examples:
  - |
    :: chart[Books read by month] {type=bar x=month y=books rows=[{"month": "Jan", "books": 3}, {"month": "Feb", "books": 5}, {"month": "Mar", "books": 2}]}
  - |
    :: chart[Visitors by week] {type=line x=week y=visitors series=site rows=[{"week": 1, "visitors": 120, "site": "blog"}, {"week": 2, "visitors": 180, "site": "blog"}, {"week": 1, "visitors": 60, "site": "docs"}, {"week": 2, "visitors": 95, "site": "docs"}]}
```
