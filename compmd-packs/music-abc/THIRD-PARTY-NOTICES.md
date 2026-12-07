# The music-abc pack's notices

The pack's module (`dist/music-abc.js`) bundles [abcjs](https://github.com/paulrosen/abcjs) 6.7.3 (MIT), which
`dist/LICENSES.md` lists, and the sound font below.

## The sound font

The piano the pack plays is from the Fluid Release 3 General MIDI SoundFont (FluidR3_GM), by Frank Wen and its
contributors, under the [Creative Commons Attribution 3.0 licence](https://creativecommons.org/licenses/by/3.0/us/).
Its acoustic grand piano, rendered to one mp3 per note by
[gleitz/midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts/tree/044fab8e1456bfafc5776e86dfd6bb8697149aef/FluidR3_GM)
(at the commit `044fab8e1456bfafc5776e86dfd6bb8697149aef`), is trimmed by this pack to one note in three
(`scripts/piano.ts`, which writes `src/piano.ts`); the notes between are made from those when a tune plays, by
shifting each a semitone. That trimming and shifting are this pack's changes; the recordings are otherwise as
released.
