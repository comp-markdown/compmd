---
md:
  import:
    - from: ./dist/chord.js
      names: [chord]
  export:
    pack: "@comp-markdown/chord"
    version: "0.3.0"
    names: [chord]
---

# @comp-markdown/chord

`chord` draws a guitar or ukulele chord diagram from a chord's name, as people write it (`Am7`, `A-7`, `F#dim`, `C/E`), with chords-db's voicings, or from a fingering you give in frets. `transpose` moves a named chord, for a song in another key or a capo.

```md
:: chord[A minor seventh: x02010] {name=Am7}

:: chord[D on a ukulele, a tone up: E] {name=D instrument=ukulele transpose=2}

:: chord[An open G with the third on top: 320033] {name=G frets=320033}
```

The text in `[…]` is what a reader without the component sees, and the diagram's text alternative: write the chord and its frets. The diagram is drawn in the page's text colour, 8rem wide unless a use says otherwise; it prints as drawn, without its button.

Its play button strums the chord once, down, offline, a quarter note at 80 beats a minute or as long as `duration` says, on the piano or, with `sound=guitar`, the steel-string guitar, from the SoundFont of `@comp-markdown/guitar-player`. Each string's mark lights as it sounds, and clears when the chord ends.

```compmd component=chord signature {width=8rem max-width=100%}
keywords: [chord, guitar, ukulele, fingering, chord diagram, music]
doc: |
  A guitar or ukulele chord diagram from a chord's name (`Am7`), with chords-db's voicings, or from a fingering in
  frets, with a button that strums it offline. The text in `[…]` is its text alternative, and what a reader without
  the component sees: write the chord and its frets.
params:
  name:
    type: string?
    doc: The chord's name, as people write it (`Am7`, `A-7`, `F#dim`, `C/E`); the diagram's title.
  frets:
    type: string?
    doc: |
      A fingering, drawn in place of chords-db's: a fret for each string from the lowest, `x` for one not played,
      `0` for an open one (`x32010`); separated by spaces once a fret has two digits (`x 10 12 12 11 10`).
  instrument:
    type: guitar | ukulele
    default: guitar
    doc: A guitar in standard tuning, or a ukulele tuned G C E A.
  transpose:
    type: number
    default: 0
    doc: Semitones to move the named chord, up when positive; its title names the chord it moves to.
  voicing:
    type: number
    default: 1
    doc: Which of chords-db's voicings of the named chord, from 1, the most usual, up the neck.
  play:
    type: boolean
    default: true
    doc: A play button under the diagram; `play=false` shows the diagram without one, to read and not to hear.
  sound:
    type: piano | guitar
    default: piano
    doc: The instrument the play button strums the chord on.
  duration:
    type: double | whole | half | quarter | eighth | sixteenth
    default: quarter
    doc: How long the strum sounds, as a note value at 80 beats a minute (a quarter is 0.75 s, a whole 3 s).
  highlight:
    type: string?
    doc: The colour of each string's mark as it sounds, a CSS colour (`#d1242f`, `rebeccapurple`); a blue without it, or for one the browser can't read.
examples:
  - |
    :: chord[A minor seventh: x02010] {name=Am7}
```
