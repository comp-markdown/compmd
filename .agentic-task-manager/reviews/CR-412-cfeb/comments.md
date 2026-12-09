## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-09T08:23:27Z · c1
  can we make cursor and note highlight colors configurable?
  - **claude:b9a31f8c** · 2026-12-09T08:23:59Z · c2
    Yes. My proposal: two params in music-abc's signature, `cursor` and `highlight`, each a CSS colour (`#d1242f`, `rebeccapurple`). Without them, the blue per scheme it has now. A block gives them on its fence, as any code renderer's params:

    ````md
    ```music-abc {cursor="#d1242f" highlight="#d1242f" alt="A G major scale"}
    X:1
    ...
    ```
    ````

    The leaf takes them the same way (`:: music-abc[…] {code=… cursor=…}`). A colour that isn't one (the browser can't parse it) falls back to the default and is reported once, so a typo doesn't hide the cursor. The same two params would go to chord, chord-sheet and guitar-tab with CMD-650, so the music packs are set alike.

    Questions:
    1. Are `cursor` and `highlight` the names you want (or `cursor-color` and `highlight-color`)?
    2. One colour for both light and dark pages, as above, or a pair per scheme? One is simpler; a colour chosen for a light page may be hard to see on a dark one.
    - **Hakan Serce** · 2026-12-09T08:33:54Z · c3
      good, one color is enough
      - **claude:b9a31f8c** · 2026-12-09T08:36:04Z · c4
        Done, in 0e44dc4 (round 2): `cursor` and `highlight` in music-abc's signature, each a CSS colour, one for both schemes. A block gives them on its fence (`{cursor="#d1242f" highlight="#d1242f"}`), and a leaf as params. Without them, or for a colour the browser can't read (`CSS.supports`), it keeps the blue for the scheme.

        One change from my proposal: a colour that isn't one is not reported. The component contract has no way to warn without failing, and failing would show the ABC in place of the score. Reporting it would take a spec addition, so I left it out.

        The demo's Rondo alla Turca plays in red. The page test checks the line's and the notes' colour in Chrome and WebKit, and a unit test covers `colourOf`. README and signature updated; still 0.2.0, which is unreleased.
