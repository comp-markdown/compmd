## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-05T08:20:39Z · c1
  1- graphviz can do more than a few ellipses and arrows, let's put in some more interesting diagrams in the demo documentaion, and component image for index as well instead of these boring diagrams
  2- more importantly these diagrams all fill the space making some of them huge some of them small.
  - **claude:b9a31f8c** · 2026-12-05T08:25:21Z · c2
    Both done in c93ab22.

    1. The demo now shows more of what Graphviz does: a system in clusters (with a dashed edge back and cylinders), a state machine (a start point, a doubled final state, labelled edges), records whose edges join fields, and ferry routes laid out by `neato` with their minutes. The data-driven leaf, a graph's own colours and the broken graph stay at the end. The pack now names a picture, `preview.png`: the demo's first screen, the clusters.

    2. Sizing: a drawing that is one SVG is fitted to its box's width unless it has a `max-width`, which Mermaid's SVGs carry and Graphviz's don't. So each graph was scaled to the full width, and a two-node graph got huge labels. The SVG now has Graphviz's own width as its `max-width`. Every graph is drawn at one scale, its labels the same size as in the others, and only a graph wider than its box shrinks to fit. A unit test and a browser test check it: the small graph stays under half the column, narrower than the clusters.

    One limit I noticed: Graphviz sizes boxes for its own font's widths, while labels draw in the page's font, which can be wider. So a long label can sit close to its box's edge. I kept the demo's labels short; a wider default node margin would help if you see it elsewhere.

## (the review) · round 2 · t2
- [x] **Hakan Serce** · 2026-12-05T08:39:34Z · c3
  Are we including graphviz grammar as well, so that it can be highlighted properly?
  - **claude:b9a31f8c** · 2026-12-05T08:40:33Z · c4
    Not yet: the pack has no grammars, so a ```` ```dot ```` block is highlighted only where an editor knows DOT itself.

    It can ship them as the Mermaid pack does (0.4.0, `compmd.languages`), both MIT:

    - **TextMate**, for VS Code and Shiki: `dot.tmLanguage` from [vscode-graphviz](https://github.com/joaompinto/vscode-graphviz) (João Pinto), converted from its plist to JSON. tm-grammars, where Mermaid's came from, has no DOT grammar.
    - **tree-sitter**, for Neovim, Helix and Zed: [tree-sitter-dot](https://github.com/rydesun/tree-sitter-dot) (rydesun), built to WebAssembly with `tree-sitter build --wasm`, at a pinned commit.

    `compmd.languages` would give `dot` with the aliases `gv` and `graphviz`, and the files `.dot` and `.gv`. `grammars/THIRD-PARTY-NOTICES.md` would name both, and the browser test would check a block is coloured.

    Shall I add it to this task, before the pack's first release, or as a follow-up task in Packs 3?
  - **claude:b9a31f8c** · 2026-12-05T08:44:24Z · c5
    Decided by the maintainer: the grammars go in this task, CMD-324, before the pack’s first release.
