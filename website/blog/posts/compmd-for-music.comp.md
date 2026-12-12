---
title: "CompMD for music: chords, tabs and sheet music in Markdown"
date: 2026-12-11
summary: Songs with chords, chord shapes for guitar and ukulele, guitar tabs and sheet music that plays, each written as text in a Markdown file. And a songbook of your own, built from them.
tags: [packs, music]
socialImage: { url: "compmd-for-music/social.png", alt: "CompMD for music: the score of Üsküdar'a Gider İken, a Turkish folk song, with its chords over the staff." }
---

If you are a musician, or just learning to play an instrument, you probably keep a notebook of songs somewhere: the
chords, the lyrics, the tab of a riff, a note on how the bridge goes. With its music components, CompMD now writes
music notation in Markdown. Whether you keep your songbook in Markdown files or make a music blog of it is up to you.
And a plain Markdown viewer still shows the text, which a musician can read too.

## Songs with chords

The most basic notation is a song's words with the chords over them. For a lot of guitar players who love singing over
chords, this is the notation. CompMD's `chord-sheet` pack draws it from ChordPro, where each chord is written in
brackets before the word it is played on:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord-sheet@0"
      names: [chord-sheet]
---

```chordpro {play=false alt="Amazing Grace, its first verse in G, with its chords"}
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

Well, just showing the music is good, but it is better if you can actually hear it, right? You can do that as well,
for the chords. Try the following two:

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
{time: 6/8}
{tempo: 50}

| [Bb]Silent night, | holy night, |
| [F7]All is calm, | [Bb]all is bright |
| [Eb]Round yon virgin | [Bb]mother and child, |
| [Eb]Holy infant so | [Bb]tender and mild, |
| [F7]Sleep in heavenly | [Bb]peace, |
| [Bb]Sleep in [F7]heavenly | [Bb]peace. |
```
````

For a singer whose voice is lower, `transpose` moves every chord and the key, here two semitones down, from C to B♭.
The verse and the chorus are set off, and `{chorus}` sings it again:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord-sheet@0"
      names: [chord-sheet]
---

```chordpro {transpose=-2 alt="Oh! Susanna, a verse and its chorus, two semitones down in B flat, with its chords"}
{title: Oh! Susanna}
{artist: Stephen Foster, 1848}
{key: C}
{tempo: 200}

{start_of_verse}
I | [C]come from Ala|bama with my | [G7]banjo on my | knee, I'm
| [C]going to Louisi|[G7]ana, my | true love for to | [C]see. |
{end_of_verse}

{start_of_chorus}
| [F]Oh! Su|[C]sanna, oh | [G7]don't you cry for | me, for I
| [C]come from Ala|bama with my | [G7]banjo on my | [C]knee. |
{end_of_chorus}

{chorus}
```
````

## Chord shapes

And the chords' shapes can be drawn with the `chord` pack. A chord's name, as you'd write it over the words, draws
its diagram. The fallback in `[…]` gives its frets, from the lowest string, for a viewer without the pack:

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

And not just for guitars: `instrument=ukulele` draws a ukulele's. `voicing` picks another place on the neck, and
`frets` draws your own fingering:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chord@0"
      names: [chord]
---

::: row {gap=m}
:: chord[C on a ukulele: 0003] {name=C instrument=ukulele}
:: chord[F on a ukulele: 2010] {name=F instrument=ukulele}
:: chord[A minor seventh at the fifth fret] {name=Am7 voicing=2}
:: chord[G with the third on top: 320033] {name=G frets=320033}
::: /row
````

## Guitar tabs

If you are a more serious guitar player, you probably need more than chords: guitar tabs are what you use more often.
CompMD's `guitar-tab` pack draws them with [alphaTab](https://alphatab.net/), from a few formats, the popular Guitar
Pro format among them. A Guitar Pro file (versions 3 to 8) next to the document draws as a tab with its staff, here
the first phrase of Greensleeves:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/guitar-tab@0"
      names: [guitar-tab]
---

:: guitar-tab[Greensleeves, the first phrase, in A minor] {src=./compmd-for-music/greensleeves.gp}
````

MusicXML files draw the same way. And a short tab can be written in the document itself, in alphaTex: after the `.`,
each note is a fret and a string (`0.6` is the open low E string), `.4` after a note makes it a quarter and `.8` an
eighth, and a chord is its notes in brackets:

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

## Sheet music

For anything other than chords and tabs, CompMD draws sheet music from ABC notation, with
[abcjs](https://www.abcjs.net/). ABC writes a tune as letters: `T:` is its title, `M:` its metre, `L:` the length of
a plain note and `K:` its key, then the notes, with `|` between bars. A chord in quotes is written over its note, and
the play button plays the tune with its chords:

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

A piano piece works too, with its grace notes and staccato dots: the opening of Mozart's Rondo alla Turca.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/music-abc@0"
      names: [music-abc]
---

```music-abc {alt="The opening of Mozart's Rondo alla Turca, in A minor"}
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

## Exercise: build your own songbook on CompMD

As a fun and useful exercise, follow along and create a songbook with CompMD in this section. A nice bonus is, when you
are done, you can even publish the songbook as an online blog. We won't go into the details of how to publish a
website here, and instead we will focus on the first part: creating the songbook itself. (If you are interested in
publishing on GitHub Pages for instance,
[this](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site) should be
helpful.)

Let's set up a folder for our songbook using [`cblo`](https://www.npmjs.com/package/@compmd/blog), CompMD's
lightweight blogging tool (fun fact: even this blog you are reading right now is created using `cblo`), and install
the music packs in it:

```sh
npm create @compmd/blog songbook
cd songbook
npm install @comp-markdown/chord @comp-markdown/chord-sheet @comp-markdown/guitar-tab @comp-markdown/music-abc
```

Now that we have the initial setup for our songbook, let's create the first song page in our songbook:

```sh
npx cblo new "Silent Night"
```

It writes `posts/silent-night.comp.md`. Now open the file in your favorite text editor and paste the following over
what it holds, to get started:

````text
---
title: Silent Night
date: 2026-12-11
summary: The carol, in B♭, with the chords for a capo.
tags: [carols]
md:
  import:
    - from: "@comp-markdown/chord@0"
      names: [chord]
    - from: "@comp-markdown/chord-sheet@0"
      names: [chord-sheet]
---

::: row {gap=m}
:: chord[B flat: x13331] {name=Bb}
:: chord[E flat: xx5343] {name=Eb}
:: chord[F7: 131211] {name=F7}
::: /row

```chordpro {alt="Silent Night, in B flat, with its chords"}
{title: Silent Night}
{key: Bb}
{time: 6/8}
{tempo: 50}

| [Bb]Silent night, | holy night, |
| [F7]All is calm, | [Bb]all is bright |
| [Eb]Round yon virgin | [Bb]mother and child, |
| [Eb]Holy infant so | [Bb]tender and mild, |
| [F7]Sleep in heavenly | [Bb]peace, |
| [Bb]Sleep in [F7]heavenly | [Bb]peace. |
```
````

Great! As you save that file, you just created the first song page in your songbook. Now let's check how this looks:

```sh
npm run build
```

It writes the songbook as a static website, in `dist/`, ready to publish. Or if you want to see the changes live as
you are working on a new song, use

```sh
npm run dev
```

and open `http://localhost:4321/`: the page follows each save. The songbook lists the songs, and each tag has its page,
so the carols are on one page and the folk songs on another.

Hope you liked the exercise. Now repeat the song creation steps and add more songs. (A song's Guitar Pro files go in
its own folder, `posts/silent-night/`, next to it.)

## Conclusion

Feel free to copy and try the examples in the [playground](https://compmd.dev/playground/) or in your favorite editor
([the Author's Guide](https://compmd.dev/guides/authors/)). And please let me know if you see any issues or have any feedback, in the comments below or in
[an issue on GitHub](https://github.com/comp-markdown/compmd/issues).

Until next time...

Hakan Serce
