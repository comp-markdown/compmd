# @comp-markdown/chord

A [CompMD](https://compmd.dev/) pack that draws guitar and ukulele chord diagrams in any document that imports it, with no support from the host: from a chord's name as people write it (`Am7`, `A-7`, `F#dim`, `C/E`), or from a fingering in frets. It bundles [svguitar](https://github.com/omnibrain/svguitar) 2.11.0, which draws the diagram as SVG, and [chord-symbol](https://github.com/no-chris/chord-symbol) 4.0.0, which reads and transposes the names, as one module, which runs in the host's strict sandbox and fetches nothing. The voicings are [chords-db](https://github.com/tombatossals/chords-db) 0.5.1's, from the library pack [`@comp-markdown/chord-shapes`](https://github.com/comp-markdown/compmd/blob/main/compmd-packs/chord-shapes/README.md), which the packs that draw chords share.

A host offers the library to the frames: it installs `@comp-markdown/chord-shapes` (npm installs it with the pack, as a peer dependency) and names it in its configuration's `libraries`. A host without it renders the diagrams' fallbacks, and reports why as W121.

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/chord@0"
      names: [chord]
---

:: chord[A minor seventh: x02010] {name=Am7}
```

- **`name`** draws chords-db's most usual voicing of the chord; `voicing=2` and on are others, up the neck. chord-symbol reads the name by its notes, so `Am7`, `Amin7` and `A-7` are the same chord.
- **`transpose`** moves a named chord by semitones, for a capo or another key; the title names the chord it moves to.
- **`frets`** draws a fingering as written, from the lowest string: `x32010`, or `x 10 12 12 11 10` once a fret has two digits. `name` titles it.
- **`instrument`** is `guitar` (standard tuning, the default) or `ukulele` (G C E A).
- **The text in `[…]`** is the diagram's text alternative, and what a reader without the pack sees: write the chord and its frets.
- **Colours and size** follow the page: the diagram in the page's text colour, in light and dark, 8rem wide unless a use says otherwise. It prints as drawn.
- **A name it can't read**, or a chord chords-db has no voicing of, shows its fallback, and the host reports why as W118.

## Size

`dist/chord.js` is 222 KB minified (measured 2026-12-10): svguitar with svg.js and Rough.js, and chord-symbol with the lodash functions it uses, in one file, so a host can load it by URL or as text. The voicings, 453 KB, are the library's. A host fetches each once per version, and only for documents that import the pack.

Each use draws in a strict frame of its own, so each frame runs the module. A frame files the instrument's voicings by chord once, at the first diagram it draws, and then reads only the chord it draws: on the test page, its diagrams draw in 0.65 s in Chrome, as they did when the voicings were filed at build time.

## Licences

The pack is Apache 2.0. `dist/LICENSES.md` lists what its module bundles from npm: svguitar, chord-symbol and lodash, all MIT. chords-db, MIT too, comes with the library.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/chord dev     # the test page, demo.comp.md in host mode, each diagram in a strict frame, with a light and dark switch
pnpm --dir compmd-packs/chord test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/chord lint    # the type check
```

The build, its checks and the test page are [`@compmd/pack`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/pack/README.md)'s, as for any pack: the pack holds its component (`src/chord.ts`, on `draw`), the lookup of a name (`src/chord-book.ts`) among the library's voicings, filed by chord (`src/chord-shape.ts`, `src/voicings.ts`), the fingering's reader (`src/fingering.ts`), the voicing as svguitar draws it (`src/diagram.ts`), its signature, `demo.comp.md` and its tests.

## Releases

The pack has its own version. `cargo make release-packs` tags it `chord-v<version>` and publishes it from CI (`RELEASING.md`).

- **0.2.0:** chords-db's voicings come from the library pack `@comp-markdown/chord-shapes`, which a host offers, and the module is less than half its size.
- **0.1.1:** a picture for the pack index, `preview.png`.
- **0.1.0:** the first version.
