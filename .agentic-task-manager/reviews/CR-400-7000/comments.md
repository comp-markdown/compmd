## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-08T04:42:55Z · c1
  chord-sheet preview is cropped incorrectly, it should show the rendered song more
  - **claude:b9a31f8c** · 2026-12-08T04:43:44Z · c2
    Retaken in 1ad0d6a from the first example instead of the top of the demo: the picture is now the drawn song, Amazing Grace with its chord menu, title, strum and the whole verse with its chords (50 KB).
    - **Hakan Serce** · 2026-12-08T04:46:30Z · c8
      same here, still the old crop
      - **claude:b9a31f8c** · 2026-12-08T04:51:27Z · c9
        Rounds 2 and 3 recorded no files (atm took the commit range but none of its PNGs), so the review kept showing round 1’s pictures. Round 4 names the pictures as files: the new chord-sheet one is there, the drawn song.

## (the review) · round 1 · t2
- [x] **Hakan Serce** · 2026-12-08T04:43:45Z · c3
  guitar-tab preview should show something more complex, like the guitar tab examples render
  - **claude:b9a31f8c** · 2026-12-08T04:44:20Z · c4
    Retaken in 1d5d033 from the Guitar Pro example: Greensleeves, nine bars of staff and tab with the tempo and dynamics (41 KB).
    - **Hakan Serce** · 2026-12-08T04:46:20Z · c7
      I still see the old image
      - **claude:b9a31f8c** · 2026-12-08T04:51:27Z · c10
        Same cause: round 3 recorded no files. Round 4 shows the new guitar-tab picture, Greensleeves from the Guitar Pro example.

## (the review) · round 2 · t3
- [x] **Hakan Serce** · 2026-12-08T04:44:21Z · c5
  jq examples doesn't show anything, make it show the jq query there as well, or otherwise it doesn't tell much on the image
  - **claude:b9a31f8c** · 2026-12-08T04:51:28Z · c11
    Done in d6f01e2: the demo’s first jq block has `render=both` (with a line saying so), and the picture opens its code: the query `.data[].result.author.name` above its output, the three authors.

## (the review) · round 3 · t4
- [x] **Hakan Serce** · 2026-12-08T04:44:45Z · c6
  music-abc, again not a great crop
  - **claude:b9a31f8c** · 2026-12-08T04:51:29Z · c12
    Retaken in d6f01e2 from the first example: Üsküdar’a Gider İken whole, its two lines of staff with the chords, both endings and the play button.
