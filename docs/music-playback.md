# Playing the music packs

**Status: proposed (2026-12-09), for review with the maintainer (CMD-650); each decision checked on examples in Chrome and WebKit the same day ([Feasibility](#feasibility)). Round 5 (CR-413 c14): the three guitar packs play with alphaTab's player, music-abc staying on abcjs; its two questions settled with the maintainer the same day.** How `chord`, `chord-sheet` and `guitar-tab` play, as `music-abc` does: a play button the reader presses, offline, and while it plays a cursor where the playback is. Settled with the maintainer on 2026-12-08 and in CR-413: a default tempo, both a piano and a guitar for the author to choose, and, after round 4, alphaTab's player for the three guitar packs rather than abcjs. This document says what each component gives alphaTab to play and how its cursor follows. It also settles CMD-621, a guitar synth for chord-sheet.

## Proposed decisions

1. **The three guitar packs play with alphaTab's player; music-abc stays on abcjs** (settled with the maintainer, CR-413 c14). alphaTab's synth (alphaSynth) plays a score from a SoundFont, with the techniques a Guitar Pro file has and the up and down strums a sheet asks for. `guitar-tab` plays the score it reads and draws now; `chord` and `chord-sheet` write alphaTex from their own model, alphaTab reads it without drawing (`AlphaTexImporter`), and its MIDI generator and synth play it. The synth runs on the frame's thread (`new synth.AlphaSynth(new synth.AlphaSynthScriptProcessorOutput(), 500)`, a public export), since a strict frame starts no worker, and loads its SoundFont from the pack's bytes, so nothing is fetched. The reader's click starts it, as browsers require. `music-abc` keeps abcjs, which reads its ABC and draws it, with the cursor it has.

2. **The cursor follows alphaTab's timing.** `guitar-tab` uses alphaTab's own cursor (decision 5). `chord` and `chord-sheet` draw their own, from the synth's position: each `positionChanged` gives the tick playing, and the MIDI generator's `tickLookup.findBeat` the beat at that tick. While writing the alphaTex, a component records which of its parts each beat came from: the chord, a chord of the sheet with its lyric line. So the cursor keeps alphaTab's time, with no second clock. The synth reports its position and the notes it plays about every 93 ms (one audio buffer), so a mark can be up to that late.

3. **`chord`: one strum, a brush down.** The chord is one beat of a tab staff: each string's fret (`fret.string`, `-1` strings left out), for the guitar's or the ukulele's tuning, with a brush down (`{bd}`). alphaTab strums it low to high: on a whole note, 48 ticks a string, about 33 ms at 90 beats a minute. Each string's dot on the diagram lights as the synth reports its note (`midiEventsPlayed`, filtered to note-ons): in two or three steps, since a strum is shorter than three of the synth's reports. The diagram clears at the end.

4. **`chord-sheet`: the chords as tab beats, strummed down and up.** Each chord is a bar of `{time}` (4/4 without it) at `{tempo}`, its notes chords-db's first voicing of the chord on the tab staff, the shape `chord` draws, from the library pack of settled 4. ChordPro places a chord on a syllable, not a beat (CMD-621's point), so a chord lasts its bar; a `{start_of_grid}` part counts its own bars. The README says it is for practising the changes, not a recording.
   - **The chords shown are the chords played** (the maintainer's review of CMD-659, 2026-12-10): the button plays the chords the sheet shows for the menu's choice, as they are named, from the nut. A capo the reader chooses is heard (Silent Night with capo 1 plays A, D and E7, a semitone lower), and a song's own `{capo}` is a choice like any other. Played above the capo, the shapes would sound the same as written whatever the choice.
   - **Bar lines, `|` in a lyrics line** (the maintainer's review of CMD-659, 2026-12-10): lyrics can't say how long a chord lasts (in Twinkle each word is a bar of 2/4, and *twinkle* holds the C), so a song may mark its bars, `| [C]Twinkle, | twinkle, | [F]little | [C]star, |`. In a song with any, the chords in a bar share it evenly, each the strokes that start in its share (one strum down each when there are more chords than strokes); a bar with no chord holds the chord before it; a line's end isn't a bar line, and a `|` ending a line and one starting the next are one; what comes before the first `|` is a bar when it has a chord, and rests when it hasn't. Each `|` is drawn as a thin rule. A song without any plays a chord a bar.
   - **The cursor:** the chord playing and its lyric line marked, the sheet scrolled to keep the line in view.
   - **Strums.** A `{x_strum}` of *n* strokes, spaces ignored, becomes the bar's beats:
     - **The strokes divide the bar** into a note value alphaTab writes (*n* is 1, 2, 4, 8 or 16 in 4/4; 3, 6 or 12 in 3/4 and 6/8): each stroke a beat of that value. `D` is the chord with a brush down (`{bd}`), `U` with a brush up (`{bu}`), `-` and `.` a rest, and `>` before a stroke accents its notes (`{ac}`). Up and down sound different, and an accent is heard.
     - **They don't** (5 strokes in 4/4, or 3): one strum down per chord, a whole bar long. The README says so.
     - **No `{x_strum}`:** one strum down a beat (`D D D D` in 4/4, `D D D` in 3/4).
     - **Where it applies:** the pattern under the heading plays for every part, and a part's own pattern (at its top) for that part.

     | `{x_strum}` | Metre | Beats of the bar |
     |---|---|---|
     | `D - D U` | 4/4 | quarters: down, rest, down, up |
     | `D D U U D U D U` | 4/4 | eighths, down and up as written |
     | `>D - D U D U` (the demo's) | 3/4 | eighths, the first accented |
     | `D DU` | 3/4 | quarters: down, down, up |
     | `D DU` | 4/4 | 3 strokes don't divide the bar: one strum down |
     | `D - U D - U` | 6/8 | eighths |
     | 16 strokes | 4/4 | sixteenths |
     | none | 4/4 | quarters, each down |

5. **`guitar-tab`: alphaTab's own player and cursor** (CR-413 c12). A Guitar Pro file says much that ABC can't: bends, slides, hammer-ons, vibrato, palm mutes, dead notes, brush strokes. alphaTab's player plays them all from the score it already read: its MIDI generator has a handler for each. Nothing is converted and nothing is mapped back. alphaTab's player normally synthesizes in a web worker; the pack replaces the one method that makes the player (`api.uiFacade.createWorkerPlayer`) with the synth of decision 1, then turns the player on (`updateSettings`). (*alphaTab's player*, below, has what was checked.)
   - **The cursor:** alphaTab's, with `enableCursor`: a bar cursor, a beat cursor moving through the beat, and the notes playing highlighted (`.at-highlight`), in the scheme's colours as the rest of the drawing.
   - **The risk:** `createWorkerPlayer` is a method of alphaTab's own, not documented as a place to hook. A version of alphaTab that changes it breaks playing, and the page test in Chrome and WebKit catches that on the upgrade. Asking alphaTab upstream for a main-thread player setting would remove the hook. `chord` and `chord-sheet` don't need it: they make the synth themselves.

6. **The tempo, by default 100 beats a minute** (a quarter note) when the component gives none: `chord-sheet` without `{tempo}`, `guitar-tab` with no tempo in its file. `chord` plays at 80, a quarter note by default, with a `duration` param from a double whole note to a sixteenth (the maintainer's review of CMD-658, 2026-12-10).

7. **The same checks for each, as music-abc:** no button and no cursor on paper; for a reader who prefers reduced motion, the marks without a moving line; the colours from the scheme, the same blue as music-abc. `cursor` and `highlight` params as music-abc's, for a document that wants others. A `play` param, `true` by default, on each: `play=false` shows the music without its button, for an author who only wants it read (the maintainer, 2026-12-10, CMD-663).

8. **CMD-621 is done by this task, and skipped.** Its guitar synth (Karplus-Strong) would add only a few KB, but it is a second way to play, which decision 1 rules out. Its timing points are decision 4's.

## Settled with the maintainer (CR-413)

1. **A library pack for the player** ([sharing library packs](sharing-library-packs.md), accepted, implemented), since a pack is one file and a copy in each would load with every pack. *Round 5:* the library is alphaTab's core and its SoundFont, `@comp-markdown/guitar-player`, which `chord`, `chord-sheet` and `guitar-tab` import; `guitar-tab` moves alphaTab out of its own file into it (1.6 MB now). `music-abc` alone uses abcjs and keeps it, so the abcjs library pack of round 1 isn't made. A document with several guitar packs loads the library once per frame level. It's the first library pack, so its publishing and index listing are new work too.
2. **Both sounds, the author chooses:** a `sound` param, `piano` (the default) or `guitar`. *Round 5:* for the three guitar packs both are programs of the one SoundFont, Sonivox (General MIDI, 1.35 MB as `.sf2`, 0.98 MB as `.sf3`): the acoustic grand piano (program 0) and the steel-string guitar (program 25), nothing more to load. `guitar-tab` plays the file's own instrument unless `sound` is given. `music-abc` plays the piano only, with no `sound` param (settled 5).
3. **The three guitar packs on alphaTab's player** (c14), replacing round 1's abcjs accompaniment for `chord-sheet` (block chords in the metre's pattern): the sheet now plays its strums down and up, with accents.
4. **chords-db's shapes, shared** (round 5, settled in conversation on 2026-12-09): moved out of `chord` into a second library pack, `@comp-markdown/chord-shapes`, which `chord` and `chord-sheet` import. The sheet plays the shapes a guitarist plays, the ones `chord` draws, about 480 KB loaded once with `chord`.
5. **`music-abc` plays the piano only** (round 5, the same day): no `sound` param, so abcjs's guitar notes (about 900 KB) aren't added to it. The guitar is the three guitar packs'.

## Feasibility

Checked on 2026-12-09 in Chrome and WebKit, in guitar-tab's strict frame on its test page, with alphaTab's synth made on the frame's thread and the SoundFont loaded from the pack's bytes. Both browsers gave the same results, with no errors and nothing fetched.

| Example | What it showed |
|---|---|
| `chord`: C (x32010) as one tab beat with `{bd}`, at 90 | Five note-ons, low to high, 48 ticks apart. `play()` started at once; the position advanced 93 ms a report; `findBeat` gave the beat. The notes were reported as they sounded in two batches, 93 ms apart. |
| `chord-sheet`: two bars, C then G, `D - D U - U D U` as eighths, the first stroke accented | Down strokes low to high and up strokes high to low, 6 ticks a string; the accented stroke at velocity 111, the rest at 95. `findBeat` gave every beat of the first bar, the rests too, then the second bar's first, within 2.5 s. |
| The same chords written by pitch on a score staff, with brushes | Every note on the same tick: alphaTab strums only on a tab staff, so a sheet's chords need frets (settled 4). |
| `guitar-tab`: Greensleeves (Guitar Pro), and a line of techniques | *alphaTab's player*, below. |

Round 1 checked the same examples written as ABC for abcjs: a chord's voices, a sheet's chord symbols with abcjs's accompaniment, a tab's beats. They played, but up and down strokes sounded alike, an accent wasn't heard, and a tab's bends and slides were plain notes: what led to decision 1. Not checked: how any of it sounds, and the main thread's load with several packs playing at once.

## alphaTab's player

Checked on 2026-12-09 for CR-413 c12, in guitar-tab's own strict frame on its test page, in Chrome and WebKit, with the pack built with the player as decision 5 says:

- **As alphaTab ships it, it doesn't start:** `useWorkers: false` moves only the layout off workers. The player still starts a worker for its synth, and alphaTab's core build has none to start ("Failed to create worker for synthesizing audio").
- **With the synth made on the frame's thread, it plays:** the SoundFont loaded from the pack's bytes, the player was ready at once, and `play()` from the reader's click played Greensleeves. 2.8 s in, it was at tick 4013, the beat cursor had moved from x = 110 to 249 and on to the second bar, and the notes playing were highlighted. Nothing was fetched and the frame's policy refused nothing.
- **The techniques:** an alphaTex line with a bend, a slide, a hammer-on, vibrato, a strum down and up, a palm mute and a dead note was read with each on its note or beat. Its MIDI had 106 of alphaTab's per-note pitch-bend events, against 20 for Greensleeves, which has none: the bend, slide and vibrato are played.
- **How Songsterr does it:** Songsterr doesn't publish its player's workings. Its app names a "Realistic Guitar Engine", and its help describes playback synthesized from the tab, a track per instrument and a mixer. That is what alphaTab's player is: a SoundFont synth driven by the score, with a cursor and a track per instrument. Songsterr's sound is its own samples. Ours would be Sonivox's, as alphaTab's own site plays.
- **`.sf3` against `.sf2`** (checked 2026-12-10 for CMD-656): alphaSynth loads either in 1 to 2 ms, since it reads the SoundFont's index at load and decodes each sample the first time it plays. The library holds `.sf3`, 0.98 MB against 1.35 MB. Still to hear, in the playing packs' page tests: that the first notes don't stutter while their samples decode.

## Gaps

- `chord`'s dots light in two or three steps rather than string by string (decision 3): the synth reports in batches.
- How alphaTab's strums and Sonivox's guitar sound, to hear in the packs' tests.
- alphaTab reads a score without a tempo as 120, the same as one that says 120. `guitar-tab` (CMD-660) looks in the source for decision 6: alphaTex's `\tempo`, MusicXML's `<sound tempo>` or `<metronome>`; a Guitar Pro file always has one.

## Tests

Unit tests, with alphaTab's synth mocked: the alphaTex each component writes (a chord's beat, a sheet's bars, strokes and accents) and each cursor's steps from a list of positions. Each pack's page test in Chrome and WebKit: Play plays (for guitar-tab, alphaTab's player made on the frame's thread, which catches an alphaTab upgrade that breaks the hook), the cursor moves and the right parts are marked, Stop clears them, nothing is refused, and nothing shows on paper.

## What changes

- `compmd-packs/guitar-player`: the new library pack, alphaTab's core and Sonivox, and its publishing and index listing.
- `compmd-packs/chord-shapes`: the second library pack, chords-db's shapes moved out of `chord` (settled 4).
- `compmd-packs/chord`, `chord-sheet`: an alphaTex writer, a cursor, a play button and the `sound` param each; `guitar-tab`: alphaTab from the library, its player on the frame's thread, its cursor, a play button and the `sound` param; a new minor version each, their READMEs and signatures.
- `chord-sheet` reads `{time}` too, which it skips now; its demo's `{tempo: 3/4}` becomes `{time: 3/4}`, the metre it means.
- CMD-621: skipped, pointing to this task.
