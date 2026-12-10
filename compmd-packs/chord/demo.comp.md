---
md:
  import:
    - from: "@comp-markdown/chord@0"
      names: [chord]
---

Each example of `chord` shows its source, then what it draws.

# By name

A chord's name, as you'd write it over the lyrics, draws its most usual voicing.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord@0"
      names: [chord]
---

::: row {gap=m}
:: chord[G: 320003] {name=G}
:: chord[E minor: 022000] {name=Em}
:: chord[C: x32010] {name=C}
:: chord[D: xx0232] {name=D}
::: /row
````

# Up the neck, and transposed

`voicing` picks another of chords-db's voicings; `transpose` moves the chord, for a capo or another key.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord@0"
      names: [chord]
---

::: row {gap=m}
:: chord[A minor seventh at the fifth fret] {name=Am7 voicing=2}
:: chord[G, two semitones up: A] {name=G transpose=2}
:: chord[F sharp diminished] {name=F#dim}
::: /row
````

# On a ukulele

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord@0"
      names: [chord]
---

::: row {gap=m}
:: chord[C on a ukulele: 0003] {name=C instrument=ukulele}
:: chord[A minor on a ukulele: 2000] {name=Am instrument=ukulele}
:: chord[F on a ukulele: 2010] {name=F instrument=ukulele}
::: /row
````

# Your own fingering

`frets` draws a fingering as written, from the lowest string; `name` titles it.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord@0"
      names: [chord]
---

::: row {gap=m}
:: chord[G with the third on top: 320033] {name=G frets=320033}
:: chord[A at the fifth fret: 577655] {name=A frets="5 7 7 6 5 5"}
::: /row
````

# Playing

Each diagram's play button strums its chord once, offline, a quarter note at 80 beats a minute: each string lights as it sounds. `duration` makes it longer or shorter (`double`, `whole`, `half`, `quarter`, `eighth`, `sixteenth`), `sound=guitar` strums it on a guitar rather than the piano, and `highlight` colours the strings. `play=false` shows the diagram without a play button, to read and not to hear.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord@0"
      names: [chord]
---

::: row {gap=m}
:: chord[D on the guitar: xx0232] {name=D sound=guitar}
:: chord[A minor, a whole note lit in red: x02210] {name=Am sound=guitar duration=whole highlight="#d1242f"}
:: chord[E7, without a play button: 020100] {name=E7 play=false}
::: /row
````

# A name it can't read

Its fallback shows instead, and the host reports why.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord@0"
      names: [chord]
---

:: chord[The harbour chord, which isn't one] {name=Harbour}
````
