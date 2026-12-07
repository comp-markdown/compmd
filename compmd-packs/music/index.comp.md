---
md:
  import:
    - from: ./dist/music.js
      names: [music]
  export:
    pack: "@comp-markdown/music"
    version: "0.1.0"
    names: [music]
---

# @comp-markdown/music

`music` draws every ` ```abc ` block of a document that imports it as sheet music, with abcjs 6.7.3; a reader without it sees the ABC. Its play button plays the tune in the page, offline, on a piano the pack ships: nothing is fetched. Written as a leaf, its `code` is a param, for a tune made from data.

The notes and staves take the page's text colour, and the score its box's width. On paper the score prints and its button doesn't. A block abcjs finds no tune in shows its ABC, and the host reports what abcjs found.

```compmd component=music signature
keywords: [sheet music, abc, notation, tune, score, play]
doc: |
  Draws every ` ```abc ` block of the document as sheet music, with a button that plays it offline; a reader without
  it sees the ABC. Written as a leaf, its `code` is a param, for a tune made from data.
renders: [abc]
examples:
  - |
    ```abc {alt="A scale of C major, up one octave"}
    X:1
    T:C major
    M:4/4
    L:1/4
    K:C
    CDEF|GABc|
    ```
```
