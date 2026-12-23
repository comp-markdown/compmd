# Component ideas

**Status: draft (CMD-819, 2026-12-23): every idea marked and ranked; the shortlist is proposed, not chosen yet.** Which components could come after [the first ones](first-components.md): 41 ideas, what CompMD covers of each today, and the few worth a full write-up (CMD-820). The first 32 came from CMD-IN-27; the maintainer added [nine more](#added-by-the-maintainer) on 2026-12-23, not yet ranked with the rest.

## Decisions

1. **The shortlist** *(proposed)*: a quiz with fill-in-the-blank questions, flashcards, a diff viewer, a file tree, an audio and video player with a transcript, and a map.
2. **Value is judged by what people write** in CompMD: posts, newsletters, notes and lessons, as in the first components' decision 1. No usage data was gathered: the values below are a judgement.
3. **An idea already covered gets an example, not a pack.** [What works today](#what-works-today) has them.

Three limits of today decide much of the risk:

- **A strict frame plays no media file.** Its policy has no `media-src`, so an `<audio>` or `<video>` element loads nothing. A file a component reads is also read whole, up to 25 MB ([a component's files](component-files.md), decision 8).
- **What a reader does isn't kept on a website.** A component can save to a file only in the reader's own documents. A reader's own copy, kept in their browser, was left out ([state a component keeps](component-state.md), decision 17).
- **A reader's answers go nowhere.** Sending a form is out of scope there too (its case 9).

## The ranking

*New*: nothing does it. *Extension*: an existing pack or built-in component would grow. *Covered*: it can be written today.

### Worth building

| # | Idea | Mark | Value | Risk | Why |
|---|---|---|---|---|---|
| 1 | Multiple choice quiz, with a score | new | high | low | Works today with inputs, but every question needs an input and an expression. A pack would read a plain list. The answers stay readable in the source. |
| 2 | Fill-in-the-blank | new, part of the quiz | high | low | The same checking and score, with a typed answer. |
| 3 | Flashcards | new | high | low | `foldable` hides an answer, but doesn't flip, shuffle or go card by card. |
| 4 | Diff viewer | new | high | low | A code renderer for `diff` blocks, side by side or inline. A plain renderer still shows the diff. |
| 5 | Audio transcript synced to the audio | new | high | medium | Podcasts, interviews, language lessons. Needs the frames' policy to allow the use's own media file. |
| 6 | Generic video embed | extension | high | medium | `embed-page` shows a provider's player page. A video file of the document's own has nothing: the same policy change as 5, so one player for both. |
| 7 | Map with a pin or a route | new | high | medium to high | Travel posts and local guides. Tiles come from a server, which then sees the reader's address, so a permissive pack; or from a small tile file beside the document. |
| 8 | File tree | new | medium | low | 4 of 11 documentation frameworks ship one. Written as a nested list, which is its fallback. The first components left it out as docs only. |

### Later, if someone asks

| # | Idea | Mark | Value | Risk | Why |
|---|---|---|---|---|---|
| 9 | Interactive diagram with labels | new | medium | low | An image whose regions show a label. Placing the regions by hand is the hard part for an author. |
| 10 | Kanban board | covered, read-only | medium | medium | Mermaid draws one. A board the reader drags cards on would be new, saved to a file, and useful only in the reader's own documents. |
| 11 | Editable table | extension of `data-table` | medium | medium | It could save to a CSV file, in the reader's own documents only. A spreadsheet with formulas is far larger. |
| 12 | Slideshow or carousel | extension of `gallery` | medium | low | `gallery` shows every image at once. Moving by itself is hard on readers and needs a pause button. |
| 13 | Progress bar or step indicator | covered, by hand | medium | low | A bar is two boxes. A small definition with no code would make it one line. |
| 14 | Quote block with attribution | covered, by hand | medium | low | A quote and a link in a box. Also a small definition with no code. |
| 15 | Countdown timer | covered, in days | medium | low | An expression counts the days. A clock that ticks would be new, and prints as nothing useful. |
| 16 | Chessboard | new | medium | low | For few authors, but a strong fit for them, as the music packs are. The libraries' licences are to check: no GPL. |
| 17 | Terminal with typed output | new | low | low | A code block says the same, and can be copied. |
| 18 | Code tracing | new | medium | medium | Safe if the author gives the steps as data. Running the program to get them is 21. |
| 19 | 3D model viewer | new | low | medium | A large library, and WebGL in the frames is untested. |
| 20 | Live playground | new | medium | high | Runs what the reader types. `embed-codepen` covers the usual case. |
| 21 | Code execution sandbox (Python) | new | medium | high | A whole Python in each frame, and with no workers there, an endless loop hangs it. |
| 22 | Spaced repetition | extension of flashcards | medium | high | Needs a memory for each reader, which a website can't keep today. |
| 23 | Concept map | new | low | medium | Dragging needs another way in for the keyboard and for paper. |

### No component needed

| # | Idea | Mark | Why |
|---|---|---|---|
| 24 | Gantt chart | covered | Mermaid draws it. |
| 25 | FAQ accordion | covered | `foldable`, built in. |
| 26 | Heatmap | covered | `chart` with `type=heatmap`. |
| 27 | Tiered pricing table | covered | A `grid` of boxes. |
| 28 | Feature comparison table | covered | A Markdown table. |
| 29 | Math | covered | LaTeX is in the base syntax. Editing it is an editor's work, not a document's. |
| 30 | Comments thread on a section | not a component | Who may comment, and where comments are kept, is the host's. |
| 31 | Form (signup) | not now | Sending answers needs a design of its own. |
| 32 | Poll or voting | not now | As a form, and it needs a count shared by all readers. |

### Added by the maintainer

| # | Idea | Mark | Value | Risk | Why |
|---|---|---|---|---|---|
| 33 | Food recipe | new | high | low | Works today with an input for the servings and an expression on each amount. A pack would read a plain ingredient list, scale it, and lay out the times and steps. |
| 34 | Function graph (Desmos) | new | high | low to medium | Desmos's own calculator needs an API key and its terms allow personal, non-commercial use, so it can't be bundled; a saved graph's page may show with `embed-page`, not tried. An open library is the other way: JSXGraph is MIT or LGPL. |
| 35 | Citations and references | covered for one source, else needs the spec | high | medium | A footnote cites a source today. A numbered list of the works cited needs a component to know the rest of the document, which none does: [the spec review](spec-review-2026-12/opportunities.md)'s O-1, advised for a 1.x version. After that it is a pack. |
| 36 | LaTeX | math covered, the rest new | medium | medium to high | Formulas are in the base syntax. Whole LaTeX documents or TikZ drawings need a TeX engine: the ones found are large, and some are GPL or AGPL, which a pack can't use. `latex.js` is smaller and does no TikZ that we know of; its licence is to check. |
| 37 | Image filters | new | medium | low | Greyscale, sepia, blur, contrast. For a look the author sets, a common param like `object-fit` fits better than a component, and is a spec change. Sliders for the reader would be a pack. |
| 38 | Handwritten notes | extension of `excalidraw` | medium | medium | Excalidraw has a freehand pen, and saves to a file in the reader's own documents. Lined paper and a pen's pressure would be new. |
| 39 | Language translator | new | medium | high | A component sees only its own content, not the page. Chrome's built-in translator works on desktop only, and not in Firefox or Safari; a service would be sent the text. Browsers already translate whole pages. |
| 40 | Header, footer, bookmark *(meaning to settle)* | depends | | | **Header and footer:** at the top and bottom of each printed page, it is the spec's printing, not a component; once in the document, a definition does it. **Bookmark:** a link to a place in the document works with a heading's anchor; a saved web page is `link-card`; the reader's place in a document is the host's to keep. |
| 41 | Templates *(meaning to settle)* | depends | | | A letter or a report whose parts are filled in is a definition with slots, which works today. Starter documents to copy would be a tool or a gallery, not a component. |

Sources, read as search results on 2026-12-23, to confirm before building: [Desmos's terms](https://desmos.com/terms) and [API](https://www.desmos.com/api), [JSXGraph](https://jsxgraph.uni-bayreuth.de/home/), [SwiftLaTeX](https://github.com/SwiftLaTeX/SwiftLaTeX), [TikZJax](https://www.npmjs.com/package/node-tikzjax), [LaTeX.js](https://latex.js.org/), [Chrome's Translator API](https://developer.chrome.com/docs/ai/translator-api).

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
