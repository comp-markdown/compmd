---
md:
  import:
    - from: ./dist/word-cloud.js
      names: [word-cloud]
  export:
    pack: "@comp-markdown/word-cloud"
    version: "0.1.0"
    names: [word-cloud]
---

# @comp-markdown/word-cloud

`word-cloud` shows words sized by their weight, from data rows: what readers asked about most, the words of a survey's answers, a newsletter's topics of the year. The heaviest sit in the middle; a word's area grows with its weight.

```md
:: word-cloud[What readers asked about most: tides, then parking] {rows=(md.data.topics) text=topic size=count}
```

`text` and `size` name the fields of a word and its weight (a number, or a number written as text, as a CSV file's are). The text in `[…]` names the drawing for a screen reader, and is what a reader without the component sees: write what the cloud says, or just "Word cloud". About a third of the words stand upright (`turns`: `some`, `none` or `any`), the heaviest always level; `rotate`, a common param, turns the whole box. Its look is the host's theme: the heaviest words in its accent, the rest in the text's colour by weight, in the host's font. The words stay text, so the cloud prints and reads in light and dark. It is as wide as its column unless a use says otherwise, and keeps its shape in a box of another (`object-fit`).

```compmd component=word-cloud signature {width=100%}
doc: |
  Words sized by their weight, from data rows, laid out by d3-cloud and drawn as SVG. Its label names the drawing and
  is its fallback.
params:
  rows:
    type: array
    doc: The words, each a record, such as a CSV file's rows from `md.data`.
  text:
    type: string
    default: text
    doc: The field of a word.
  size:
    type: string
    default: size
    doc: The field of a word's weight, a number; a word of weight 0 is left out.
  turns:
    type: none | some | any
    default: some
    doc: How words turn; `some`, about a third upright, read bottom to top; `none`, all level; `any`, at any angle of a quarter turn either way, in eighths. The heaviest word is always level.
examples:
  - |
    :: word-cloud[Tides, then parking, then the ferry] {rows=[{"text": "tides", "size": 9}, {"text": "parking", "size": 5}, {"text": "ferry", "size": 3}, {"text": "cafés", "size": 2}]}
```
