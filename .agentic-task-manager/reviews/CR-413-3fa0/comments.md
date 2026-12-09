## docs/music-playback.md:7 · round 1 · t1
> 1. **Each component writes ABC and plays it with abcjs, as music-abc does.** It writes a tune in ABC text from its own model: notes, chords, tempo, metre. abcjs reads that text without drawing it (`renderAbc("*", …)`), and its synth plays it on the piano music-abc ships, from the note cache, so nothing is fetched. The reader's click starts it, as browsers require. Nothing new reaches the network or the strict frame's policy.

- [x] **Hakan Serce** · 2026-12-09T09:28:22Z · c1
  can we check this with examples for each to see that this is actually feasible
  - **claude:b9a31f8c** · 2026-12-09T09:28:38Z · c2
    Yes. I'll write one example for each (a chord's strum, a short chord sheet with a strum pattern, and a two-bar tab from a Guitar Pro or alphaTex file), turn each into ABC as the design says, and run it through abcjs in Chrome and WebKit in a strict frame. For each I'll check that abcjs reads it, that the timing events map back to the component's parts, and that it plays from the piano with nothing fetched. I'll put the results in the design, with what didn't work, and open a new round.
  - **claude:b9a31f8c** · 2026-12-09T09:34:17Z · c8
    Checked; it holds for all three, in Chrome and WebKit, with nothing fetched. The design's new *Feasibility* section has the details:

    - **chord:** G, D (two strings muted) and a ukulele's C, each string a voice 1/128 note later. abcjs schedules them 18.75 ms apart, gives one timing event a string, and each maps back to its string. They render to audio from the piano. How it sounds is still for an ear.
    - **chord-sheet:** two parts, 12 chords, two strum patterns. Each chord gets a timing event mapped to it, and every chord is voiced right (`C/E` with E in the bass, `F#m7b5`, `E7#9` …). A `%%MIDI gchord` line before a part changes the pattern from there, which closes a gap the design had listed.
    - **guitar-tab:** Greensleeves (Guitar Pro), a MusicXML run and alphaTex with a chord and a rest. Each is read by alphaTab and written as ABC, every note maps to its beat, and alphaTab's layout gives the place of all 18 Greensleeves beats for the cursor.

    Not covered by these files: ties, grace notes and repeats. They are for the packs' own tests.

## docs/music-playback.md:30 · round 1 · t2
>    - **A library pack**, `@comp-markdown/abc-player`, which `music-abc` and the three import ([sharing library packs](sharing-library-packs.md), accepted, implemented): a document with several music packs loads it once per frame level. It's the first library pack, so its publishing and index listing are new work too.

- [x] **Hakan Serce** · 2026-12-09T09:30:36Z · c3
  this is good
  - **claude:b9a31f8c** · 2026-12-09T09:30:46Z · c4
    Thanks: the library pack, `@comp-markdown/abc-player`, then. I will write it into the design as decided, with the feasibility results (c1), in the next round.

## docs/music-playback.md:34 · round 1 · t3
> 2. **The piano for chords and strums, or a guitar's sound?** abcjs's guitar sound fonts (`acoustic_guitar_steel`) would be another ~900 KB shipped. My recommendation: the piano first, as agreed, and listen once it plays. A guitar can be a later version.

- [x] **Hakan Serce** · 2026-12-09T09:32:07Z · c5
  Let's get both and let the author decide.
  - **claude:b9a31f8c** · 2026-12-09T09:34:18Z · c9
    Done in c7875cc (settled 2): a `sound` param on all four packs, `piano` by default or `guitar` (abcjs’s `acoustic_guitar_steel`, about 900 KB more, in the library pack with the piano).

## docs/music-playback.md:36 · round 1 · t4
> 3. **`chord-sheet`'s strums:** abcjs's accompaniment plays block chords in the metre's pattern, not up and down strums. Real strums would need voicings, chords-db's 480 KB that `chord` has, and decision 3's voices per stroke. My recommendation: the accompaniment now, strums later if wanted.

- [x] **Hakan Serce** · 2026-12-09T09:32:36Z · c6
  accompaniment is fine
  - **claude:b9a31f8c** · 2026-12-09T09:34:19Z · c10
    Settled 3 in c7875cc: chord-sheet plays abcjs’s accompaniment.

## docs/music-playback.md:40 · round 1 · t5
> - abcjs's `gchord` patterns are per tune, not per part: a song whose verses and chorus have different `{x_strum}` patterns gets one per part only if each part starts a new ABC section. To check while building.

- [x] **Hakan Serce** · 2026-12-09T09:34:09Z · c7
  list some examples and define how we handle this. If this proves to be too complex, we can start with one strum per chord
  - **claude:b9a31f8c** · 2026-12-09T09:35:48Z · c11
    Done in 952ea88, under decision 4, *Strums*, with ten examples. It isn't too complex: abcjs plays a `gchord` pattern one character per eighth of the bar, which I read in its source and saw in the examples (c8). So:

    - **The strokes fit the bar's eighths:** each stroke gets an equal share. `D - D U` in 4/4 is `bzzzczcz`, and the demo's `>D - D U D U` in 3/4 is `bzcccc`.
    - **They don't fit** (`dudu.` in 4/4, or 16ths): one strum per chord, your fallback.
    - **Per part:** a `%%MIDI gchord` line before each part's first bar. It uses the part's pattern, else the heading's, else abcjs's own for the metre, because a pattern lasts until the next one.

    What it can't do: up and down strums sound the same (abcjs strikes every chord alike), and an accent is drawn but not heard.

    One thing found on the way: the demo writes `{tempo: 3/4}` where it means `{time: 3/4}`. chord-sheet will read `{time}`, and the demo gets fixed with it.

## docs/music-playback.md:46 · round 3 · t6
> - A tab's bends, slides and hammer-ons play as plain notes: ABC has no way to say them.

- [ ] **Hakan Serce** · 2026-12-09T09:36:13Z · c12
  Plan is fine, but I would love to understand how apps/websites like Songsterr does this, for instance, we might be able to do it the same way. With guitar pro files, we will have a lot of details like this. If we can find a betteer infra than abc for guitar pro, let's consider that as well.
  - **claude:b9a31f8c** · 2026-12-09T09:43:05Z · c13
    Looked into both. Done in 96f55b0 (decision 5, and the new sections *alphaTab's player* and *Question for the maintainer*).

    **Songsterr** doesn't publish how its player works. Its app names a "Realistic Guitar Engine", and its help describes playback synthesized from the tab, with a track per instrument and a mixer. That is a sound-font synth driven by the score, which is what alphaTab's own player (alphaSynth) is. alphaTab is the library guitar-tab already uses to read and draw Guitar Pro files. The difference is the sounds: Songsterr has its own samples, and we would use Sonivox, the SoundFont alphaTab ships.

    **A better base than ABC for Guitar Pro: alphaTab's player.** Its MIDI generator plays what a Guitar Pro file says: bends, slides, hammer-ons, vibrato, palm mutes, dead notes and brush strokes. My design had left it out on the grounds that it needs a worker the strict frame refuses. I checked that, and it is only half true:

    - **As shipped, it doesn't start:** `useWorkers: false` moves only the layout off workers, and the player still tries to start a worker for its synth.
    - **On the frame's thread, it plays:** alphaTab's synth class is a public export. Made on the frame's thread in place of the worker (one hook: the method that makes the player), it played in guitar-tab's own strict frame in Chrome and WebKit. The SoundFont came from the pack's bytes, nothing was fetched or refused, alphaTab's own beat cursor moved, and the notes playing were highlighted.
    - **The techniques:** a line with a bend, a slide, a hammer-on, vibrato, a strum down and up, a palm mute and a dead note was read with each in place. Its MIDI had 106 of alphaTab's per-note pitch-bend events, so the bend, slide and vibrato are played.

    So decision 5 is now: guitar-tab plays with alphaTab's player and its cursor, nothing converted to ABC. The one risk is the hook, which isn't a documented API. The page test catches an alphaTab upgrade that breaks it, and we could ask alphaTab upstream for a main-thread setting.

    **One question for you:** chord and chord-sheet could write alphaTex and use the same player instead of abcjs. That would give real up and down strums and accents (what c7's answer can't), the guitar sound, and one player for the three guitar packs. The cost is alphaTab's core (about 1.5 MB) loaded for those two as well, through the library pack. My recommendation: all three on alphaTab's player, after I check a chord and a sheet the same way. Or keep abcjs for those two?
    - **Hakan Serce** · 2026-12-09T10:28:12Z · c14
      alphatab
      - **claude:b9a31f8c** · 2026-12-09T10:34:51Z · c15
        Done in 56d6bac. The three guitar packs are on alphaTab's player, and music-abc stays on abcjs. Decisions 1 to 5 are rewritten, and *Feasibility* has the new checks.

        I checked a chord and a sheet the same way, in guitar-tab's strict frame in Chrome and WebKit, with nothing drawn:

        - **A chord** is one tab beat with a brush down. It strums low to high, about 33 ms a string.
        - **A sheet's strokes** become beats. Down strokes go low to high and up strokes high to low, and an accent plays louder (velocity 111 against 95). So up and down now sound different, and accents are heard.
        - **The cursor:** alphaTab's tick lookup gave every beat in turn while it played, so chord and chord-sheet can draw their own cursors from the synth's position.

        The check turned up two questions, now in the design:

        1. **chord-sheet needs frets for its chords to strum.** alphaTab strums only on a tab staff: chords written by pitch played as block chords. Either chord's chords-db shapes go into a shared library pack (about 480 KB, the shapes a guitarist plays; my recommendation), or the sheet works out a simple open-position voicing itself (a few KB, sometimes not the usual shape).
        2. **music-abc's guitar sound.** With abcjs only in music-abc, its `sound=guitar` would add about 900 KB to music-abc itself. Should I keep it, or should music-abc play the piano only?

        Two smaller findings:
        - The synth reports what it plays in batches of about 93 ms, so chord's dots light in two or three steps, not string by string.
        - The guitar packs' piano and guitar are both in the one SoundFont, so their `sound` param costs nothing extra.
