# @comp-markdown/word-cloud

A [CompMD](https://compmd.dev/) pack with one component, `word-cloud`: words sized by their weight, from data rows, laid out by [d3-cloud](https://github.com/jasondavies/d3-cloud) (BSD-3-Clause, bundled in) and drawn as SVG. It runs in the host's strict sandbox. It is item 10b of [the first components](https://github.com/comp-markdown/compmd/blob/main/docs/first-components.md).

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/word-cloud@1"
      names: [word-cloud]
  data:
    - from: ./questions.csv
      as: questions
---

:: word-cloud[What readers asked about most: tides, then parking] {rows=(md.data.questions) text=topic size=count}
```

- **`rows`** are the words, a row each. **`text`** and **`size`** name the fields of a word and its weight; each is its own name by default (`text`, `size`). A weight is a number, or a number written as text, as a CSV file's are; a word of weight 0 is left out.
- **A word's area grows with its weight**, the heaviest placed first, nearest the middle. The same words give the same cloud each time.
- **`turns`**: `some`, the default, about a third of the words upright, read bottom to top; `none`, all level; `any`, at any angle of a quarter turn either way, in eighths. The heaviest word is always level. (`rotate`, a common param, turns the whole box.)
- **Its look is the host's theme:** the heaviest words in the accent (`--compmd-accent`, the spec's default where the host sets none), the rest in the text's colour, fainter as they are lighter.
- **Its font is its box's:** the host's, unless the use sets one: `font-family=heading` or `mono` for the host's fonts for headings and code, or a font the document declares (`md.fonts`). The words are measured in it once it has loaded.
- **The text in `[…]`** names the drawing for a screen reader, and is what a reader without the component sees: write what the cloud says, or just "Word cloud".
- **The words stay text**, the heavier ones bolder: the cloud reads in light and dark, and prints as drawn.
- **Its box** is the column's width unless a use says otherwise (`width`, `height`, `aspect-ratio`); `object-fit` says how the cloud sits in a box of another shape.
- **A weight that isn't a number**, or is below 0, fails the use with which row, and the text in `[…]` shows.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/word-cloud dev     # the test page: demo.comp.md, its words in data/
pnpm --dir compmd-packs/word-cloud test    # the publish check, the component's tests, and the page in Chrome and WebKit
pnpm --dir compmd-packs/word-cloud lint    # eslint and the type check
```

## Licence

Apache 2.0. d3-cloud is BSD-3-Clause, by Jason Davies; its licence is in `dist/LICENSES.md`.

## Releases

The pack has its own version, in `compmd-packs/versions.json`, released with `cargo make release-packs` (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/word-cloud@1`.
- **0.1.0:** the first version.
