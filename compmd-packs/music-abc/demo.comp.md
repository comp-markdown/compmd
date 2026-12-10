---
md:
  import:
    - from: "@comp-markdown/music-abc@0"
      names: [music-abc]
---

Each example of `music-abc` shows its source, then what it draws. Press a tune's play button to hear it.

# A tune, with its chords

A `music-abc` code block draws its tune, written in ABC notation; `alt` is what a screen reader reads, and what shows where it can't draw. `T:` is its title, `M:` its metre, `L:` the length of a plain note, `Q:` its tempo and `K:` its key. A chord in quotes over a note is written above the staff, and played under the tune; `:|` repeats, and `[1` and `[2` are the two endings.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/music-abc@0"
      names: [music-abc]
---

```music-abc {alt="Üsküdar'a Gider İken, a Turkish folk song from Istanbul, in E minor, with its chords"}
X:1
T:Üsküdar'a Gider İken
C:Turkish folk song
M:2/4
L:1/16
Q:1/4=80
K:Em
"Em"E3B B2B2|"Am"(cB)(cd) "Em"B2B2|"Am"A2AA G2A2|"B"B4 z4:|
|:"Em"E3F G2A2|BcBA GF E2|[1"Am"AGGF FE^DE|"B"F4 z4:|[2"Am"AGGF FEE^D|"Em"E4 z4|]
```
````

# A piano piece

Grace notes in braces before a note, and staccato dots: the opening of Mozart's Rondo alla Turca, its first eight bars. `cursor` and `highlight` colour the line that follows it as it plays and the notes being played, here in red.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/music-abc@0"
      names: [music-abc]
---

```music-abc {alt="The opening of Mozart's Rondo alla Turca, in A minor" cursor="#d1242f" highlight="#d1242f"}
X:2
T:Rondo alla Turca
C:W. A. Mozart, K. 331
M:2/4
L:1/16
Q:1/4=126
K:Am
BA^GA|.c2 z2 dcBc|.e2 z2 fe^de|ba^ga ba^ga|c'4 .a2.c'2|
{ga}.b2.a2.g2.a2|{ga}.b2.a2.g2.a2|{ga}.b2.a2.g2.^f2|e4|]
```
````

# A tune from the document's data

As a leaf, its `code` computed: here a practice scale from the frontmatter.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/music-abc@0"
      names: [music-abc]
practice:
  title: G major, up and down
  notes: GABc defg | gfed cBAG
---

:: music-abc[A G major scale, up one octave and down] {code=("X:1\nT:" + md.doc.practice.title + "\nM:4/4\nL:1/8\nK:G\n" + md.doc.practice.notes + " |]")}
````

# Without a play button

`play=false` shows the music without a play button, to read and not to hear.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/music-abc@0"
      names: [music-abc]
---

```music-abc {play=false alt="A C major arpeggio, up and down, shown without a play button"}
X:1
T:C major arpeggio
M:4/4
L:1/4
K:C
CEGc|cGEC|]
```
````

# A block with no tune

Its ABC shows instead, and the host reports what abcjs found.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/music-abc@0"
      names: [music-abc]
---

```music-abc {alt="A block with no tune in it"}
This is a note about a tune, not the tune.
```
````
