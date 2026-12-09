## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-03T06:07:27Z · c1
  so, where are we now against 100?  1.3/1.5 seconds? How is this acceptable?
  - **claude:b9a31f8c** · 2026-12-03T06:07:40Z · c2
    Well under 100 ms now. The 1.3–1.5 s is where the task started, before CMD-257/259/260. Measured today in WebKit, with the page compiling WebAssembly: the page is blocked for **3–5 ms** while the first blocks highlight, and its longest frame is **53–55 ms** (a frame is 16 ms, so that’s about 40 ms of work). Chromium: 0 ms blocked. The only case still slow is a host page whose security policy refuses WebAssembly (no `wasm-unsafe-eval`). There Shiki falls back to its JavaScript engine, which takes about 1 s in WebKit. `cspFor` allows WebAssembly by default, so that only happens if a host takes it out. I can make that case better too (a worker, or the grammars readied in idle time) as a follow-up, if you want it.
