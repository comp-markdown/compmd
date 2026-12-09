## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-01T05:37:04Z · c1
  How do I test these and see examples? with packs, I could do pnpm dev, what can I do with these?
  - **claude:b9a31f8c** · 2026-12-01T05:38:43Z · c2
    The basics have no pack folder of their own: the sandbox ships their code and the processor builds their signatures in, so any app that uses the sandbox has them. The quickest way to see them is the playground's new example:

    1. Build the packages once, from the repository's root: `pnpm -r build`. This builds the processor's WebAssembly and the sandbox's frames, which hold the basics' code.
    2. Start the website: `pnpm --dir website dev`.
    3. Open http://localhost:5173/playground/?doc=basics ("The basics: tabs, steps, sections that fold" in the Document menu). It has two tab groups bound to one input (pick pnpm in one and the other follows), steps, and two foldables. Edit the text to try your own: no import is needed.

    After a change to the basics' code, rebuild the sandbox (`pnpm --dir npm-packages/sandbox build`) and reload. After a change to their signatures (`crates/processor/src/resolve/basics.comp.md`), rebuild the processor (`pnpm --dir npm-packages/wasm build`).

    To run their tests: `pnpm --dir npm-packages/sandbox exec vitest run test/basics.test.ts`, in Chrome and WebKit.

    Any app built with `@compmd/vite` has them too, unless its `compmd.config.json` says `"basics": false`. Once CMD-12 is built, each will also have a page under Components, with its demo drawn live.
