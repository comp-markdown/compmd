# Playing the music packs

**Status: proposed (2026-12-09), for review with the maintainer (CMD-650).** How `chord`, `chord-sheet` and `guitar-tab` play, as `music-abc` does: a play button the reader presses, offline, and while it plays a cursor where the playback is. Settled with the maintainer on 2026-12-08: everything plays through abcjs, on music-abc's piano first, with a default tempo. This document says how each component writes what it plays as ABC, how its cursor follows, and what is still to decide. It also settles CMD-621, a guitar synth for chord-sheet.

## Proposed decisions

1. **Each component writes ABC and plays it with abcjs, as music-abc does.** It writes a tune in ABC text from its own model: notes, chords, tempo, metre. abcjs reads that text without drawing it (`renderAbc("*", …)`), and its synth plays it on the piano music-abc ships, from the note cache, so nothing is fetched. The reader's click starts it, as browsers require. Nothing new reaches the network or the strict frame's policy.

2. **The cursor follows abcjs's timing, mapped back through the ABC.** abcjs's `TimingCallbacks` gives each event with `startChar` and `endChar`, its place in the ABC text. While writing the ABC, a component records which of its own parts each stretch of text came from: a string of a chord, a chord of the sheet, a beat of the tab. The cursor marks the part an event names. So the cursor keeps abcjs's time exactly, with no second clock.

3. **`chord`: one strum, each string a voice.** The chord's notes come from its voicing: the string's open pitch (E A D G B E, or G C E A for a ukulele) plus the fret, with `-1` strings left out. Each string is a voice of its own (`V:1` to `V:6`), starting after a rest of one 128th note per string below it. That is a down-strum of about 20 ms a string at the default tempo, the notes ringing together. Each voice's event lights its string's dot on the diagram, low to high, and the diagram clears at the end. abcjs has no rolled chord in its synth, so the voices do the strum. To verify while building: that a 128th-note offset sounds like a strum, not a chord.

4. **`chord-sheet`: the chords as chord symbols, abcjs's accompaniment playing them.** Each chord is a chord symbol over an invisible rest (`"G"x4 |`), a bar each. abcjs's accompaniment plays them: it reads the chord's name (`G7`, `C/E`) and voices it, with a bass note and the chord, in the metre's pattern (boom-chick). `{x_strum}` becomes a `%%MIDI gchord` pattern, the strokes on the beats it marks. The chords are named as the sheet shows them, so `transpose` and the reader's capo choice play what they draw. The pack needs no voicing tables, so it stays small apart from the player.
   - **Timing:** ChordPro places a chord on a syllable, not a beat (CMD-621's point). So each chord lasts one bar of `{time}` (4/4 without it), at `{tempo}`. A `{start_of_grid}` part counts its own bars. The README says it is for practising the changes, not a recording.
   - **The cursor:** the chord playing and its lyric line marked, the sheet scrolled to keep the line in view.

5. **`guitar-tab`: alphaTab's score written as ABC.** alphaTab reads the Guitar Pro, MusicXML or alphaTex file as it does now, and the pack writes the score it read as ABC: each bar's beats with their notes (a string's open pitch plus the fret), their durations (dots and tuplets included), the tempo and the metre. The first track plays, as drawn; repeats are written out. alphaTab's own player is left off: it needs a SoundFont of its own and a worker, which the strict frame refuses, and the decision is abcjs.
   - **The cursor:** alphaTab's layout gives each beat's place (`boundsLookup.findBeat`). A line is drawn over the score at the beat playing, and a mark on each fret number sounding, in an overlay the pack owns, so alphaTab's drawing isn't touched.

6. **The tempo, by default 100 beats a minute** (a quarter note) when the component gives none: `chord-sheet` without `{tempo}`, `guitar-tab` with no tempo in its file, `chord` always. abcjs's default is 180, too fast for practising.

7. **The same checks for each, as music-abc:** no button and no cursor on paper; for a reader who prefers reduced motion, the marks without a moving line; the colours from the scheme, the same blue as music-abc. `cursor` and `highlight` params as music-abc's, for a document that wants others.

8. **CMD-621 is done by this task, and skipped.** Its guitar synth (Karplus-Strong) would sound more like a guitar and add only a few KB, but it is a second way to play, which decision 1 rules out. Its timing points are decision 4's.

## Questions for the maintainer

1. **One copy of the player in each pack, or a library pack?** The player is abcjs (about 540 KB) and the piano (876 KB of base64 MP3s), about 1.4 MB, 1 MB gzipped. A pack is one file, so it loads with the pack whether the reader plays or not.
   - **A copy in each:** simple, works today. `chord-sheet` grows from 12 KB to about 1.4 MB, `chord` from 0.5 to 1.9 MB, `guitar-tab` from 1.7 to 3.1 MB.
   - **A library pack**, `@comp-markdown/abc-player`, which `music-abc` and the three import ([sharing library packs](sharing-library-packs.md), accepted, implemented): a document with several music packs loads it once per frame level. It's the first library pack, so its publishing and index listing are new work too.

   My recommendation: the library pack. A song with its chords and a tab would load the player three times otherwise.

2. **The piano for chords and strums, or a guitar's sound?** abcjs's guitar sound fonts (`acoustic_guitar_steel`) would be another ~900 KB shipped. My recommendation: the piano first, as agreed, and listen once it plays. A guitar can be a later version.

3. **`chord-sheet`'s strums:** abcjs's accompaniment plays block chords in the metre's pattern, not up and down strums. Real strums would need voicings, chords-db's 480 KB that `chord` has, and decision 3's voices per stroke. My recommendation: the accompaniment now, strums later if wanted.

## Gaps

- abcjs's `gchord` patterns are per tune, not per part: a song whose verses and chorus have different `{x_strum}` patterns gets one per part only if each part starts a new ABC section. To check while building.
- A tab's bends, slides and hammer-ons play as plain notes: ABC has no way to say them.
- `chord`'s strum and a tab's grace notes depend on abcjs's timing of very short notes, to verify by ear.

## Tests

Unit tests, with abcjs's timing mocked: the ABC each component writes (a chord's voices, a sheet's bars and patterns, a tab's beats) and each cursor's steps from a list of events. Each pack's page test in Chrome and WebKit: Play plays, the cursor moves and the right parts are marked, Stop clears them, nothing is refused, and nothing shows on paper.

## What changes

- `compmd-packs/music-abc`: the player (and the piano) moved to the library pack, or shared as a module the others copy.
- `compmd-packs/chord`, `chord-sheet`, `guitar-tab`: an ABC writer, a cursor and a play button each, a new minor version each, their READMEs and signatures.
- CMD-621: skipped, pointing to this task.
