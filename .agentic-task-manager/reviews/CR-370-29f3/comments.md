## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-07T06:47:32Z · c1
  This one feels a bit too slow to load. can we profile and see what is happening?
  - **claude:b9a31f8c** · 2026-12-07T06:58:10Z · c2
    Profiled the test page in Chrome. Every diagram has a strict frame of its own, so all 12 frames each ran the 683 KB module, and each frame’s first diagram read chords-db’s ~4,000 chord names with chord-symbol to build its lookup (~45 ms per instrument). Steady loads took 1.2–1.3 s to draw all 12. Fix in 8008ddb: the voicings are filed by chord at build time (`scripts/voicings.ts` writes `src/voicings.ts`, without chords-db’s MIDI notes), so a frame parses only the chord it draws. Now 0.66–0.69 s, and the module is 498 KB. What’s left is the module’s own run in each frame, mostly svguitar, which carries svg.js and Rough.js.

## (the review) · round 2 · t2
- [x] **Hakan Serce** · 2026-12-07T07:10:26Z · c3
  For me it is still taking 5-6 seconds for the demo page to load. What is really taking this long, and why can't we cache these in local storage or somewhere appropriate and with the second load it is instant?
  - **claude:b9a31f8c** · 2026-12-07T07:12:04Z · c4
    I can't reproduce 5–6 s yet. Measured just now, `compmd-pack dev`'s test page, from navigation to all 12 diagrams drawn:

    | | first load | reload |
    |---|---|---|
    | Chrome | 1.31 s | 0.91 s |
    | WebKit | 1.10 s | 1.01 s |

    What the time goes into, in Chrome's reload: the dev page itself (205 unbundled modules from Vite: the renderer, the sandbox, the WebAssembly processor) takes about 0.3 s before the first frame exists. The other 0.6 s is the 12 strict frames, each loading the frame runtime and running the 498 KB chord module.

    Why it can't be kept between loads: in host mode every use of a strict component draws in a strict frame of its own. Each frame is a fresh JavaScript realm with an opaque origin, so it can't share code or state with the other frames. It has no storage either: `localStorage` and IndexedDB throw in a sandboxed frame without `allow-same-origin`, and giving it that would end the sandbox. What can be kept is already kept: the browser's HTTP cache holds the module file, so a reload downloads nothing. The cost left is running the module once per frame, and no cache skips that. In frame mode all strict uses share the page's frame, so the module runs once.

    To find your 5–6 s: where do you open it, and how? `pnpm --dir compmd-packs/chord dev` in a browser (which one), or the editor's preview? Is DevTools open? With DevTools open, Chrome turns its cache off and runs scripts much slower.
    - **Hakan Serce** · 2026-12-07T07:12:47Z · c5
      pnpm --dir compmd-packs/chord dev and open on chrome
      - **claude:b9a31f8c** · 2026-12-07T07:13:36Z · c6
        Timed your own dev server (the one on port 5173) with a clean Chrome (Playwright, headless, the installed Chrome): all 12 diagrams in 1.31 s on a first load, 0.88 s on reload. A fresh `compmd-pack dev` on 5174 gives the same: 1.31 s and 0.75 s. Each frame gets `chord.js` from the HTTP cache in 2–9 ms. So the server and the page are fast. What adds 4–5 s happens only in your Chrome window.

        The likeliest causes, both of which act per frame, and this page has 13 frames:

        - **Extensions.** One that injects a content script into every frame (`all_frames`) runs in each of the 12 strict frames.
        - **DevTools open.** With DevTools open, Chrome turns its cache off and runs scripts slower.

        Could you open http://localhost:5173/ in an Incognito window, where extensions are off by default, with DevTools closed, and say how long it takes? If it's fast there, the cost is the extensions, and a reader's browser would pay it on any page of many frames. If it's still slow, I'll profile your window with a performance trace.
        - **Hakan Serce** · 2026-12-07T07:16:29Z · c7
          Hmm. Incognito is actually fast.
          - **claude:b9a31f8c** · 2026-12-07T07:17:04Z · c8
            Thanks, that settles it: the 4–5 s are your extensions. One that injects a content script into every frame runs in each of the page’s 13 frames. The pack itself draws its 12 diagrams in about 1 s on a first load. A reader with such extensions pays the same on any page that has many frames, so it isn’t this pack’s to fix. A document that uses many strict components can render in frame mode, where they share one frame. Nothing more to change in CR-370 from my side.
            - **Hakan Serce** · 2026-12-07T07:20:18Z · c9
              Hmm. It is the Last Pass, disabling that made things fast. How come, though?
