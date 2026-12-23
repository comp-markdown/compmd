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
| Idea | Area | Today | Value | Risk | Notes |
| --- | --- | --- | --- | --- | --- |
| Countdown timer | Planning | Covered in days | Medium | Low | An expression counts the days (see the examples). A clock that ticks would be new, and has nothing useful to print. |
| Progress bar or step indicator | Planning | Covered by hand | Medium | Low | A bar is two boxes (see the examples). A small definition with no code would make it one line. |
| Kanban board | Planning | Covered read-only | Medium | Medium | Mermaid draws one. A board the reader drags cards on would be new, saved to a file, in the reader's own documents only. |
| Gantt chart | Planning | Covered | – | – | Mermaid draws it. |
| File tree | Page content | New | Medium | Low | 4 of 11 documentation frameworks ship one. Written as a nested list, which is its fallback. |
| Quote block with attribution | Page content | Covered by hand | Medium | Low | A quote and a link in a box (see the examples). A small definition with no code would make it one block. |
| FAQ accordion | Page content | Covered | – | – | The built-in foldable, one for each question. |
| Comments thread on a section | Page content | Not a component | – | – | Who may comment, and where comments are kept, is the host's. |
| Map with a pin or a route | Page content | New | High | Medium to high | Travel posts and local guides. Map images come from a server, which then sees the reader's address, or from a small file beside the document. |
| Slideshow or carousel | Page content | Extension of gallery | Medium | Low | The gallery shows every image at once. Moving by itself is hard on readers and needs a pause button. |
| Generic video embed | Page content | Extension of embed-page | High | Medium | embed-page shows a provider's player page. A video file of the document's own needs the frames' policy to allow media files, as the audio transcript does. |
| Audio transcript synced to the audio | Page content | New | High | Medium | Podcasts, interviews, language lessons. The frames' policy blocks media files today. |
| 3D model viewer | Page content | New | Low | Medium | A large library, and WebGL in the frames is untested. |
| Food recipe | Page content | Covered by hand | High | Low | An input scales the amounts (see the examples). A component would read a plain ingredient list, and lay out the times and steps. |
| Citations and references | Page content | Covered for one source | High | Medium | A footnote cites a source. A list of the works cited needs a spec change first: no component sees the rest of the document ([the spec review](spec-review-2026-12/opportunities.md), O-1). |
| LaTeX | Page content | Covered for math | Medium | Medium to high | Whole LaTeX documents and TikZ drawings need a TeX engine. Those found are large, and some are GPL or AGPL, which a pack can't use. |
| Image filters | Page content | New | Medium | Low | Greyscale, sepia, blur, contrast. A look the author sets fits a common param better than a component, which is a spec change. |
| Language translator | Page content | New | Medium | High | A component sees only its own content, not the page. Chrome's [built-in translator](https://developer.chrome.com/docs/ai/translator-api) works on desktop only, and a service would be sent the text. |
| Tiered pricing table | Tables and data | Covered | – | – | A grid of boxes (see the examples). |
| Feature comparison table | Tables and data | Covered | – | – | A Markdown table. |
| Editable table or spreadsheet | Tables and data | Extension of data-table | Medium | Medium | It could save to a CSV file, in the reader's own documents only. Formulas would make it far larger. |
| Heatmap | Tables and data | Covered | – | – | The chart pack's heatmap type. |
| Terminal with typed output | Code | New | Low | Low | A code block says the same, and can be copied. |
| Live playground | Code | New | Medium | High | Runs what the reader types. embed-codepen covers the usual case. |
| Diff viewer | Code | New | High | Low | Draws a diff code block side by side or inline. A plain renderer still shows the diff. |
| Code execution sandbox (Python) | Code | New | Medium | High | A whole Python in each frame. Frames have no workers, so an endless loop hangs it. |
| Code tracing | Code | New | Medium | Medium | Safe if the author gives the steps as data. Running the program to get them needs the code execution sandbox. |
| Form (signup) | Input | Not now | – | – | Sending a reader's answers somewhere needs a design of its own. |
| Poll or voting | Input | Not now | – | – | As a form, and it needs a count shared by all readers. |
| Math editor | Input | Covered for showing math | – | – | LaTeX math is in the base syntax. Editing it is an editor's work, not a document's. |
| Handwritten notes | Input | Extension of excalidraw | Medium | Medium | Excalidraw has a freehand pen, and saves in the reader's own documents. Lined paper and a pen's pressure would be new. |
| Chessboard | Learning and play | New | Medium | Low | For few authors, but a strong fit for them, as the music packs are. The libraries' licences are to check: no GPL. |
| Flashcards | Learning and play | New | High | Low | A foldable hides an answer, but doesn't flip, shuffle or go card by card. |
| Multiple choice quiz | Learning and play | Covered by hand | High | Low | Each question needs an input and an expression (see the examples). A component would read a plain list and keep the score. The answers stay readable in the source. |
| Fill-in-the-blank | Learning and play | Covered by hand | High | Low | As the quiz, with a typed answer. |
| Spaced repetition | Learning and play | New | Medium | High | Flashcards that remember what was missed. That needs a memory for each reader, which a website can't keep today. |
| Interactive diagram with labels | Learning and play | New | Medium | Low | An image whose regions show a label. Placing the regions by hand is the hard part for an author. |
| Concept map | Learning and play | New | Low | Medium | Dragging needs another way in for the keyboard, and for paper. |
| Function graph (Desmos) | Learning and play | New | High | Low to medium | [Desmos's terms](https://desmos.com/terms) look personal and non-commercial, and its API needs a key. An open library such as [JSXGraph](https://jsxgraph.uni-bayreuth.de/home/) could draw the graphs instead. |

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
