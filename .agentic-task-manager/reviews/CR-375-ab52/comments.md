## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-07T08:41:25Z · c1
  is there a possibility to interactively choose original vs easy vs capo: N, chords.
  - **claude:b9a31f8c** · 2026-12-07T08:42:42Z · c4
    Yes. Two ways, and I'd do the first:

    1. **A control in the sheet itself**, like music-abc's play button: a small menu above the chords with *Original*, *Easy* and *Capo 1* to *Capo 7*.
       - *Capo N* shows the chord shapes to play with a capo on fret N, so the song still sounds in its key: every chord moves down N semitones, and the heading says *Capo N*.
       - *Easy* picks the capo that leaves the most open-position chords (C, A, G, E, D and their minors and sevenths) and the fewest barre chords. In a tie it takes the lowest capo.
       - The sheet's `transpose` and the song's own `{capo}` set where it starts. The reader's choice lasts while the page is open.
       - It runs in the frame, so it needs nothing from the host. On paper the sheet prints as chosen.
    2. **CompMD's own inputs** (`md.input`, chapter 7): the document has a select, and `transpose=(…)` follows it. This works today with no pack change, but every author writes the select and the capo arithmetic themselves.

    Should this be in 0.1.0, or a 0.2.0 task, with 0.1.0 released as it is?
    - **Hakan Serce** · 2026-12-07T08:52:16Z · c7
      let's do 1
      - **Hakan Serce** · 2026-12-07T08:53:16Z · c8
        0.1.0
        - **claude:b9a31f8c** · 2026-12-07T08:58:21Z · c11
          Done in da1317b, in 0.1.0.

          - **The menu:** *Original*, *Easy (capo N)*, *No capo*, *Capo 1* to *Capo 7*. The sheet redraws for each choice, and the menu isn't printed.
          - **One correction to what I wrote above:** in ChordPro, `{key}` is the key the chords are *written* in, and the song sounds in that key raised by `{capo}` (ChordPro's `key_actual`). So a capo choice moves the key shown along with the chords. Silent Night in B♭ with *Easy* shows A, D and E7, "Key: A · Capo: 1".
          - *Easy* counts the open chords (C, A, G, E, D, their minors, sevenths and suses, a slash chord by its shape) for each capo from none to 7, and takes the lowest of the best.
          - **Demo:** a new "With a capo" example, Silent Night in B♭.
          - **Tests:** unit tests for the capo, *Easy* and the menu; a browser test choosing *Easy* and back in Chrome and WebKit; the menu left off paper.

## (the review) · round 1 · t2
- [x] **Hakan Serce** · 2026-12-07T08:41:52Z · c2
  Is it possible to show the strumming pattern
  - **claude:b9a31f8c** · 2026-12-07T08:42:43Z · c5
    Yes, with one caveat. ChordPro has no standard directive for a strumming pattern; songbooks usually write it as a comment (`{c: Strum: D DU UDU}`). ChordPro lets a song add its own directives with an `x_` prefix, so the pack could read one:

    ```
    {x_strum: D - D U - U D U}
    ```

    The sheet would draw it under the heading, or at the top of a part when it is inside one (verses and choruses often differ). It would be drawn as arrows on a beat grid (↓ ↑, a dot for a rest, a `>` accent if written). Other ChordPro readers skip `x_` directives, so the song still works there. A plain `{c: Strum: …}` keeps working as a comment.

    Same question as c1: 0.1.0 or a 0.2.0 task?
    - **Hakan Serce** · 2026-12-07T08:53:26Z · c9
      let's do with 0.1.0
      - **claude:b9a31f8c** · 2026-12-07T08:58:22Z · c12
        Done in da1317b, in 0.1.0.

        - **The syntax:** `{x_strum: >D - D U D U}`, spaced or not (`DDU-UDU` works too). `D`/`U` (or `d`/`u`) are strums, `-` or `.` a rest, and `>` accents the next stroke. Any other sign is a mistake with its line, like an unclosed `[`.
        - **Where it shows:** as a line where it is written, under the heading or at the top of a part.
        - **The look:** arrows, a dot for a rest, an accented stroke bold with a small `>`. A screen reader hears "Strum: accented down, rest, down, up, down, up".
        - **Demo:** Amazing Grace has one.
        - **Tests:** unit and browser tests.

## (the review) · round 1 · t3
- [x] **Hakan Serce** · 2026-12-07T08:42:01Z · c3
  Is it possible to play the audio?
  - **claude:b9a31f8c** · 2026-12-07T08:42:44Z · c6
    The chords, yes. The song, no: the pack can play the chords along the sheet, but nothing can sing the lyrics.

    - **How:** a play button in the frame, as music-abc has, playing each chord strummed on a synthesized guitar.
      - The sound would be a plucked-string synth in the Web Audio API, about 2 KB of code and no sound font, so the pack stays small. A frame allows Web Audio, as music-abc's player shows.
      - It would use the `{tempo}` and `{time}` directives, and the strumming pattern from c2 when there is one (otherwise one strum per beat).
      - It would follow `transpose` and the capo choice from c1.
    - **Timing:** ChordPro places a chord on a syllable, not a beat. So how long each chord lasts is a guess (here, a bar per chord unless a grid says otherwise). The playback is fine for practising the changes, but not a recording of the song. A `{start_of_grid}` part, which counts bars, would play exactly.
    - **The reader starts it**, as in music-abc: browsers keep audio suspended until the reader acts.

    I'd make it a task after c1 and c2, since it uses both. Should I file all three as 0.2.0 tasks and release 0.1.0 as it is?
    - **Hakan Serce** · 2026-12-07T08:54:58Z · c10
      let's create a separate task for this in the backlog.
      - **claude:b9a31f8c** · 2026-12-07T08:58:22Z · c13
        Filed as CMD-621, *chord-sheet: play the chords*, in the backlog: a plucked-string synth in the frame, following the tempo, the strum and the capo choice. It waits on 0.1.0 (this task).
