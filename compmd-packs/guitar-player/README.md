# @comp-markdown/guitar-player

A [CompMD](https://compmd.dev/) library pack: [alphaTab](https://github.com/CoderLine/alphaTab)'s core, which reads, draws and plays guitar tabs and scores, with the Sonivox SoundFont in the module, so a strict frame, which fetches nothing, can play. One module that the packs playing guitar share, so a document with several of them loads it once. Its version is alphaTab's.

## Use it in a pack

1. `npm install -D @comp-markdown/guitar-player`.
2. Add it to the pack's `peerDependencies`: `"@comp-markdown/guitar-player": "^1.9.0"`. The pack's build leaves it out of the bundle.
3. Import alphaTab from it by that name, as from `@coderline/alphatab/core`: `import { AlphaTabApi, synth } from "@comp-markdown/guitar-player"`.

It adds two things to alphaTab's core:

- **`frameSynth()`**, alphaTab's synth made on the frame's thread with the SoundFont loaded, ready at once. alphaTab makes its synth in a web worker, which a strict frame can't start. Give it to alphaTab's own player (`api.uiFacade.createWorkerPlayer = frameSynth`, then turn the player on), or play a MIDI file on it yourself. The synth's audio waits for the reader: call `play()` from their click.
- **`soundFont()`**, the SoundFont's bytes, for a synth of your own.

A host offers it to the frames in its configuration's `libraries`. It gives every pack in a document one version: the newest that every pack's range matches.

## Size

`dist/index.js` is 2.6 MB minified (measured 2026-12-10): alphaTab's core, and the SoundFont (0.98 MB as `.sf3`, Vorbis inside) as base64. alphaTab reads the SoundFont's index when it loads, in about a millisecond, and decodes each sample the first time it plays.

## Licences

The pack is Apache 2.0. `dist/LICENSES.md` lists alphaTab (MPL-2.0); `THIRD-PARTY-NOTICES.md` has the SoundFont's notice (Apache 2.0).
