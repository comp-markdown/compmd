# @comp-markdown/chord

A [CompMD](https://compmd.dev/) pack that draws guitar and ukulele chord diagrams in any document that imports it, with no support from the host: from a chord's name as people write it (`Am7`, `A-7`, `F#dim`, `C/E`), or from a fingering in frets. It bundles [svguitar](https://github.com/omnibrain/svguitar) 2.11.0, which draws the diagram as SVG, as one module, which runs in the host's strict sandbox and fetches nothing. The voicings are [chords-db](https://github.com/tombatossals/chords-db) 0.5.1's, found by the chord's name through [chord-symbol](https://github.com/no-chris/chord-symbol) 4.0.0, which reads and transposes the names, both from the library pack [`@comp-markdown/chord-shapes`](https://github.com/comp-markdown/compmd/blob/main/compmd-packs/chord-shapes/README.md), which the packs that draw or play chords share. A play button strums the chord on alphaTab's synth and SoundFont, from the library pack [`@comp-markdown/guitar-player`](https://github.com/comp-markdown/compmd/blob/main/compmd-packs/guitar-player/README.md), which the packs that play guitar share.

A host offers the libraries to the frames: it installs `@comp-markdown/chord-shapes` and `@comp-markdown/guitar-player` (npm installs them with the pack, as peer dependencies) and names them in its configuration's `libraries`. A host without them renders the diagrams' fallbacks, and reports why as W121.

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/chord@1"
      names: [chord]
---

:: chord[A minor seventh: x02010] {name=Am7}
```

- **`name`** draws chords-db's most usual voicing of the chord; `voicing=2` and on are others, up the neck. chord-symbol reads the name by its notes, so `Am7`, `Amin7` and `A-7` are the same chord.
- **`transpose`** moves a named chord by semitones, for a capo or another key; the title names the chord it moves to.
- **`frets`** draws a fingering as written, from the lowest string: `x32010`, or `x 10 12 12 11 10` once a fret has two digits. `name` titles it.
- **`instrument`** is `guitar` (standard tuning, the default) or `ukulele` (G C E A).
- **The text in `[…]`** is the diagram's text alternative, and what a reader without the pack sees: write the chord and its frets.
- **Colours and size** follow the page: the diagram in the page's text colour, in light and dark, 8rem wide unless a use says otherwise. It prints as drawn, without its button.
- **It plays:** the play button under the diagram strums the chord once, down, low string to high, offline, at 80 beats a minute: a quarter note, or as long as **`duration`** says (`double`, `whole`, `half`, `quarter`, `eighth` or `sixteenth`). Each string's mark (its dot, its barre, or the circle over an open string) lights in a blue as it sounds, and all clear at the end or on Stop. The synth reports the notes in batches, so the strings light in two or three steps rather than one by one. **`play=false`** shows the diagram without the button, to read and not to hear.
  - **`sound`** is `piano` (the default) or `guitar`, the steel-string guitar, a ukulele's chords too.
  - **`highlight`** colours the sounding strings, a CSS colour, as `music-abc`'s; a blue for the scheme without it.
- **A name it can't read**, or a chord chords-db has no voicing of, shows its fallback, and the host reports why as W118.

## Size

`dist/chord.js` is 175 KB minified (measured 2026-12-10): svguitar with svg.js and Rough.js, in one file, so a host can load it by URL or as text. The voicings and the lookup by name, 503 KB, are one library's; alphaTab and its SoundFont, 2.6 MB, the other's. A host fetches each once per version, and only for documents that import the pack.

Each use draws in a strict frame of its own, so each frame runs the module. A frame files the instrument's voicings by chord once, at the first diagram it draws, and then reads only the chord it draws: on the test page, its diagrams draw in 0.65 s in Chrome, as they did when the voicings were filed at build time.

## Licences

The pack is Apache 2.0. `dist/LICENSES.md` lists what its module bundles from npm: svguitar, MIT. chords-db and chord-symbol, MIT too, come with the library.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/chord dev     # the test page, demo.comp.md in host mode, each diagram in a strict frame, with a light and dark switch
pnpm --dir compmd-packs/chord test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/chord lint    # the type check
```

The build, its checks and the test page are [`@compmd/pack`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/pack/README.md)'s, as for any pack: the pack holds its component (`src/chord.ts`, on `draw`, which finds a named chord with the library's `chordNamed`), the fingering's reader (`src/fingering.ts`), the voicing as svguitar draws it (`src/diagram.ts`), the strum as alphaTex (`src/strum.ts`), its playing (`src/player.ts`, `src/play-button.ts`) and the strings' marks (`src/string-marks.ts`), its signature, `demo.comp.md` and its tests.

## Releases

The pack has its own version. `cargo make release-packs` tags it `chord-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/chord@1`.
- **0.3.0:** the chord plays, strummed on the library pack `@comp-markdown/guitar-player`, its strings lit as they sound: `play`, `sound`, `duration` and `highlight` params. A chord's name is looked up by the library pack `@comp-markdown/chord-shapes`, which `chord-sheet` shares, and the module is 175 KB.
- **0.2.0:** chords-db's voicings come from the library pack `@comp-markdown/chord-shapes`, which a host offers, and the module is less than half its size.
- **0.1.1:** a picture for the pack index, `preview.png`.
- **0.1.0:** the first version.
