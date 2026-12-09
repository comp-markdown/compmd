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

5. **`guitar-tab`: alphaTab's own player, its synth on the frame's thread (proposed in round 4, CR-413 c12).** A Guitar Pro file says much that ABC can't: bends, slides, hammer-ons, vibrato, palm mutes, dead notes, brush strokes. alphaTab's player (alphaSynth) plays them all from the score it already read. Its MIDI generator has a handler for each, and it runs a SoundFont synth. Nothing is converted and nothing is mapped back: alphaTab's own cursor follows its own timing. Its player normally synthesizes in a web worker, which a strict frame can't start. The pack replaces the one method that makes the player (`api.uiFacade.createWorkerPlayer`) with alphaTab's synth class made on the frame's thread (`new synth.AlphaSynth(new synth.AlphaSynthScriptProcessorOutput(), 500)`, both public exports), then turns the player on (`updateSettings`). It loads the SoundFont from the pack's bytes (`loadSoundFont`), so nothing is fetched. (*alphaTab's player*, below, has what was checked.)
   - **The cursor:** alphaTab's, with `enableCursor`: a bar cursor, a beat cursor moving through the beat, and the notes playing highlighted (`.at-highlight`), in the scheme's colours as the rest of the drawing.
   - **The sounds:** the SoundFont alphaTab ships, Sonivox (General MIDI: guitars and a piano among them, 1.35 MB as `.sf2`, 0.98 MB as `.sf3`), in the library pack (settled 1). The file's own instrument plays, a steel-string guitar for most tabs; `sound=piano` asks for the piano.
   - **The risk:** `createWorkerPlayer` is a method of alphaTab's own, not documented as a place to hook. A version of alphaTab that changes it breaks playing, and the page test in Chrome and WebKit catches that on the upgrade. Asking alphaTab upstream for a main-thread player setting would remove the hook.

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
| `guitar-tab`: Greensleeves (Guitar Pro), a pentatonic run (MusicXML), alphaTex with a two-note chord and a rest | Each file read by alphaTab's `ScoreLoader` and written as ABC from beats' `playbackDuration` (dotted notes and the chord included). Every note's event mapped to its beat; rests have events and no part, so the cursor waits on the last beat. alphaTab drew the Greensleeves score, and `boundsLookup.findBeat` gave the place of all 18 beats written. It works, but plays a bend or a slide as a plain note: decision 5 now uses alphaTab's player instead (*alphaTab's player*, below). |

Two things the examples settled for the writers: abcjs may start a note's text at the space before it, so a component maps an event to the part whose text starts there or just after; and the chord's lengths warn, as decision 3 says. Not checked: ties and grace notes (none in these files), repeats, and how any of it sounds; those are for the packs' own tests and an ear.

## alphaTab's player

Checked on 2026-12-09 for CR-413 c12, in guitar-tab's own strict frame on its test page, in Chrome and WebKit, with the pack built with the player as decision 5 says:

- **As alphaTab ships it, it doesn't start:** `useWorkers: false` moves only the layout off workers. The player still starts a worker for its synth, and alphaTab's core build has none to start ("Failed to create worker for synthesizing audio").
- **With the synth made on the frame's thread, it plays:** the SoundFont loaded from the pack's bytes, the player was ready at once, and `play()` from the reader's click played Greensleeves. 2.8 s in, it was at tick 4013, the beat cursor had moved from x = 110 to 249 and on to the second bar, and the notes playing were highlighted. Nothing was fetched and the frame's policy refused nothing.
- **The techniques:** an alphaTex line with a bend, a slide, a hammer-on, vibrato, a strum down and up, a palm mute and a dead note was read with each on its note or beat. Its MIDI had 106 of alphaTab's per-note pitch-bend events, against 20 for Greensleeves, which has none: the bend, slide and vibrato are played.
- **How Songsterr does it:** Songsterr doesn't publish its player's workings. Its app names a "Realistic Guitar Engine", and its help describes playback synthesized from the tab, a track per instrument and a mixer. That is what alphaTab's player is: a SoundFont synth driven by the score, with a cursor and a track per instrument. Songsterr's sound is its own samples. Ours would be Sonivox's, as alphaTab's own site plays.
- Not checked: how it sounds, `.sf3` (smaller, Vorbis inside) against `.sf2`, and the main thread's load with several tabs playing at once.

## Question for the maintainer (round 4)

**`chord` and `chord-sheet`: abcjs, or alphaTab's player too?** With guitar-tab on alphaTab's player, the two others could write alphaTex instead of ABC and play through the same player. A chord is one beat of its strings with a brush down (`{bd}`). A sheet is its chords a bar each, its `{x_strum}` strokes as beats with brushes down and up, and accents as accents. That would give real up and down strums and accents (what decision 4 can't), the guitar's sound from the same SoundFont, and one player for the three guitar packs, music-abc staying on abcjs. The cost: alphaTab's core (about 1.5 MB) loaded by `chord` and `chord-sheet` too, through the library pack, where they would need only abcjs otherwise; and the alphaTex writers aren't checked yet as the ABC ones were. My recommendation: alphaTab's player for all three, once a chord and a sheet are checked the same way.

## Gaps

- `chord`'s strum depends on abcjs's timing of very short notes, to verify by ear (while it plays through abcjs).

## Tests

Unit tests, with abcjs's timing mocked: the ABC each component writes (a chord's voices, a sheet's bars and patterns) and each cursor's steps from a list of events. Each pack's page test in Chrome and WebKit: Play plays (for guitar-tab, alphaTab's player made on the frame's thread, which catches an alphaTab upgrade that breaks the hook), the cursor moves and the right parts are marked, Stop clears them, nothing is refused, and nothing shows on paper.

## What changes

- `compmd-packs/abc-player`: the new library pack, with abcjs, the piano and the guitar, and its publishing and index listing. With decision 5, the Sonivox SoundFont for alphaTab's player too, in this library pack or a second one (to settle with the question above).
- `compmd-packs/music-abc`: the player moved to the library pack, and the `sound` param.
- `compmd-packs/chord`, `chord-sheet`: an ABC writer, a cursor, a play button and the `sound` param each; `guitar-tab`: alphaTab's player on the frame's thread, its cursor, a play button and the `sound` param; a new minor version each, their READMEs and signatures.
- `chord-sheet` reads `{time}` too, which it skips now; its demo's `{tempo: 3/4}` becomes `{time: 3/4}`, the metre it means.
- CMD-621: skipped, pointing to this task.
