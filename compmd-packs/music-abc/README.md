# @comp-markdown/music-abc

A [CompMD](https://compmd.dev/) pack that draws sheet music from [ABC notation](https://abcnotation.com/) in any document that imports it, with no support from the host, and plays it in the page: ` ```music-abc ` blocks, and tunes computed from the document's data. It bundles [abcjs](https://github.com/paulrosen/abcjs) 6.7.3 and a piano, as one module, which runs in the host's strict sandbox and fetches nothing.

## Use it in a document

````md
---
md:
  import:
    - from: "@comp-markdown/music-abc@1"
      names: [music-abc]
---

```music-abc {alt="A scale of C major, up one octave"}
X:1
T:C major
M:4/4
L:1/4
K:C
CDEF|GABc|]
```
````

- **A block** of ` ```music-abc ` is drawn as sheet music; its `alt` is the score's text alternative. A reader without the pack sees the ABC.
- **A leaf** takes the tune as its `code` param, for a tune made from data or inputs: a code block is never interpolated.
- **Its play button** plays the tune, its chords under it, on a piano: every part, whatever instrument the ABC asks for. Pressing it again stops it. The reader starts it: a browser lets audio start only from the reader's click. **`play=false`** shows the music without the button, to read and not to hear.
- **Colours and size** follow the page: notes and staves in the page's text colour, in light and dark, the score as wide as its box.
- **While it plays**, a cursor follows the tune: a line just before the notes being played, and those notes in a blue that stands out from the ink, as abcjs times them. `cursor` and `highlight`, each a CSS colour, set the line's and the notes' colours, on a block's fence (`{cursor="#d1242f" highlight="#d1242f"}`) or a leaf; one the browser can't read leaves the blue. It clears when the tune ends or is stopped. A reader who prefers reduced motion gets the notes marked without the moving line.
- **On paper** the score prints and its play button and cursor don't.
- **A block abcjs can't read** (it finds no tune, or warns about the ABC) shows its ABC, and the host reports abcjs's first warning as W118 (an editor shows it on the block); the score draws again once the ABC is fixed.

## Playing offline

abcjs's synthesizer fetches each note's sound from a sound font on the web, which a strict frame refuses. The pack ships the sound instead: FluidR3's acoustic grand piano, one note in three across the 88 keys (30 notes, 0.9 MB as base64), in its module. When the reader presses play, the frame decodes them with Web Audio, makes each note between by shifting its neighbour a semitone, and puts the whole keyboard in abcjs's note cache, so the synthesizer finds every note there. `node scripts/piano.ts` writes `src/piano.ts` from the sound font at a pinned commit, checked against its hash.

## Size

`dist/music-abc.js` is 1.42 MB minified (measured 2026-12-07): abcjs and the piano, in one file, so a host can load it by URL or as text. A host fetches it once per version, and only for documents that import it. `@compmd/registry`'s default size cap is 10 MB.

## Licences

The pack is Apache 2.0. `dist/LICENSES.md` lists what its module bundles from npm: abcjs (MIT). The piano is from the FluidR3_GM SoundFont, under the Creative Commons Attribution 3.0 licence; `THIRD-PARTY-NOTICES.md` credits it and says where it comes from and what the pack changed.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/music-abc dev     # the test page, demo.comp.md in host mode, each tune in a strict frame, with a light and dark switch
pnpm --dir compmd-packs/music-abc test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/music-abc lint    # the type check
```

The build, its checks and the test page are [`@compmd/pack`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/pack/README.md)'s, as for any pack: the pack holds its component (`src/music-abc.ts`, on `draw`), the player (`src/player.ts`), the keyboard made from the sound font (`src/notes.ts`), its signature, `demo.comp.md` and its tests. Its browser test (`test/`) presses play in the strict sandbox's frames, in Chrome and WebKit.

## Releases

The pack has its own version; a new abcjs is a new version of the pack. `cargo make release-packs` tags it `music-abc-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/music-abc@1`.
- **0.2.0:** a cursor follows the tune while it plays, in the colours `cursor` and `highlight` give, and `play=false` leaves the play button out.
- **0.1.1:** a picture for the pack index, `preview.png`.
- **0.1.0:** the first version.
