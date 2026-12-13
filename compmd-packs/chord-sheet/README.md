# @comp-markdown/chord-sheet

A [CompMD](https://compmd.dev/) pack that draws chord sheets from ```` ```chordpro ```` blocks: a song's lyrics in [ChordPro](https://www.chordpro.org/), each chord drawn over the word it is played on, transposable, in any document that imports it, with no support from the host. Its ChordPro reader is its own, and it bundles nothing; it runs in the host's strict sandbox and fetches nothing.

## Use it in a document

````md
---
md:
  import:
    - from: "@comp-markdown/chord-sheet@1"
      names: [chord-sheet]
---

```chordpro {alt="Amazing Grace, first verse, in G: G, C, G, D"}
{title: Amazing Grace}
{key: G}
A[G]mazing [G7]grace, how [C]sweet the [G]sound
That saved a wretch like [D]me
```
````

- **A block** of ```` ```chordpro ```` is drawn; its `alt` is the sheet's text alternative. A reader without the pack, and GitHub, see the ChordPro, which reads as a chord sheet too.
- **A leaf** takes the song as its `code` param, for a song made from data or inputs: a code block is never interpolated.
- **`transpose`** moves every chord and the key by semitones (`transpose=-2` from E minor is D minor), for another voice or a capo. Notes are spelled with flats in a flat key and with sharps in a sharp one; without a key, as each chord was written.
- **The reader chooses the chords** in a menu above the sheet: *Original*, as the song is written; *Easy*, with the capo whose chords are the most open ones (C, A, G, E, D and their minors and sevenths), the lowest capo when several tie; *No capo*; or *Capo 1* to *Capo 7*. With the capo on fret N, every chord and the key are shown N semitones lower, so a guitarist with that capo sounds as written; the play button plays the chords shown, as they are named, so a capo chosen is heard, the song N semitones lower. As in ChordPro, `{key}` is the key the chords are written in, and `{capo}` the fret they are written for. The menu isn't printed; paper shows the chords chosen.
- **The play button** plays the chords offline, to practise the changes: each chord a bar of `{time}` (4/4 without it) at `{tempo}` (100 beats a minute without it), each chord as the sheet shows it for the menu's choice, chords-db's first guitar voicing of it (the shape `chord` draws), strummed as `{x_strum}` says, on the piano or, with **`sound=guitar`**, the steel-string guitar. The strokes of a pattern divide the bar when each is a note value (six in 3/4 are eighths); when they don't, each chord is strummed once, and without a pattern, once a beat. A part's own pattern plays for that part, a grid's `%` repeats the bar before, and `{chorus}` plays the chorus again. As it plays, the line is marked with a bar beside it and the chord in colour, kept in view: **`cursor`** and **`highlight`** are their colours, a blue without them. It isn't a recording, and a chord chords-db hasn't rests.
- **Bar lines** are the pack's own mark, `|` in a lyrics line, for a song whose chords don't each last a bar: `| [C]Twinkle, | twinkle, | [F]little | [C]star, |` in 2/4. Lyrics don't say how long a chord lasts, so without them each chord is a bar, wherever its word falls. With them, in a song that has any:
  - the chords in a bar share it evenly, each the pattern's strokes that start in its share (`| [F]How I [C]wonder |` in 4/4 is F and C two beats each); with more chords than strokes, each is strummed down once;
  - a bar with no chord holds the chord before it (*twinkle* above is C again), and a line's end isn't a bar line: a bar runs on into the next line, and a `|` ending a line and one starting the next are one bar line;
  - what comes before the first `|` is a bar of its own when it has a chord, and rests when it hasn't (Amazing Grace's "A-");
  - each `|` is drawn as a thin rule. A reader without the pack sees it in the text, as chord charts often write it. The synth is alphaTab's, with its SoundFont, from the library pack [`@comp-markdown/guitar-player`](https://github.com/comp-markdown/compmd/blob/main/compmd-packs/guitar-player/README.md); the voicings come from [`@comp-markdown/chord-shapes`](https://github.com/comp-markdown/compmd/blob/main/compmd-packs/chord-shapes/README.md). The button isn't printed, and **`play=false`** leaves it out, to read and not to hear.
- **The ChordPro it reads** is what songs use: `[C]` chords in a line (`[*riff]` an annotation, drawn as written); `{title}` (`{t}`), `{subtitle}` (`{st}`), `{artist}`, `{key}`, `{capo}`, `{tempo}` and `{time}` above the sheet; `{comment}` (`{c}`, `{ci}`, `{cb}`) in italics; `{start_of_verse}`, `{start_of_chorus}`, `{start_of_bridge}`, `{start_of_tab}` and `{start_of_grid}` and their ends (`{sov}`, `{soc}`, …), a label after a colon; `{chorus}` to sing the last chorus again; `#` lines, which aren't drawn. Other directives are skipped, as ChordPro's own readers skip what they don't know.
- **A strumming pattern** is the pack's own directive, `{x_strum: >D - D U D U}`: `D` a strum down, `U` up, `-` or `.` a beat with no strum, `>` an accent on the next. ChordPro has none of its own, and other readers skip an `x_` directive. It is drawn as arrows where it is written: under the heading, or at the top of a part when verses and choruses differ.
- **The look** is the page's: its text, font and colours, in light and dark; chords in bold over their words, a chorus set off by a rule beside it, tabs and grids in a monospaced font. It prints as it shows, a line never split across pages.
- **A song with a mistake** (a `[` or a `{` not closed, a part ended that isn't open) shows its ChordPro, and the host reports the line as W118 (`line 2: a chord's [ isn't closed by ]`).

## Size

`dist/chord-sheet.js` is 19 KB minified (measured 2026-12-10): the reader, the transposing, the capo menu, the drawing and the playing. The voicings, 503 KB, are one library's; alphaTab and its SoundFont, 2.6 MB, the other's, shared with `chord` and `guitar-tab`. A host fetches each once per version, and only for documents that import the pack.

## Licences

The pack is Apache 2.0. It bundles nothing of anyone else's (alphaTab, its SoundFont, chords-db and chord-symbol come with the libraries): the complete ChordPro parser, `chordsheetjs`, is GPL-2.0, which a pack can't ship, so this one reads the part of ChordPro songs use itself.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/chord-sheet dev     # the test page, demo.comp.md in host mode, each song in a strict frame, with a light and dark switch
pnpm --dir compmd-packs/chord-sheet test    # the build, the reader, the transposing and the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/chord-sheet lint    # the type check
```

The build, its checks and the test page are [`@compmd/pack`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/pack/README.md)'s, as for any pack: the pack holds its component (`src/chord-sheet.ts`, on `draw`), the song as read (`src/song.ts`), its reader (`src/song-reader.ts`), the transposing of a chord (`src/transposition.ts`) and of a song (`src/song-transposition.ts`), the capo and the easy one (`src/capo.ts`), the menu (`src/chord-menu.ts`), the sheet as HTML (`src/sheet.ts`), the song as bars (`src/bar-beats.ts`, `src/song-bars.ts`) and as alphaTex (`src/song-tex.ts`), its playing (`src/player.ts`, `src/play-button.ts`) and its marks (`src/sheet-cursor.ts`), its signature, `demo.comp.md` and its tests.

## Releases

The pack has its own version. `cargo make release-packs` tags it `chord-sheet-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/chord-sheet@1`.
- **0.2.0:** a play button plays the chords, each a bar strummed as the pattern says, the line and chord marked: `play`, `sound`, `cursor` and `highlight` params, `{time}` read, and `|` in the lyrics for bar lines.
- **0.1.1:** a picture for the pack index, `preview.png`.
- **0.1.0:** the first version.
