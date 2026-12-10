# @comp-markdown/chord-shapes

A [CompMD](https://compmd.dev/) library pack: [chords-db](https://github.com/tombatossals/chords-db)'s guitar and ukulele chords (MIT), built as one module that packs share, so a document with `chord` and `chord-sheet` loads them once. Its version is chords-db's.

## Use it in a pack

1. `npm install -D @comp-markdown/chord-shapes`.
2. Add it to the pack's `peerDependencies`: `"@comp-markdown/chord-shapes": "^0.5.1"`. The pack's build leaves it out of the bundle.
3. Import it by that name: `import { guitar, ukulele } from "@comp-markdown/chord-shapes"`, each chords-db's file for that instrument (`chords`, by key, each with its `positions`).

A host offers it to the frames in its configuration's `libraries`. It gives every pack in a document one version: the newest that every pack's range matches.
