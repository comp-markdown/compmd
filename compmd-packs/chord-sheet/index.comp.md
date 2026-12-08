---
md:
  import:
    - from: ./dist/chord-sheet.js
      names: [chord-sheet]
  export:
    pack: "@comp-markdown/chord-sheet"
    version: "0.1.1"
    names: [chord-sheet]
---

# @comp-markdown/chord-sheet

`chord-sheet` draws every ` ```chordpro ` block, a song's lyrics in [ChordPro](https://www.chordpro.org/), of a document that imports it as a chord sheet: each chord over the word it is played on, the chorus set off, its title, key and capo above. `transpose` moves every chord and the key, for another voice or a capo; a reader without the pack sees the ChordPro, which reads as a chord sheet too. Written as a leaf, its `code` is a param, for a song made from data.

It reads the ChordPro songs use: `[C]` chords in a line, the title, subtitle, artist, key, capo and tempo, comments, verses, choruses, bridges, tabs and grids, and `{chorus}` to repeat one; a strumming pattern in the pack's own `{x_strum: >D - D U}`, drawn as arrows. Other directives are skipped, as ChordPro's own readers skip what they don't know. A menu above the sheet lets the reader choose the chords: as written, the easy ones (with the capo that makes the most open chords), no capo, or a capo from fret 1 to 7, the song sounding the same. The sheet is in the page's text and colours, and prints as it shows, a line never split across pages. A song with a mistake (a `[` or a `{` not closed, a part ended that isn't open) shows its ChordPro, and the host reports the line.

```compmd component=chord-sheet signature
keywords: [chords, lyrics, chordpro, song, chord sheet, lead sheet, guitar, transpose, capo, strumming, music]
doc: |
  Draws every ` ```chordpro ` block of the document, a song's lyrics in ChordPro, as a chord sheet: each chord over
  the word it is played on, its strumming pattern as arrows, with a menu for the reader to play it with a capo or the
  easy chords. A reader without it sees the ChordPro. Written as a leaf, its `code` is a param, for a
  song made from data.
renders: [chordpro]
params:
  transpose:
    type: number
    default: 0
    doc: |
      Semitones to move every chord and the key, up when positive (`transpose=2` from G is A); notes are spelled with
      flats in a flat key.
examples:
  - |
    ```chordpro {alt="Amazing Grace, first verse, in G: G, C, G, D"}
    {title: Amazing Grace}
    {key: G}
    A[G]mazing [G7]grace, how [C]sweet the [G]sound
    That saved a wretch like [D]me
    ```
```
