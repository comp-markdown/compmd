# @comp-markdown/chord-shapes

A [CompMD](https://compmd.dev/) library pack: [chords-db](https://github.com/tombatossals/chords-db)'s guitar and ukulele chords (MIT), found by a chord's name as people write it, through [chord-symbol](https://github.com/no-chris/chord-symbol) (MIT), built as one module that packs share, so a document with `chord` and `chord-sheet` loads them once and both find a chord the same way. It holds chords-db 0.5.1 and chord-symbol 4.0.0.

## Use it in a pack

1. `npm install -D @comp-markdown/chord-shapes`.
2. Add it to the pack's `peerDependencies`: `"@comp-markdown/chord-shapes": "^1.0.0"`. The pack's build leaves it out of the bundle.
3. Import it by that name. Its types come with it (`index.d.ts`).
   - `chordNamed(name, instrument, transpose)`: the chord `name` (`Am7`, `A-7`, `Amin7`, `C/E`), moved `transpose` semitones, on `"guitar"` or `"ukulele"`: its `title`, and chords-db's `voicings` of it, the most usual first. It throws on a name chord-symbol can't read, or a chord chords-db has no voicing of.
   - `guitar` and `ukulele`: chords-db's file for each instrument (`chords`, by key, each with its `positions`).

A host offers it to the frames in its configuration's `libraries`. It gives every pack in a document one version: the newest that every pack's range matches.

## Size

`dist/index.js` is 503 KB minified (measured 2026-12-10): chords-db's two files, and chord-symbol with what it uses.
