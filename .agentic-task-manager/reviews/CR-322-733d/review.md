+++
id = "01a2452e-eff2-76c8-87f7-41d37b7e733d"
number = 322
title = "The graphviz pack, and WebAssembly in the frames again"
status = "approved"
tasks = ["CMD-324"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-05T07:50:33Z
updated = 2026-12-05T09:40:24Z
+++

The graphviz pack, and the frames compiling WebAssembly again (decision 11).

**The sandbox** (`npm-packages/sandbox/src/build/policy.ts`): `'wasm-unsafe-eval'` back in the frames' `script-src`. The strict frame's browser test now compiles WebAssembly that reaches nothing; `docs/webassembly-in-the-frames.md`'s status says so.

**The pack** (`compmd-packs/graphviz/`): `@comp-markdown/graphviz` 0.1.0 draws ` ```dot `, ` ```gv ` and ` ```graphviz ` blocks, and leaves with a computed `code`, with `@viz-js/viz` 3.31.0 (Graphviz 16.1.0). `engine` picks Graphviz's layout. Lines and labels take the page's colour and the box's font unless the graph sets its own. A graph Graphviz can't read shows its code and is reported as W118. `dist/graphviz.js` is 1.36 MB.

**Licences, worth a look:** viz.js is MIT, but it bundles Graphviz (EPL 2.0) and Expat (MIT) as WebAssembly. `THIRD-PARTY-NOTICES.md` names both, says where Graphviz's source is, and ships their licence texts (`LICENSE-graphviz.txt`, `LICENSE-expat.txt`, in `files`). `docs/first-components.md` now says Graphviz inside is EPL-2.0.

**Tests:** 6 unit tests; `test/page.test.ts` runs the demo in Chrome and WebKit: every graph draws with nothing refused by the strict policy, the broken one shows its code and W118, light and dark colours, and a graph's own colours win. Lint clean; `cargo make pack-versions` passes.

**Before its first release:** npm needs the pack's placeholder and trusted publisher (`cargo make pack-placeholders`, RELEASING.md).
