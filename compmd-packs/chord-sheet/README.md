# @comp-markdown/chord-sheet

A [CompMD](https://compmd.dev/) pack that draws chord sheets from ```` ```chordpro ```` blocks: a song's lyrics in [ChordPro](https://www.chordpro.org/), each chord drawn over the word it is played on, transposable, in any document that imports it, with no support from the host. Its ChordPro reader is its own, and it bundles nothing; it runs in the host's strict sandbox and fetches nothing.

## Use it in a document

````md
---
md:
  import:
    - from: "@comp-markdown/chord-sheet@0"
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
- **The reader chooses the chords** in a menu above the sheet: *Original*, as the song is written; *Easy*, with the capo whose chords are the most open ones (C, A, G, E, D and their minors and sevenths), the lowest capo when several tie; *No capo*; or *Capo 1* to *Capo 7*. The song sounds the same whichever is chosen: with the capo on fret N, every chord and the key are played N semitones lower than without one. As in ChordPro, `{key}` is the key the chords are written in, and `{capo}` the fret they are written for. The menu isn't printed; paper shows the chords chosen.
- **The ChordPro it reads** is what songs use: `[C]` chords in a line (`[*riff]` an annotation, drawn as written); `{title}` (`{t}`), `{subtitle}` (`{st}`), `{artist}`, `{key}`, `{capo}` and `{tempo}` above the sheet; `{comment}` (`{c}`, `{ci}`, `{cb}`) in italics; `{start_of_verse}`, `{start_of_chorus}`, `{start_of_bridge}`, `{start_of_tab}` and `{start_of_grid}` and their ends (`{sov}`, `{soc}`, …), a label after a colon; `{chorus}` to sing the last chorus again; `#` lines, which aren't drawn. Other directives are skipped, as ChordPro's own readers skip what they don't know.
- **A strumming pattern** is the pack's own directive, `{x_strum: >D - D U D U}`: `D` a strum down, `U` up, `-` or `.` a beat with no strum, `>` an accent on the next. ChordPro has none of its own, and other readers skip an `x_` directive. It is drawn as arrows where it is written: under the heading, or at the top of a part when verses and choruses differ.
- **The look** is the page's: its text, font and colours, in light and dark; chords in bold over their words, a chorus set off by a rule beside it, tabs and grids in a monospaced font. It prints as it shows, a line never split across pages.
- **A song with a mistake** (a `[` or a `{` not closed, a part ended that isn't open) shows its ChordPro, and the host reports the line as W118 (`line 2: a chord's [ isn't closed by ]`).

## Size

`dist/chord-sheet.js` is 12 KB minified (measured 2026-12-07): the reader, the transposing, the capo menu and the drawing, with no library.

## Licences

The pack is Apache 2.0. It bundles nothing of anyone else's: the complete ChordPro parser, `chordsheetjs`, is GPL-2.0, which a pack can't ship, so this one reads the part of ChordPro songs use itself.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/chord-sheet dev     # the test page, demo.comp.md in host mode, each song in a strict frame, with a light and dark switch
pnpm --dir compmd-packs/chord-sheet test    # the build, the reader, the transposing and the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/chord-sheet lint    # the type check
```

The build, its checks and the test page are [`@compmd/pack`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/pack/README.md)'s, as for any pack: the pack holds its component (`src/chord-sheet.ts`, on `draw`), the song as read (`src/song.ts`), its reader (`src/song-reader.ts`), the transposing of a chord (`src/transposition.ts`) and of a song (`src/song-transposition.ts`), the capo and the easy one (`src/capo.ts`), the menu (`src/chord-menu.ts`), the sheet as HTML (`src/sheet.ts`), its signature, `demo.comp.md` and its tests.

## Releases

The pack has its own version. `cargo make release-packs` tags it `chord-sheet-v<version>` and publishes it from CI (`RELEASING.md`).

- **0.1.1:** a picture for the pack index, `preview.png`.
- **0.1.0:** the first version.
