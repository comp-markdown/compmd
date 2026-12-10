---
md:
  import:
    - from: ./dist/music-abc.js
      names: [music-abc]
  export:
    pack: "@comp-markdown/music-abc"
    version: "0.2.0"
    names: [music-abc]
---

# @comp-markdown/music-abc

`music-abc` draws every ` ```music-abc ` block, a tune in ABC notation, of a document that imports it as sheet music, with abcjs 6.7.3; a reader without it sees the ABC. Its play button plays the tune in the page, offline, on a piano the pack ships: nothing is fetched. Written as a leaf, its `code` is a param, for a tune made from data.

The notes and staves take the page's text colour, and the score its box's width. On paper the score prints and its button doesn't. A block abcjs finds no tune in shows its ABC, and the host reports what abcjs found.

```compmd component=music-abc signature
keywords: [sheet music, abc, notation, tune, score, play]
doc: |
  Draws every ` ```music-abc ` block of the document, a tune in ABC notation, as sheet music, with a button that plays it offline; a reader without
  it sees the ABC. Written as a leaf, its `code` is a param, for a tune made from data.
renders: [music-abc]
params:
  play:
    type: boolean
    default: true
    doc: A play button under the score; `play=false` shows the music without one, to read and not to hear.
  cursor:
    type: string?
    doc: The colour of the line that follows the tune as it plays, a CSS colour (`#d1242f`, `rebeccapurple`); a blue without it, or for one the browser can't read.
  highlight:
    type: string?
    doc: The colour of the notes being played, a CSS colour; a blue without it, or for one the browser can't read.
examples:
  - |
    ```music-abc {alt="A scale of C major, up one octave"}
    X:1
    T:C major
    M:4/4
    L:1/4
    K:C
    CDEF|GABc|
    ```
```
