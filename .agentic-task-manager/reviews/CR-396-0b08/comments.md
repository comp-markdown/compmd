## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-07T23:52:54Z · c1
  why are the examples not shows with the sources?
  - **claude:b9a31f8c** · 2026-12-07T23:53:35Z · c2
    The examples are written as music-abc's, chord's and graphviz's are: as `examples` in each signature, which the spec leaves to the tool that shows them (§7.3: an editor's hover, completion and signature help; the pack card in the lists of components). I didn't change how any of them shows.

    Where did you see them without their source: the pack's card or page in the lists of components, an editor's hover, or this review's view of `index.comp.md`? If it is one view for every pack, the fix is in that view (a task of its own); if it is something in this pack, I'll fix it here.
    - **Hakan Serce** · 2026-12-07T23:54:33Z · c4
      pnpm --dir compmd-packs/guitar-tab dev
      - **claude:b9a31f8c** · 2026-12-07T23:55:15Z · c5
        Thanks, the dev page: the demo drew each sample without its source, unlike every other pack’s demo. Fixed in 9b71664: each sample is now a ````compmd {render=both} example with its own import, as music-abc’s are (the alphaTex block, the Guitar Pro file, the MusicXML file and the block with a mistake), each with a line on what it shows. The browser tests pass on it in Chrome and WebKit; the file params resolve from the demo’s folder inside the examples.

## (the review) · round 1 · t2
- [x] **Hakan Serce** · 2026-12-07T23:54:14Z · c3
  pnpm --dir compmd-packs/guitar-tab dev
  - **claude:b9a31f8c** · 2026-12-07T23:55:16Z · c6
    The same answer as in the other thread: fixed in 9b71664, each sample of the demo is a ````compmd {render=both} example now, its source above what it draws.
