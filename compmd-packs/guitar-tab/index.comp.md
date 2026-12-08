---
md:
  import:
    - from: ./dist/guitar-tab.js
      names: [guitar-tab]
  export:
    pack: "@comp-markdown/guitar-tab"
    version: "0.1.1"
    names: [guitar-tab, alphatex]
---

# @comp-markdown/guitar-tab

`guitar-tab` draws a guitar tab or a score from a Guitar Pro file (`.gp3` to `.gp`, versions 3 to 8) or a MusicXML file in the document's folder, with alphaTab 1.9.0. `alphatex` draws every ` ```alphatex ` block of a document that imports it, a tab written in alphaTex; a reader without the pack sees the alphaTex. Both draw only: nothing plays yet.

The notes take the page's text colour, and the score its box's width, laid out again when the width changes. The music font comes with the pack, so nothing is fetched. A file alphaTab can't read, or alphaTex with a mistake, shows the fallback, and the host reports what alphaTab said.

```compmd component=guitar-tab signature
keywords: [guitar, tab, tablature, score, sheet music, guitar pro, musicxml]
doc: |
  A guitar tab or a score from a Guitar Pro file (versions 3 to 8) or a MusicXML file, drawn with alphaTab. Its fallback
  should say what the piece is, for a reader without the pack.
params:
  src:
    type: file?
    accept: [.gp, .gp3, .gp4, .gp5, .gpx, .musicxml, .xml, application/vnd.recordare.musicxml+xml]
    doc: The file, in the document's folder.
  tex:
    type: string?
    doc: The tab in alphaTex, which `alphatex` gives; write a ` ```alphatex ` block instead.
examples:
  - |
    :: guitar-tab[Greensleeves, the first phrase] {src=./songs/greensleeves.gp}
```

```compmd component=alphatex
keywords: [guitar, tab, tablature, alphatex, score]
doc: |
  Draws every ` ```alphatex ` block of the document, a tab written in alphaTex, with alphaTab; a reader without it sees
  the alphaTex.
renders: [alphatex]
examples:
  - |
    ```alphatex {alt="An open E minor chord, then the open strings"}
    \title "Warm-up"
    .
    (0.6 2.5 2.4 0.3 0.2 0.1).4 0.6.8 0.5 0.4 0.3 0.2 0.1 |
    ```
---
:: guitar-tab[{{md.fallback}}] {tex=(code)}
```
