---
md:
  import:
    - from: "@comp-markdown/word-cloud@0"
      names: [word-cloud]
---

Each example of `word-cloud` shows its source, then what it draws. The words are in `data/questions.csv`.

# What readers asked about

A CSV file's rows, its fields named in the use. The text in `[…]` says what the cloud shows.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/word-cloud@0"
      names: [word-cloud]
  data:
    - from: ./data/questions.csv
      as: questions
---

:: word-cloud[What readers asked about most: tides, then parking and ferry times] {rows=(md.data.questions) text=topic size=count}
````

# A few words, in a smaller box

Words written in the use, as `text` and `size`, the fields' own names; a box half the column wide.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/word-cloud@0"
      names: [word-cloud]
---

:: word-cloud[Word cloud] {rows=[{"text": "harbour", "size": 8}, {"text": "tide", "size": 5}, {"text": "boats", "size": 4}, {"text": "gulls", "size": 2}, {"text": "fog", "size": 1}] width=50%}
````

# In another font

A cloud is drawn in its box's font: the host's, unless a use sets `font-family`. `heading` is the host's font for headings and `mono` its font for code; the host styles in the bar above show each host's.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/word-cloud@0"
      names: [word-cloud]
---

::: grid {min=16rem gap=m}

:: word-cloud[Harbour words, in the heading font] {rows=[{"text": "harbour", "size": 8}, {"text": "tide", "size": 5}, {"text": "boats", "size": 4}, {"text": "gulls", "size": 2}, {"text": "fog", "size": 1}] font-family=heading}

:: word-cloud[Harbour words, in the code font] {rows=[{"text": "harbour", "size": 8}, {"text": "tide", "size": 5}, {"text": "boats", "size": 4}, {"text": "gulls", "size": 2}, {"text": "fog", "size": 1}] font-family=mono}

::: /grid
````
