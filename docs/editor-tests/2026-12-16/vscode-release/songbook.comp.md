---
md:
  import:
    - from: "@comp-markdown/chord-sheet@1"
      names: [chord-sheet]
    - from: "@comp-markdown/chord@1"
      names: [chord]
    - from: "@comp-markdown/guitar-tab@1"
      names: [alphatex]
    - from: "@comp-markdown/music-abc@1"
      names: [music-abc]
---

# Songbook

```chordpro {alt="Amazing Grace, its first verse in G, with its chords"}
{title: Amazing Grace}
{key: G}
{time: 3/4}

A[G]mazing [G7]grace, how [C]sweet the [G]sound
That saved a wretch like [D]me;
```

## The chords

::: row {gap=m}
:: chord[G: 320003] {name=G}
:: chord[C: x32010] {name=C}
:: chord[D: xx0232] {name=D}
::: /row

## A warm-up

```alphatex {alt="An open E minor chord, then the six open strings, low E to high E"}
\title "Warm-up"
.
(0.6 2.5 2.4 0.3 0.2 0.1).4 0.6.8 0.5 0.4 0.3 0.2 0.1 |
```

## A tune

```music-abc {alt="A short tune in E minor"}
X:1
T:A short tune
M:2/4
L:1/16
K:Em
"Em"E3B B2B2|"Am"(cB)(cd) "Em"B2B2|"Am"A2AA G2A2|"B"B4 z4:|
```
