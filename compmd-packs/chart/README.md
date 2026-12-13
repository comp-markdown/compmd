# @comp-markdown/chart

A [CompMD](https://compmd.dev/) pack with one component, `chart`: a chart of a document's data rows, bar, line, area, scatter, histogram, heatmap, box, pie or donut. It is drawn as SVG by [Observable Plot](https://observablehq.com/plot/) (ISC), pie and donut by d3-shape, bundled in, in the host's strict sandbox. It is item 10 of [the first components](https://github.com/comp-markdown/compmd/blob/main/docs/first-components.md).

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
  data:
    - from: ./sales.csv
      as: sales
      schema: {month: string, region: string, amount: number}
---

:: chart[Sales by month] {type=bar rows=(md.data.sales) x=month y=amount series=region}
```

| Param | Value |
|---|---|
| `type` | `bar` (the default), `line`, `area`, `scatter`, `histogram`, `heatmap`, `box`, `pie`, `donut`; a bubble chart is `scatter` with `size` |
| `rows` | the records: a data import's rows (`md.data`), or written out as JSON |
| `x`, `y` | the fields along the bottom and up the side; a histogram takes `x` alone, a heatmap `x`, `y` and `value` |
| `series` | a field splitting the rows into series, each its own colour in the legend; a pie's slices |
| `stack` | `grouped`, `stacked` or `normalized`, for bars and areas of several series; `stacked` unless set |
| `size` | a field for each dot's size |
| `value` | a field for a heatmap's cells, or a pie's slices |
| `scale` | a heatmap's colour scale: `linear` (the default), or `log`, which tells a few apart from none: a log-like scale that takes 0 (Plot's symlog), and the cells of 0 left empty |
| `horizontal` | bars and boxes across instead of up |
| `xlabel`, `ylabel` | the axes' titles; the fields' names otherwise |
| `legend` | `auto` (the default) or `none` |
| `description` | a longer text alternative than the label |
| `palette` | a scheme of Observable Plot's for the series and a pie's slices (`observable10` unless set, `tableau10`, `set2`, …), or one CSS colour for a chart without `series` |
| `plain` | Observable Plot's own look: flat, bars as wide as Plot draws them, and one series in the text's colour |

- **In colour, unless `plain`:** a chart without `series` is in the palette's first colour, as a first series is; bars are slimmer than Plot's, with a shine from the top, and bars, lines, dots and slices have a soft shadow.
- **The text in `[…]`** is the chart's title for a screen reader, and what a reader without the component sees.
- **Categories keep the data's order:** months come Jan, Feb, Mar, as the rows give them.
- **Every label is whole:** the left margin is as wide as the longest category down the side, and categories along the bottom too wide for their columns are turned 45°, the bottom margin as tall as they are.
- **Its box** is the column's width and 20rem tall unless a use says otherwise (`height`, `aspect-ratio`); the chart fills it, and draws again when it changes size.
- **On paper** it prints as drawn, and its text follows the page's colours.
- **A use that leaves out a field its kind needs** (a bar chart's `y`) shows its text, and the host reports what is missing.
- **In a plain Markdown reader,** and on GitHub, a chart is its text.

The series param is `series`, and the colours' `palette`, not `color`: `color` is a common param, the box's text colour, which a component never gets.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/chart dev     # the test page: demo.comp.md, each kind as an example, its data in data/
pnpm --dir compmd-packs/chart test    # the publish check, the component's tests, and the page in Chrome and WebKit
pnpm --dir compmd-packs/chart lint    # eslint and the type check
```

## Licence

Apache 2.0. Observable Plot and d3 are ISC; their licences are in `dist/LICENSES.md`.

## Releases

The pack has its own version, in `compmd-packs/versions.json`, released with `cargo make release-packs` (`RELEASING.md`).

- **0.1.0:** the first version.
- **1.0.0:** labels along the bottom too wide for their columns are turned 45° and kept whole, and a heatmap's `scale=log` tells a few apart from none (docs/chart-library.md). For CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/chart@1`.
