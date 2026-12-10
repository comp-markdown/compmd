---
md:
  import:
    - from: "@comp-markdown/guitar-tab@0"
      names: [guitar-tab, alphatex]
---

Each example of `guitar-tab` shows its source, then what it draws.

# A tab in alphaTex

An `alphatex` code block draws its tab; `alt` is what a screen reader reads, and what shows where it can't draw. `\title` is its title; after the `.`, each note is a fret and a string (`0.6` is the open low E), `.4` after a group a note's length (a quarter), and `|` a bar line. A chord is its notes in brackets.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/guitar-tab@0"
      names: [alphatex]
---

```alphatex {alt="An open E minor chord, then the six open strings, low E to high E"}
\title "Warm-up"
.
(0.6 2.5 2.4 0.3 0.2 0.1).4 0.6.8 0.5 0.4 0.3 0.2 0.1 |
```
````

# A Guitar Pro file

A `guitar-tab` leaf draws a file next to the document, its `src`: here the first phrase of Greensleeves, on the top four strings. Its fallback is what a screen reader reads.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/guitar-tab@0"
      names: [guitar-tab]
---

:: guitar-tab[Greensleeves, the first phrase, in A minor] {src=./songs/greensleeves.gp}
````

# A MusicXML file

The same leaf draws MusicXML, as a score: the A minor pentatonic scale, up and back down. `play=false` shows it without a play button, to read and not to hear.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/guitar-tab@0"
      names: [guitar-tab]
---

:: guitar-tab[The A minor pentatonic scale, up one octave and back] {src=./songs/pentatonic.musicxml play=false}
````

# Playing

Each score's play button plays it, offline: a line follows the beat and the notes playing are marked. A score plays on its file's own instrument, at its own tempo, or 100 beats a minute without one. `sound` plays it on the piano or the guitar instead, and `cursor` and `highlight` colour the line and the notes, here on a ` ```alphatex ` block at `\tempo 80`.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/guitar-tab@0"
      names: [alphatex]
---

```alphatex {sound=piano cursor="#d1242f" highlight="#d1242f" alt="An A minor arpeggio, up and down, on the piano"}
\title "Arpeggio"
\tempo 80
.
0.5.8 2.4 2.3 1.2 0.1 1.2 2.3 2.4 |
```
````

# A block with a mistake

Its text alternative shows instead, and the host reports what alphaTab found.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/guitar-tab@0"
      names: [alphatex]
---

```alphatex {alt="A tab with a mistake"}
\title "Unfinished
.
3.3.4 |
```
````
