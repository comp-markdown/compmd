# @comp-markdown/guitar-tab

A [CompMD](https://compmd.dev/) pack that draws guitar tabs and scores in any document that imports it, with no support from the host: from a Guitar Pro file (versions 3 to 8) or a MusicXML file in the document's folder, and from ` ```alphatex ` blocks, with [alphaTab](https://www.alphatab.net/) 1.9.0, from the library pack [`@comp-markdown/guitar-player`](https://github.com/comp-markdown/compmd/blob/main/compmd-packs/guitar-player/README.md) that the guitar packs share. It bundles alphaTab's music font, Bravura, in its module, which runs in the host's strict sandbox and fetches nothing.

A host offers the library to the frames: it installs `@comp-markdown/guitar-player` (npm installs it with the pack, as a peer dependency) and names it in its configuration's `libraries`. A host without it renders the scores' fallbacks, and reports why as W121.

## Use it in a document

````md
---
md:
  import:
    - from: "@comp-markdown/guitar-tab@1"
      names: [guitar-tab, alphatex]
---

:: guitar-tab[Greensleeves, the first phrase, in A minor] {src=./songs/greensleeves.gp}

```alphatex {alt="An open E minor chord, then the six open strings"}
\title "Warm-up"
.
(0.6 2.5 2.4 0.3 0.2 0.1).4 0.6.8 0.5 0.4 0.3 0.2 0.1 |
```
````

- **A leaf** of `guitar-tab` draws its `src`, a file next to the document: `.gp` (Guitar Pro 7 and 8), `.gpx` (6), `.gp3` to `.gp5`, or MusicXML (`.musicxml`, `.xml`). Its fallback text is the score's text alternative, and what a reader without the pack sees.
- **A block** of ` ```alphatex ` is drawn as a tab, through `guitar-tab`; its `alt` is the score's text alternative. A reader without the pack sees the alphaTex.
- **Colours and size** follow the page: the notes, the tab and the staves in the page's text colour, in light and dark, the score as wide as its box and laid out again when the box's width changes.
- **A file or a block alphaTab can't read** shows the use's fallback text, and the host reports what alphaTab said as W118 (an editor shows it on the use); the score draws again once it is fixed.
- **It plays:** a play button under each score plays it in the page, offline, with alphaTab's player and the library's SoundFont, Sonivox. While it plays, a line follows the beat, the bar is shaded faintly and the notes playing are marked in a blue; Stop, or the end, clears them. A Guitar Pro file plays its bends, slides, hammer-ons, vibrato, palm mutes and strums. **`play=false`** shows the score without the button, its player left off, to read and not to hear.
  - **The instrument** is the file's own, each track's; `sound=piano` or `sound=guitar` plays every track on the acoustic grand piano or the steel-string guitar, the drums aside.
  - **The tempo** is the file's own, or 100 beats a minute when it gives none: alphaTex without `\tempo`, MusicXML without a `<sound tempo>` or a `<metronome>`. alphaTab reads a score without a tempo as 120, so the pack looks in the source; a Guitar Pro file always has one.
  - **The colours:** `cursor` for the line and `highlight` for the notes, CSS colours, as `music-abc`'s; a blue for the scheme without them.
  - **On paper** the score prints without its button or cursor. For a reader who prefers reduced motion, the notes are marked without the moving line.
- **The "♪ alphaTab.net" mark** alphaTab draws under each score stays: alphaTab's licence asks for it.

## How it runs in a strict frame

alphaTab usually draws in a worker and loads its font by URL; a strict frame allows neither. The pack turns alphaTab's workers off and draws in the frame itself, and imports alphaTab's core, which leaves out the code that starts its worker. Bravura comes in the module, and the frame gives it to alphaTab as a `blob:` URL, which a strict frame's fonts may use.

alphaTab's player makes its synth in a worker too. The pack replaces the one method that makes it (`api.uiFacade.createWorkerPlayer`) with the library's `frameSynth`, a synth on the frame's thread with its SoundFont loaded, then turns the player on. The method isn't documented as a place to hook: a version of alphaTab that changes it stops the playing, which the test page in Chrome and WebKit catches.

## Size

`dist/guitar-tab.js` is 420 KB minified (measured 2026-12-10): the component and Bravura, in one file, so a host can load it by URL or as text. alphaTab is the library's, 2.6 MB with its SoundFont. A host fetches each once per version, and only for documents that import the pack. `@compmd/registry`'s default size cap is 10 MB.

## Licences

The pack is Apache 2.0. alphaTab (MPL-2.0) comes with the library, which has its notices; `dist/LICENSES.md` lists alphaTab's package, which Bravura comes from. Bravura is under the SIL Open Font License 1.1; `THIRD-PARTY-NOTICES.md` holds its copyright and licence, and says where the demo's songs come from.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/guitar-tab dev     # the test page, demo.comp.md in host mode, each score in a strict frame, with a light and dark switch
pnpm --dir compmd-packs/guitar-tab test    # the build, alphaTab's settings and the score's sound and tempo, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/guitar-tab lint    # the type check
```

The build, its checks and the test page are [`@compmd/pack`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/pack/README.md)'s, as for any pack: the pack holds its component (`src/guitar-tab.ts`), its signatures, `demo.comp.md`, the demo's songs and its tests. `node scripts/songs.ts` writes `songs/greensleeves.gp` from alphaTex, with alphaTab's exporter.

## Releases

The pack has its own version; a new alphaTab is a new version of the library. `cargo make release-packs` tags it `guitar-tab-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/guitar-tab@1`.
- **0.3.0:** the scores play, with alphaTab's player and cursor: `play`, `sound`, `cursor` and `highlight` params, and 100 beats a minute for a score without a tempo.
- **0.2.0:** alphaTab comes from the library pack `@comp-markdown/guitar-player`, which a host offers, and the module is a quarter of its size.
- **0.1.1:** a picture for the pack index, `preview.png`.
- **0.1.0:** the first version.
