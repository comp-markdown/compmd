---
md:
  import:
    - from: ./dist/guitar-tab.js
      names: [guitar-tab]
  export:
    pack: "@comp-markdown/guitar-tab"
    version: "0.3.0"
    names: [guitar-tab, alphatex]
---

# @comp-markdown/guitar-tab

`guitar-tab` draws a guitar tab or a score from a Guitar Pro file (`.gp3` to `.gp`, versions 3 to 8) or a MusicXML file in the document's folder, with alphaTab 1.9.0. `alphatex` draws every ` ```alphatex ` block of a document that imports it, a tab written in alphaTex; a reader without the pack sees the alphaTex. Its play button plays the score in the page, offline, with alphaTab's player on the SoundFont of `@comp-markdown/guitar-player`, a cursor following the beat and the notes playing marked. The score plays on its file's own instruments, or on the piano or the guitar its `sound` param chooses, at its own tempo, or 100 beats a minute without one.

The notes take the page's text colour, and the score its box's width, laid out again when the width changes. On paper the score prints and its button and cursor don't. The music font and the sounds come with the packs, so nothing is fetched. A file alphaTab can't read, or alphaTex with a mistake, shows the fallback, and the host reports what alphaTab said.

```compmd component=guitar-tab signature
keywords: [guitar, tab, tablature, score, sheet music, guitar pro, musicxml]
doc: |
  A guitar tab or a score from a Guitar Pro file (versions 3 to 8) or a MusicXML file, drawn with alphaTab, with a
  button that plays it offline. Its fallback should say what the piece is, for a reader without the pack.
params:
  src:
    type: file?
    accept: [.gp, .gp3, .gp4, .gp5, .gpx, .musicxml, .xml, application/vnd.recordare.musicxml+xml]
    doc: The file, in the document's folder.
  tex:
    type: string?
    doc: The tab in alphaTex, which `alphatex` gives; write a ` ```alphatex ` block instead.
  play:
    type: boolean
    default: true
    doc: A play button under the score; `play=false` shows the music without one, to read and not to hear.
  sound:
    type: piano | guitar?
    doc: The instrument every track plays on, the drums aside; the file's own without it.
  cursor:
    type: string?
    doc: The colour of the line that follows the score as it plays, a CSS colour (`#d1242f`, `rebeccapurple`); a blue without it, or for one the browser can't read.
  highlight:
    type: string?
    doc: The colour of the notes being played, a CSS colour; a blue without it, or for one the browser can't read.
examples:
  - |
    :: guitar-tab[Greensleeves, the first phrase] {src=./songs/greensleeves.gp}
```

```compmd component=alphatex
keywords: [guitar, tab, tablature, alphatex, score]
doc: |
  Draws every ` ```alphatex ` block of the document, a tab written in alphaTex, with alphaTab; a reader without it sees
  the alphaTex. Its play button plays the tab offline.
renders: [alphatex]
params:
  play:
    type: boolean
    default: true
    doc: A play button under the tab; `play=false` shows it without one.
  sound:
    type: piano | guitar?
    doc: The instrument the tab plays on; alphaTex's own (`\instrument`) without it.
  cursor:
    type: string?
    doc: The colour of the line that follows the tab as it plays, a CSS colour; a blue without it.
  highlight:
    type: string?
    doc: The colour of the notes being played, a CSS colour; a blue without it.
examples:
  - |
    ```alphatex {alt="An open E minor chord, then the open strings"}
    \title "Warm-up"
    .
    (0.6 2.5 2.4 0.3 0.2 0.1).4 0.6.8 0.5 0.4 0.3 0.2 0.1 |
    ```
---
:: guitar-tab[{{md.fallback}}] {tex=(code) play=(play) sound=(sound) cursor=(cursor) highlight=(highlight)}
```
