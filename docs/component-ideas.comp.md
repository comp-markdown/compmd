---
md:
  import:
    - from: "@comp-markdown/data-table@1"
      names: [data-table]
  data:
    - from: ./component-ideas.csv
      as: ideas
---

# Component ideas

**Status: a list to choose from (CMD-819, 2026-12-23).** Ideas for components after [the first ones](first-components.md), and what CompMD covers of each today. No shortlist is made from it, at the maintainer's word. 32 ideas came from CMD-IN-27 and seven from the maintainer, who left out two more: headers, footers and bookmarks, and templates.

::: data-table {rows=(md.data.ideas) visibleRows=0}
The table needs the `data-table` component. Its rows are in [component-ideas.csv](component-ideas.csv).
::: /data-table

- **Today** says what there is now. *New*: nothing does it. *Extension*: an existing component would grow. *Covered*: it can be written today, by hand or in part where the table says so.
- **Value and risk** are a judgement, by what people write in CompMD: posts, newsletters, notes and lessons. No usage data was gathered. A dash is an idea that needs no component, or can't be one for now.
- **What the notes say of Desmos, JSXGraph, TeX engines and Chrome's translator** comes from search results of 2026-12-23, to confirm before building.

## What limits a component today

- **A strict frame plays no media file.** Its policy has no `media-src`, so an `<audio>` or `<video>` element loads nothing. A file a component reads is also read whole, up to 25 MB ([a component's files](component-files.md), decision 8).
- **What a reader does isn't kept on a website.** A component can save to a file only in the reader's own documents. A reader's own copy, kept in their browser, was left out ([state a component keeps](component-state.md), decision 17).
- **A reader's answers go nowhere.** Sending a form is out of scope there too (its case 9).

## What works today

Checked on 2026-12-23: every example but the two Mermaid ones was run through the processor, with no diagnostics. Those two were read by Mermaid 13.0.0's parser.

**A countdown in days**, with `launch: "2027-03-01"` in the frontmatter:

```md
:value[68 days]{of=(string(md.daysBetween(md.today(), md.doc.launch)) + " days")} until the launch.
```

**A progress bar**, with `done: 6` and `total: 10`:

```md
::: box {background=subtle border-radius=full}
::: box {width=(string(md.doc.done * 100 / md.doc.total) + "%") background=accent border-radius=full padding-inline=s}
{{md.doc.done}} of {{md.doc.total}}
::: /box
::: /box
```

**A quote with its source:**

```md
::: box {border-inline-start=strong padding-inline-start=m}
> A garden is never finished.

[Ada Moss, *The Long Bed*](https://example.org/the-long-bed)
::: /box
```

**A question of an FAQ:**

```md
::: foldable {summary="When can I plant?"}
From the middle of May.
::: /foldable
```

**Price tiers**, with `plans` a list in the frontmatter:

```md
::: grid {min=14rem gap=m}
::: each {in=(md.doc.plans) as=plan}
::: box {border=subtle border-radius=m padding=m}
### {{plan.name}}

**{{plan.price}} €** a month
::: /box
::: /each
::: /grid
```

**A quiz question**, with the input `capital: Pick one | Lyon | Paris | Nice = "Pick one"`. A second question and a score work the same way, and so does a typed answer, with `text-input`:

```md
What is the capital of France?

:: select-input[Your answer: Pick one] {bind=capital}

::: if {when=(md.input.capital == "Paris")}
Right.
::: /if
```

**A recipe's ingredients for any number of servings**, with the input `servings: number = 4` and `ingredients` a list in the frontmatter:

```md
:: number-input[Servings: 4] {bind=servings}

::: each {in=(md.doc.ingredients) as=i join=list}
- :value[250]{of=(md.number(i.amount * md.input.servings / 4, 0))} {{i.unit}} {{i.name}}
::: /each
```

**A cited source:**

```md
The beds were dug twice.[^moss]

[^moss]: Ada Moss, [*The Long Bed*](https://example.org/the-long-bed), 2019.
```

**A Gantt chart and a kanban board**, with the Mermaid pack:

````md
```mermaid {alt="Dig the beds, then plant"}
gantt
  dateFormat YYYY-MM-DD
  section Beds
  Dig :dig, 2027-03-01, 5d
  Plant :plant, after dig, 3d
```

```mermaid {alt="Order seeds is to do, digging is under way"}
kanban
  todo[To do]
    seeds[Order seeds]
  doing[Doing]
    dig[Dig the beds]
```
````

For a heatmap, see the [`chart` pack](../compmd-packs/chart/README.md).
