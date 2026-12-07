---
md:
  import:
    - from: "@comp-markdown/music-abc@0"
      names: [music-abc]
---

Each example of `music-abc` shows its source, then what it draws. Press a tune's play button to hear it.

# A tune

A `music-abc` code block draws its tune, written in ABC notation; `alt` is what a screen reader reads, and what shows where it can't draw. `T:` is its title, `M:` its metre, `L:` the length of a plain note, `Q:` its tempo and `K:` its key.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/music-abc@0"
      names: [music-abc]
---

```music-abc {alt="Ah! vous dirai-je, maman: the tune of Twinkle, Twinkle, Little Star, in C"}
X:1
T:Ah! vous dirai-je, maman
C:Traditional
M:2/4
L:1/8
Q:1/4=96
K:C
CC GG|AA G2|FF EE|DD C2|
GG FF|EE D2|GG FF|EE D2|
CC GG|AA G2|FF EE|DD C2|]
```
````

# With chords

A chord in quotes over a note is written above the staff, and played under the tune.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/music-abc@0"
      names: [music-abc]
---

```music-abc {alt="Amazing Grace in G, with its chords"}
X:2
T:Amazing Grace
C:Traditional
M:3/4
L:1/4
Q:1/4=80
K:G
D|"G"G2 B/G/|"G"B2 A|"C"G2 E|"G"D2 D|
"G"G2 B/G/|"G"B2 A|"D"d3-|"D"d2 B|
"G"d2 B/d/|"G"B2 A|"C"G2 E|"G"D2 D|
"G"G2 B/G/|"D"B2 A|"G"G3-|"G"G2|]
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
