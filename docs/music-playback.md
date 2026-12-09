# Playing the music packs

**Status: proposed (2026-12-09), for review with the maintainer (CMD-650); its questions settled and each decision checked on examples in Chrome and WebKit the same day ([Feasibility](#feasibility)).** How `chord`, `chord-sheet` and `guitar-tab` play, as `music-abc` does: a play button the reader presses, offline, and while it plays a cursor where the playback is. Settled with the maintainer on 2026-12-08: everything plays through abcjs, on music-abc's piano first, with a default tempo. This document says how each component writes what it plays as ABC, how its cursor follows, and what is still to decide. It also settles CMD-621, a guitar synth for chord-sheet.

## Proposed decisions

1. **Each component writes ABC and plays it with abcjs, as music-abc does.** It writes a tune in ABC text from its own model: notes, chords, tempo, metre. abcjs reads that text without drawing it (`renderAbc("*", …)`), and its synth plays it on the piano or the guitar the library pack ships (settled 1 and 2), from the note cache, so nothing is fetched. The reader's click starts it, as browsers require. Nothing new reaches the network or the strict frame's policy.

2. **The cursor follows abcjs's timing, mapped back through the ABC.** abcjs's `TimingCallbacks` gives each event with `startChar` and `endChar`, its place in the ABC text. While writing the ABC, a component records which of its own parts each stretch of text came from: a string of a chord, a chord of the sheet, a beat of the tab. The cursor marks the part an event names. So the cursor keeps abcjs's time exactly, with no second clock.

3. **`chord`: one strum, each string a voice.** The chord's notes come from its voicing: the string's open pitch (E A D G B E, or G C E A for a ukulele) plus the fret, with `-1` strings left out. Each string is a voice of its own (`V:1` to `V:6`), with `L:1/128`, starting after a rest of one 128th note per string below it (`z2 =D,126`). That is a down-strum of 18.75 ms a string at the default tempo, the notes ringing together. Each voice's event lights its string's dot on the diagram, low to high, and the diagram clears at the end. abcjs has no rolled chord in its synth, so the voices do the strum. abcjs warns that lengths such as 127/128 can't be drawn as one note; the tune is never drawn, so the pack ignores the warnings of the ABC it writes. Still to hear: that it sounds like a strum, not a chord.

4. **`chord-sheet`: the chords as chord symbols, abcjs's accompaniment playing them.** Each chord is a chord symbol over an invisible rest (`"G"x4 |`), a bar each. abcjs's accompaniment plays them: it reads the chord's name (`G7`, `C/E`) and voices it, with a bass note and the chord, in the metre's pattern (boom-chick). `{x_strum}` becomes a `%%MIDI gchord` pattern (*Strums*, below). The chords are named as the sheet shows them, so `transpose` and the reader's capo choice play what they draw. The pack needs no voicing tables, so it stays small apart from the player.
   - **Timing:** ChordPro places a chord on a syllable, not a beat (CMD-621's point). So each chord lasts one bar of `{time}` (4/4 without it), at `{tempo}`. A `{start_of_grid}` part counts its own bars. The README says it is for practising the changes, not a recording.
   - **The cursor:** the chord playing and its lyric line marked, the sheet scrolled to keep the line in view.
   - **Strums.** abcjs plays a `gchord` pattern one character an eighth of the bar: a bar has 8 × beats ÷ beat's note eighths (8 in 4/4, 6 in 3/4 and 6/8), a character past them is dropped, and each chord sounds for half a beat (abcjs 6.7.3's `chord-track.js`, and the examples below). A `{x_strum}` of *n* strokes, spaces ignored, becomes a pattern as follows:
     - **The strokes fit the bar's eighths** (*n* divides them): each stroke takes eighths ÷ *n* of them, its character first and `z` for the rest. `D` and `U` are both `c` (the chord), except that the bar's first stroke is `b` (the bass with the chord), as abcjs's own patterns start on a bass; `-` and `.` are `z`. abcjs strikes every chord the same way, so up and down sound alike, and an accent (`>`) is drawn but not heard.
     - **They don't** (*n* doesn't divide the eighths, or there are more strokes than eighths, as with 16ths): one strum per chord, `b` and the bar's other eighths `z`. The README says so.
     - **No `{x_strum}`:** abcjs's own pattern for the metre (`fzczfzcz` in 4/4).
     - **Where it applies:** the pattern under the heading plays for every part, and a part's own pattern (at its top) for that part. The pack writes a `%%MIDI gchord` line before each part's first bar: the part's, else the heading's, else abcjs's own for the metre written out (`fzczfzcz`), since a pattern lasts until the next and abcjs skips a line with no characters. A song with no pattern anywhere writes no line.

     | `{x_strum}` | Metre | Eighths | Pattern | |
     |---|---|---|---|---|
     | `D - D U` | 4/4 | 8 | `bzzzczcz` | 4 strokes, 2 eighths each |
     | `D D U U D U D U` | 4/4 | 8 | `bccccccc` | 8 strokes, one eighth each |
     | `>D - D U D U` (the demo's) | 3/4 | 6 | `bzcccc` | 6 strokes; the accent drawn only |
     | `D DU` | 3/4 | 6 | `bzczcz` | 3 strokes, 2 eighths each |
     | `D DU` | 4/4 | 8 | `bzzzzzzz` | 3 don't divide 8: one strum per chord |
     | `D - U D - U` | 6/8 | 6 | `bzcczc` | 6 strokes, one eighth each |
     | `dudu.` | 4/4 | 8 | `bzzzzzzz` | 5 don't divide 8: one strum per chord |
     | 16 strokes | 4/4 | 8 | `bzzzzzzz` | more strokes than eighths |
     | a verse with `D - D U`, a chorus with `D D U U D U D U` | 4/4 | 8 | `bzzzczcz`, then `bccccccc` | a line before each part's first bar |
     | none | 4/4 | 8 | abcjs's `fzczfzcz` | no line written |

5. **`guitar-tab`: alphaTab's score written as ABC.** alphaTab reads the Guitar Pro, MusicXML or alphaTex file as it does now, and the pack writes the score it read as ABC: each bar's beats with their notes (a string's open pitch plus the fret), their durations (dots and tuplets included), the tempo and the metre. The first track plays, as drawn; repeats are written out. alphaTab's own player is left off: it needs a SoundFont of its own and a worker, which the strict frame refuses, and the decision is abcjs.
   - **The cursor:** alphaTab's layout gives each beat's place (`boundsLookup.findBeat`). A line is drawn over the score at the beat playing, and a mark on each fret number sounding, in an overlay the pack owns, so alphaTab's drawing isn't touched.

6. **The tempo, by default 100 beats a minute** (a quarter note) when the component gives none: `chord-sheet` without `{tempo}`, `guitar-tab` with no tempo in its file, `chord` always. abcjs's default is 180, too fast for practising.

7. **The same checks for each, as music-abc:** no button and no cursor on paper; for a reader who prefers reduced motion, the marks without a moving line; the colours from the scheme, the same blue as music-abc. `cursor` and `highlight` params as music-abc's, for a document that wants others.

8. **CMD-621 is done by this task, and skipped.** Its guitar synth (Karplus-Strong) would sound more like a guitar and add only a few KB, but it is a second way to play, which decision 1 rules out. Its timing points are decision 4's.

## Settled with the maintainer (CR-413)

1. **A library pack, `@comp-markdown/abc-player`**, which `music-abc` and the three import ([sharing library packs](sharing-library-packs.md), accepted, implemented). The player is abcjs (about 540 KB) and its sounds; a pack is one file, so a copy in each would load with every music pack whether the reader plays or not. A document with several music packs loads the library once per frame level. It's the first library pack, so its publishing and index listing are new work too.
2. **Both sounds, the author chooses.** A `sound` param on each of the four, `piano` (the default) or `guitar`. The guitar is the same source's `acoustic_guitar_steel`, about 900 KB more in the library pack, put in the synth's note cache as the piano is and played with `%%MIDI program 25`.
3. **`chord-sheet` plays abcjs's accompaniment:** block chords in the metre's pattern, not up and down strums, which would need voicings (chords-db's 480 KB that `chord` has) and decision 3's voices per stroke.

## Feasibility

Checked on 2026-12-09 in Chrome and WebKit (CR-413 c1), with a page that wrote each component's ABC as decisions 3 to 5 say, read it with abcjs without drawing, mapped abcjs's timing events back, listed the notes abcjs's synth schedules (`setUpAudio`), and rendered each tune to audio from music-abc's piano. Both browsers gave the same results, with no errors and nothing fetched after the page loaded (the one request was alphaTab's font, a `blob:` URL).

| Example | What it showed |
|---|---|
| `chord`: G (320003), D (xx0232), a ukulele's C (0003) | One event a string, 18.75 ms apart, each mapped to its string; muted strings left out; the ukulele's re-entrant G first, as strummed. Notes scheduled at 0, 1/128, 2/128 … of a whole note. Rendered to audio (peak 0.75 for G). |
| `chord-sheet`: two parts, 12 chords, two patterns | An event for each chord's invisible rest, mapped to its chord: the cursor needs nothing more. Every chord voiced right, `C/E` with E in the bass, `F#m7b5`, `Bb`, `Dsus4`, `Cadd9`, `A7sus4`, `G6` and `E7#9` too. The second part's `%%MIDI gchord` line changed the pattern from its first bar. |
| `guitar-tab`: Greensleeves (Guitar Pro), a pentatonic run (MusicXML), alphaTex with a two-note chord and a rest | Each file read by alphaTab's `ScoreLoader` and written as ABC from beats' `playbackDuration` (dotted notes and the chord included). Every note's event mapped to its beat; rests have events and no part, so the cursor waits on the last beat. alphaTab drew the Greensleeves score, and `boundsLookup.findBeat` gave the place of all 18 beats written. |

Two things the examples settled for the writers: abcjs may start a note's text at the space before it, so a component maps an event to the part whose text starts there or just after; and the chord's lengths warn, as decision 3 says. Not checked: ties and grace notes (none in these files), repeats, and how any of it sounds; those are for the packs' own tests and an ear.

## Gaps

- A tab's bends, slides and hammer-ons play as plain notes: ABC has no way to say them.
- `chord`'s strum and a tab's grace notes depend on abcjs's timing of very short notes, to verify by ear.

## Tests

Unit tests, with abcjs's timing mocked: the ABC each component writes (a chord's voices, a sheet's bars and patterns, a tab's beats) and each cursor's steps from a list of events. Each pack's page test in Chrome and WebKit: Play plays, the cursor moves and the right parts are marked, Stop clears them, nothing is refused, and nothing shows on paper.

## What changes

- `compmd-packs/abc-player`: the new library pack, with abcjs, the piano and the guitar, and its publishing and index listing.
- `compmd-packs/music-abc`: the player moved to the library pack, and the `sound` param.
- `compmd-packs/chord`, `chord-sheet`, `guitar-tab`: an ABC writer, a cursor, a play button and the `sound` param each, a new minor version each, their READMEs and signatures.
- `chord-sheet` reads `{time}` too, which it skips now; its demo's `{tempo: 3/4}` becomes `{time: 3/4}`, the metre it means.
- CMD-621: skipped, pointing to this task.
