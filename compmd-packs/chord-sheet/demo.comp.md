---
md:
  import:
    - from: "@comp-markdown/chord-sheet@0"
      names: [chord-sheet]
---

Each example of `chord-sheet` shows its source, then what it draws. The songs are in the public domain.

# A verse

A `chord-sheet` code block draws a song written in ChordPro; `alt` is what a screen reader reads, and what shows where it can't draw. A chord in brackets is played on the word after it, and drawn over it. `{title: …}`, `{key: …}` and `{time: …}` head the sheet. `{x_strum: …}` is the strumming pattern, drawn as arrows: `D` down, `U` up, `-` a beat with no strum, `>` an accent. The menu above the sheet chooses the chords to play: with a capo, or the easy ones. The play button plays the chords, each a bar of 3/4 strummed as the pattern says, the chord playing marked.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord-sheet@0"
      names: [chord-sheet]
---

```chordpro {alt="Amazing Grace, its first verse in G, with its chords"}
{title: Amazing Grace}
{subtitle: John Newton, 1779}
{key: G}
{time: 3/4}
{x_strum: >D - D U D U}

A[G]mazing [G7]grace, how [C]sweet the [G]sound
That saved a wretch like [D]me;
I [G]once was [G7]lost, but [C]now am [G]found,
Was [Em]blind, but [D]now I [G]see.
```
````

# A verse and its chorus

`{start_of_chorus}` and `{end_of_chorus}` (or `{soc}` and `{eoc}`) set off the chorus; `{chorus}` sings it again. A line starting with `#` is a note for the writer, not drawn, and `{comment: …}` one for the singer.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord-sheet@0"
      names: [chord-sheet]
---

```chordpro {alt="Oh! Susanna, a verse and its chorus in C, with its chords"}
{title: Oh! Susanna}
{artist: Stephen Foster, 1848}
{key: C}
# The second verse is left out.

{start_of_verse: Verse 1}
I [C]come from Alabama with my [G7]banjo on my knee,
I'm [C]going to Louisi[G7]ana, my true love for to [C]see.
It [C]rained all night the day I left, the [G7]weather it was dry,
The [C]sun so hot I froze to death; Su[G7]sanna, don't you [C]cry.
{end_of_verse}

{start_of_chorus}
[F]Oh! Su[C]sanna, oh [G7]don't you cry for me,
For I [C]come from Alabama with my [G7]banjo on my [C]knee.
{end_of_chorus}

{comment: Twice, the second time slower}
{chorus}
```
````

# Transposed

`transpose` moves every chord and the key by semitones: here two down, from E minor to D minor, for a lower voice. A flat key's notes are spelled with flats. `play=false` shows the sheet without a play button, to read and not to hear.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord-sheet@0"
      names: [chord-sheet]
---

```chordpro {transpose=-2 play=false alt="Scarborough Fair, its first verse, two semitones down in D minor, with its chords"}
{title: Scarborough Fair}
{subtitle: Traditional}
{key: Em}
{capo: 2}

[Em]Are you going to [D]Scarborough [Em]Fair?
[C]Parsley, [Em]sage, rose[A]mary and [Em]thyme;
Re[Em]member [G]me to one who lives [D]there,
[Em]She once [D]was a true love of [Em]mine.
```
````

# With a capo

A song in a key whose chords are hard on a guitar: B♭ needs barre chords. Choose *Easy* in the menu for the capo whose chords are open ones, here the capo on fret 1 with A, D and E7, or any capo from 1 to 7; the song sounds the same.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord-sheet@0"
      names: [chord-sheet]
---

```chordpro {alt="Silent Night, its first verse in B flat, with its chords"}
{title: Silent Night}
{subtitle: Joseph Mohr and Franz Xaver Gruber, 1818}
{key: Bb}

[Bb]Silent night, holy night,
[F7]All is calm, [Bb]all is bright
[Eb]Round yon virgin [Bb]mother and child,
[Eb]Holy infant so [Bb]tender and mild,
[F7]Sleep in heavenly [Bb]peace,
[Bb]Sleep in [F7]heavenly [Bb]peace.
```
````

A song can be written for a capo: `{capo: 2}` here, its chords the G and D7 shapes a guitarist plays with the capo on fret 2. It plays as the guitarist sounds, two frets up, in A.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord-sheet@0"
      names: [chord-sheet]
---

```chordpro {sound=guitar alt="Down in the Valley, in A with a capo on fret 2, played on the guitar"}
{title: Down in the Valley}
{subtitle: Traditional}
{key: A}
{capo: 2}
{time: 3/4}
{tempo: 120}

[G]Down in the valley, the valley so [D7]low,
Hang your head over, hear the wind [G]blow.
```
````

# Playing

The play button plays the chords offline at `{tempo}`, strummed on the piano or, with `sound=guitar`, the guitar. Without bar lines each chord is a bar of `{time}`; `|` marks the bars, as here, each word of the first line a bar of 2/4. A bar with no chord holds the one before (*twinkle* is C again), and chords in one bar share it. `cursor` colours the mark beside the line playing, `highlight` the chord playing.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord-sheet@0"
      names: [chord-sheet]
---

```chordpro {sound=guitar cursor="#d1242f" highlight="#d1242f" alt="Twinkle, Twinkle, Little Star, its first lines in C, played on the guitar"}
{title: Twinkle, Twinkle, Little Star}
{key: C}
{time: 2/4}
{tempo: 120}
{x_strum: D U}

| [C]Twinkle, | twinkle, | [F]little | [C]star, |
| [F]How I | [C]wonder | [G]what you | [C]are! |
```
````

# A song from the document's data

As a leaf, its `code` computed: here a round from the frontmatter.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord-sheet@0"
      names: [chord-sheet]
round:
  title: Row, Row, Row Your Boat
  key: D
  lines: ["[D]Row, row, row your boat", "Gently down the stream;", "[D]Merrily, merrily, [A]merrily, merrily,", "[D]Life is but a [A]dream."]
---

:: chord-sheet[Row, Row, Row Your Boat, in D, with its chords] {code=("{title: " + md.doc.round.title + "}\n{key: " + md.doc.round.key + "}\n" + md.doc.round.lines.join("\n"))}
````

# A song with a mistake

A chord's `[` not closed: its ChordPro shows instead, and the host reports the line.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord-sheet@0"
      names: [chord-sheet]
---

```chordpro {alt="A song with a chord left open"}
{title: Unfinished}
[G Amazing grace
```
````
